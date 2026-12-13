import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  cleanWhatsAppJid,
  formatWhatsAppWebhookReply,
  isKasKeluargaSystemMessage,
  parseWhatsAppMessages,
  type ParsedWhatsAppDraft,
} from '../utils/whatsappParser.ts';

export interface StoredWhatsAppMessage {
  id: string;
  senderPhone: string;
  senderName: string;
  text: string;
  receivedAt: string;
  provider: string;
}

export type WebhookReplyFormat = 'text' | 'silent' | 'autoresponder' | 'json';

export interface ProcessedWebhookResult {
  statusCode: number;
  contentType: 'application/json' | 'text/plain' | 'none';
  body?: unknown;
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

function pickSenderPhone(obj: Record<string, unknown>): string {
  const rawSender = cleanString(obj.sender, 80);
  const rawMember = cleanString(obj.member, 80);
  const rawParticipant = cleanString(obj.participant, 80);

  // In Fonnte/Wablas group messages, `sender` may be `<groupId>@g.us` while `member`/`participant` is the user's phone
  if (rawSender.endsWith('@g.us')) {
    const actual = rawMember || rawParticipant;
    if (actual) return cleanWhatsAppJid(actual).slice(0, 40);
  }

  const candidate =
    rawSender ||
    rawParticipant ||
    cleanString(obj.pengirim, 80) ||
    cleanString(obj.phone, 80) ||
    cleanString(obj.from, 80) ||
    rawMember;

  return cleanWhatsAppJid(candidate).slice(0, 40);
}

export function extractIncomingWhatsAppMessages(
  payload: unknown,
): Omit<StoredWhatsAppMessage, 'id' | 'receivedAt'>[] {
  if (!payload || typeof payload !== 'object') return [];
  const root = payload as Record<string, unknown>;
  const results: Omit<StoredWhatsAppMessage, 'id' | 'receivedAt'>[] = [];

  // 1. Meta WhatsApp Business Cloud API format
  if (Array.isArray(root.entry)) {
    for (const entry of root.entry) {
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
          const from = cleanWhatsAppJid(cleanString(mObj.from, 60)).slice(0, 40);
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
              cleanWhatsAppJid(cleanString((c as Record<string, unknown>).wa_id, 60)) === from,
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

  // 2. AutoResponder for WA (`body.query.{sender, message, groupParticipant}`)
  if (root.query && typeof root.query === 'object') {
    const q = root.query as Record<string, unknown>;
    const qText = cleanString(q.message, 2000) || cleanString(q.text, 2000);
    if (qText) {
      const qSender = cleanWhatsAppJid(
        cleanString(q.groupParticipant, 80) || cleanString(q.sender, 80),
      ).slice(0, 40);
      results.push({
        senderPhone: /^\d{7,}$/.test(qSender.replace(/\D/g, '')) ? qSender : '',
        senderName: cleanString(q.sender, 80),
        text: qText,
        provider: 'autoresponder',
      });
      return results;
    }
  }

  // 3. Nested data / payload wrappers (some Wablas / Baileys / custom bridges)
  const nested =
    root.data && typeof root.data === 'object' && !Array.isArray(root.data)
      ? (root.data as Record<string, unknown>)
      : root.payload && typeof root.payload === 'object' && !Array.isArray(root.payload)
        ? (root.payload as Record<string, unknown>)
        : null;

  const body =
    nested && (nested.message || nested.text || nested.body || nested.pesan) ? nested : root;

  // 4. Fonnte / Wablas / WhatsAuto / Android MacroDroid / Tasker / Generic Webhook format
  const text =
    cleanString(body.message, 2000) ||
    cleanString(body.pesan, 2000) ||
    cleanString(body.text, 2000) ||
    cleanString(body.body, 2000);

  if (text) {
    const senderPhone = pickSenderPhone(body);
    const senderName =
      cleanString(body.name, 80) ||
      cleanString(body.pushName, 80) ||
      cleanString(body.notifyName, 80) ||
      cleanString(body.senderName, 80) ||
      cleanString(body.nama, 80);

    const provider = cleanString(body.provider, 32) || cleanString(root.provider, 32) || 'webhook';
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

export function normalizeReplyFormat(raw: string | undefined): WebhookReplyFormat | undefined {
  const clean = (raw || '').trim().toLowerCase();
  if (clean === 'text' || clean === 'silent' || clean === 'autoresponder' || clean === 'json') {
    return clean;
  }
  return undefined;
}

export function processIncomingWebhookPayload(
  syncToken: string,
  payload: unknown,
  replyParam?: string,
): ProcessedWebhookResult {
  const root =
    payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : {};
  const isMetaCloud = Boolean(Array.isArray(root.entry));
  const isAutoResponder = Boolean(root.query && typeof root.query === 'object');

  const explicitReply = normalizeReplyFormat(replyParam);
  const replyMode: WebhookReplyFormat =
    explicitReply ?? (isMetaCloud ? 'json' : isAutoResponder ? 'autoresponder' : 'text');

  const extracted = extractIncomingWhatsAppMessages(payload);
  if (extracted.length === 0) {
    const errorMsg = '⚠️ Maaf, teks pesan tidak terbaca atau kosong.';
    if (replyMode === 'json') {
      return {
        statusCode: 200,
        contentType: 'application/json',
        body: { ok: false, queued: 0, message: errorMsg },
      };
    }
    if (replyMode === 'autoresponder') {
      return {
        statusCode: 200,
        contentType: 'application/json',
        body: { replies: [{ message: errorMsg }] },
      };
    }
    if (replyMode === 'silent') {
      return { statusCode: 204, contentType: 'none' };
    }
    return { statusCode: 200, contentType: 'text/plain', body: errorMsg };
  }

  let ignoredSystemCount = 0;
  const validItems: Omit<StoredWhatsAppMessage, 'id' | 'receivedAt'>[] = [];
  const allDrafts: ParsedWhatsAppDraft[] = [];

  for (const item of extracted) {
    if (isKasKeluargaSystemMessage(item.text)) {
      ignoredSystemCount += 1;
      continue;
    }

    const drafts = parseWhatsAppMessages(item.text, undefined, {
      senderPhone: item.senderPhone,
      senderName: item.senderName,
    });
    if (drafts.length === 0) {
      continue;
    }

    validItems.push(item);
    allDrafts.push(...drafts);
  }

  if (validItems.length === 0) {
    const errorMsg =
      ignoredSystemCount > 0
        ? '⚠️ Pesan laporan/konfirmasi KasKeluarga diabaikan agar tidak ganda.'
        : '⚠️ Maaf, nominal atau format transaksi tidak ditemukan. Contoh: Beli bensin 50rb';
    if (replyMode === 'json') {
      return {
        statusCode: 200,
        contentType: 'application/json',
        body: {
          ok: false,
          queued: 0,
          ignored: ignoredSystemCount,
          message: errorMsg,
        },
      };
    }
    if (replyMode === 'autoresponder') {
      return {
        statusCode: 200,
        contentType: 'application/json',
        body: { replies: [{ message: errorMsg }] },
      };
    }
    if (replyMode === 'silent') {
      return { statusCode: 204, contentType: 'none' };
    }
    return { statusCode: 200, contentType: 'text/plain', body: errorMsg };
  }

  const saved = enqueueWhatsAppMessages(syncToken, validItems);
  const replyText = formatWhatsAppWebhookReply(allDrafts);

  if (replyMode === 'json') {
    return {
      statusCode: 200,
      contentType: 'application/json',
      body: {
        ok: true,
        queued: saved.length,
        ids: saved.map((s) => s.id),
        reply: replyText,
      },
    };
  }

  if (replyMode === 'autoresponder') {
    return {
      statusCode: 200,
      contentType: 'application/json',
      body: replyText ? { replies: [{ message: replyText }] } : { replies: [] },
    };
  }

  if (replyMode === 'silent') {
    return { statusCode: 204, contentType: 'none' };
  }

  return {
    statusCode: 200,
    contentType: 'text/plain',
    body: replyText,
  };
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
