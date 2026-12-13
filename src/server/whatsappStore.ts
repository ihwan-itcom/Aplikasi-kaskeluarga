import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export interface StoredWhatsAppMessage {
  id: string;
  senderPhone: string;
  senderName: string;
  text: string;
  receivedAt: string;
  provider: string;
}

type InboxStoreMap = Record<string, StoredWhatsAppMessage[]>;

const MAX_MESSAGES_PER_TOKEN = 100;
const MAX_TOKENS_STORED = 500;
const TOKEN_REGEX = /^[a-zA-Z0-9_-]{16,128}$/;

let memoryCache: InboxStoreMap | null = null;

function getStorageFilePath(): string {
  const baseDir = process.env.VERCEL
    ? path.resolve('/tmp', 'kaskeluarga-data')
    : path.resolve(process.cwd(), '.data');
  if (!fs.existsSync(baseDir)) {
    fs.mkdirSync(baseDir, { recursive: true });
  }
  const targetFile = path.resolve(baseDir, 'wa-inbox.json');
  if (!targetFile.startsWith(baseDir + path.sep)) {
    throw new Error('Invalid storage path');
  }
  return targetFile;
}

function loadStore(): InboxStoreMap {
  if (memoryCache) return memoryCache;
  try {
    const file = getStorageFilePath();
    if (fs.existsSync(file)) {
      const raw = fs.readFileSync(file, 'utf8');
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        memoryCache = parsed as InboxStoreMap;
        return memoryCache;
      }
    }
  } catch {
    // Fallback to clean in-memory map
  }
  memoryCache = {};
  return memoryCache;
}

function saveStore(store: InboxStoreMap): void {
  memoryCache = store;
  try {
    const file = getStorageFilePath();
    fs.writeFileSync(file, JSON.stringify(store), 'utf8');
  } catch {
    // Non-fatal if filesystem is read-only
  }
}

export function isValidSyncToken(token: unknown): token is string {
  return typeof token === 'string' && TOKEN_REGEX.test(token.trim());
}

export function timingSafeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function verifyMetaSignature(
  rawBody: string,
  signatureHeader: string | undefined,
  appSecret: string,
): boolean {
  if (!signatureHeader || !signatureHeader.startsWith('sha256=')) {
    return false;
  }
  const expected =
    'sha256=' + crypto.createHmac('sha256', appSecret).update(rawBody).digest('hex');
  return timingSafeCompare(expected, signatureHeader);
}

function cleanString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, maxLen);
}

export function extractIncomingWhatsAppMessages(
  payload: unknown,
): Omit<StoredWhatsAppMessage, 'id' | 'receivedAt'>[] {
  if (!payload || typeof payload !== 'object') return [];
  const body = payload as Record<string, unknown>;
  const results: Omit<StoredWhatsAppMessage, 'id' | 'receivedAt'>[] = [];

  // 1. Meta WhatsApp Business Cloud API format
  if (Array.isArray(body.entry)) {
    for (const entry of body.entry) {
      if (!entry || typeof entry !== 'object') continue;
      const changes = (entry as Record<string, unknown>).changes;
      if (!Array.isArray(changes)) continue;
      for (const change of changes) {
        if (!change || typeof change !== 'object') continue;
        const value = (change as Record<string, unknown>).value;
        if (!value || typeof value !== 'object') continue;
        const vObj = value as Record<string, unknown>;
        const contacts = Array.isArray(vObj.contacts) ? vObj.contacts : [];
        const messages = Array.isArray(vObj.messages) ? vObj.messages : [];
        for (const msg of messages) {
          if (!msg || typeof msg !== 'object') continue;
          const mObj = msg as Record<string, unknown>;
          const from = cleanString(mObj.from, 40);
          const textObj =
            mObj.text && typeof mObj.text === 'object'
              ? (mObj.text as Record<string, unknown>)
              : null;
          const textBody = cleanString(textObj?.body, 2000);
          if (!textBody) continue;
          const contact = contacts.find(
            (c) =>
              c &&
              typeof c === 'object' &&
              cleanString((c as Record<string, unknown>).wa_id, 40) === from,
          ) as Record<string, unknown> | undefined;
          const profile =
            contact?.profile && typeof contact.profile === 'object'
              ? (contact.profile as Record<string, unknown>)
              : null;
          const senderName = cleanString(profile?.name, 80);
          results.push({
            senderPhone: from,
            senderName,
            text: textBody,
            provider: 'meta_cloud',
          });
        }
      }
    }
    if (results.length > 0) return results;
  }

  // 2. Fonnte / Wablas / Android MacroDroid / Tasker / Generic Webhook format
  const text =
    cleanString(body.message, 2000) ||
    cleanString(body.pesan, 2000) ||
    cleanString(body.text, 2000) ||
    cleanString(body.body, 2000);

  if (text) {
    const senderPhone =
      cleanString(body.sender, 40) ||
      cleanString(body.pengirim, 40) ||
      cleanString(body.phone, 40) ||
      cleanString(body.from, 40);

    const senderName =
      cleanString(body.name, 80) ||
      cleanString(body.pushName, 80) ||
      cleanString(body.senderName, 80) ||
      cleanString(body.nama, 80);

    const provider = cleanString(body.provider, 32) || 'webhook';
    results.push({
      senderPhone,
      senderName,
      text,
      provider,
    });
  }

  return results;
}

export function enqueueWhatsAppMessages(
  syncToken: string,
  items: Omit<StoredWhatsAppMessage, 'id' | 'receivedAt'>[],
): StoredWhatsAppMessage[] {
  const store = loadStore();
  const keys = Object.keys(store);
  if (!store[syncToken] && keys.length >= MAX_TOKENS_STORED) {
    delete store[keys[0]];
  }

  const now = new Date().toISOString();
  const created: StoredWhatsAppMessage[] = items.map((item) => ({
    ...item,
    id: crypto.randomUUID(),
    receivedAt: now,
  }));

  const current = Array.isArray(store[syncToken]) ? store[syncToken] : [];
  store[syncToken] = [...created, ...current].slice(0, MAX_MESSAGES_PER_TOKEN);
  saveStore(store);
  return created;
}

export function listWhatsAppInbox(syncToken: string): StoredWhatsAppMessage[] {
  const store = loadStore();
  return Array.isArray(store[syncToken]) ? [...store[syncToken]] : [];
}

export function acknowledgeWhatsAppInbox(
  syncToken: string,
  ids?: string[],
): number {
  const store = loadStore();
  const current = Array.isArray(store[syncToken]) ? store[syncToken] : [];
  if (current.length === 0) return 0;

  if (Array.isArray(ids) && ids.length > 0) {
    const idSet = new Set(ids);
    const remaining = current.filter((item) => !idSet.has(item.id));
    const removedCount = current.length - remaining.length;
    store[syncToken] = remaining;
    saveStore(store);
    return removedCount;
  }

  const count = current.length;
  delete store[syncToken];
  saveStore(store);
  return count;
}
