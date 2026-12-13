import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  acknowledgeWhatsAppInbox,
  isValidSyncToken,
  listWhatsAppInbox,
  processIncomingWebhookPayload,
  timingSafeCompare,
  verifyMetaSignature,
} from '../src/server/whatsappStore.ts';

interface VercelRequest extends IncomingMessage {
  query?: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface VercelResponse extends ServerResponse {
  status: (code: number) => VercelResponse;
  json: (data: unknown) => void;
  send: (body: string) => void;
}

function getHeader(req: IncomingMessage, name: string): string {
  const val = req.headers[name.toLowerCase()];
  if (Array.isArray(val)) return val[0] ?? '';
  return typeof val === 'string' ? val : '';
}

function getQueryParam(req: VercelRequest, key: string): string {
  const raw = req.query?.[key];
  if (Array.isArray(raw)) return raw[0] ?? '';
  if (typeof raw === 'string') return raw;
  const urlObj = new URL(req.url || '/', 'http://localhost');
  return urlObj.searchParams.get(key) ?? '';
}

function extractBearerToken(authHeader: string): string {
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : '';
}

export const config = {
  api: {
    bodyParser: false,
  },
};

function readRawBody(req: IncomingMessage, maxBytes = 102400): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Payload terlalu besar'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function parseBodyPayload(
  rawBody: string,
  contentType: string,
): Record<string, unknown> {
  const trimmed = rawBody.trim();
  if (!trimmed) return {};

  const isFormUrlEncoded = contentType.toLowerCase().includes('application/x-www-form-urlencoded');
  if (isFormUrlEncoded) {
    const params = new URLSearchParams(trimmed);
    const out: Record<string, unknown> = {};
    params.forEach((value, key) => {
      out[key] = value;
    });
    return out;
  }

  try {
    const parsed = JSON.parse(trimmed) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    if (trimmed.includes('=') && !trimmed.startsWith('{') && !trimmed.startsWith('[')) {
      const params = new URLSearchParams(trimmed);
      const out: Record<string, unknown> = {};
      params.forEach((value, key) => {
        out[key] = value;
      });
      return out;
    }
    throw new Error('INVALID_JSON');
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const action = getQueryParam(req, 'action') || 'webhook';

  if (action === 'health') {
    res.status(200).json({ ok: true, service: 'kaskeluarga-whatsapp-sync' });
    return;
  }

  if (action === 'webhook') {
    if (req.method === 'GET') {
      const mode = getQueryParam(req, 'hub.mode');
      const verifyToken = getQueryParam(req, 'hub.verify_token');
      const challenge = getQueryParam(req, 'hub.challenge');
      const expectedToken = process.env.WHATSAPP_VERIFY_TOKEN || '';

      if (
        mode === 'subscribe' &&
        expectedToken.length > 0 &&
        timingSafeCompare(verifyToken, expectedToken) &&
        /^[a-zA-Z0-9_-]{1,128}$/.test(challenge)
      ) {
        res.status(200).send(challenge);
        return;
      }
      res.status(403).json({ error: 'Verifikasi webhook gagal.' });
      return;
    }

    if (req.method === 'POST') {
      let rawBody = '';
      let bodyObj: Record<string, unknown> = {};
      try {
        if (req.body && typeof req.body === 'object') {
          bodyObj = req.body as Record<string, unknown>;
          rawBody = JSON.stringify(bodyObj);
        } else {
          rawBody = await readRawBody(req);
          bodyObj = parseBodyPayload(rawBody, getHeader(req, 'content-type'));
        }
      } catch {
        res.status(400).json({ error: 'Format payload webhook tidak valid.' });
        return;
      }

      const appSecret = process.env.WHATSAPP_APP_SECRET || '';
      if (appSecret && Array.isArray(bodyObj.entry)) {
        const sig = getHeader(req, 'x-hub-signature-256');
        if (!verifyMetaSignature(rawBody, sig, appSecret)) {
          res.status(401).json({ error: 'Signature webhook tidak valid.' });
          return;
        }
      }

      const syncToken =
        getQueryParam(req, 'token').trim() ||
        getHeader(req, 'x-webhook-token').trim() ||
        extractBearerToken(getHeader(req, 'authorization'));

      if (!isValidSyncToken(syncToken)) {
        const isAuto =
          getQueryParam(req, 'reply') === 'autoresponder' ||
          Boolean(bodyObj.query);
        if (isAuto) {
          res.status(200).json({
            replies: [{ message: '⚠️ Token sinkronisasi WhatsApp tidak valid. Periksa token di Pengaturan KasKeluarga.' }],
          });
          return;
        }
        res.status(401).json({
          error: 'Token sinkronisasi tidak valid. Sertakan ?token=<syncToken> atau Bearer token.',
        });
        return;
      }

      const replyParam = getQueryParam(req, 'reply') || undefined;
      const result = processIncomingWebhookPayload(syncToken, bodyObj, replyParam);

      if (result.contentType === 'none') {
        res.status(result.statusCode);
        res.end();
        return;
      }
      if (result.contentType === 'text/plain') {
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.status(result.statusCode).send(String(result.body ?? ''));
        return;
      }
      res.status(result.statusCode).json(result.body);
      return;
    }

    res.status(405).json({ error: 'Metode tidak diizinkan.' });
    return;
  }

  if (action === 'inbox') {
    const syncToken = extractBearerToken(getHeader(req, 'authorization'));
    if (!isValidSyncToken(syncToken)) {
      res.status(401).json({ error: 'Token otorisasi tidak valid.' });
      return;
    }

    if (req.method === 'GET') {
      const items = listWhatsAppInbox(syncToken);
      res.status(200).json({ ok: true, items });
      return;
    }

    if (req.method === 'DELETE') {
      let bodyObj: Record<string, unknown> = {};
      try {
        if (req.body && typeof req.body === 'object') {
          bodyObj = req.body as Record<string, unknown>;
        } else {
          const raw = await readRawBody(req);
          bodyObj = raw ? parseBodyPayload(raw, getHeader(req, 'content-type')) : {};
        }
      } catch {
        bodyObj = {};
      }
      const ids = Array.isArray(bodyObj.ids)
        ? bodyObj.ids.filter((id): id is string => typeof id === 'string')
        : undefined;
      const removed = acknowledgeWhatsAppInbox(syncToken, ids);
      res.status(200).json({ ok: true, removed });
      return;
    }

    res.status(405).json({ error: 'Metode tidak diizinkan.' });
    return;
  }

  res.status(404).json({ error: 'Endpoint WhatsApp tidak ditemukan.' });
}
