import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {
  acknowledgeWhatsAppInbox,
  enqueueWhatsAppMessages,
  extractIncomingWhatsAppMessages,
  isValidSyncToken,
  listWhatsAppInbox,
  timingSafeCompare,
  verifyMetaSignature,
} from './src/server/whatsappStore.ts';

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

function extractBearerToken(authHeader: string | undefined): string {
  if (!authHeader) return '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : '';
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(
    express.json({
      limit: '100kb',
      verify: (req, _res, buf) => {
        (req as express.Request & { rawBody?: string }).rawBody = buf.toString('utf8');
      },
    }),
  );
  app.use(express.urlencoded({ extended: false, limit: '100kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'kaskeluarga-whatsapp-sync' });
  });

  // Meta WhatsApp Business Cloud API webhook verification
  app.get('/api/whatsapp/webhook', (req, res) => {
    const mode = req.query['hub.mode'];
    const verifyToken = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];
    const expectedToken = process.env.WHATSAPP_VERIFY_TOKEN || '';

    if (
      mode === 'subscribe' &&
      typeof verifyToken === 'string' &&
      expectedToken.length > 0 &&
      timingSafeCompare(verifyToken, expectedToken) &&
      typeof challenge === 'string' &&
      /^[a-zA-Z0-9_-]{1,128}$/.test(challenge)
    ) {
      res.status(200).type('text/plain').send(challenge);
      return;
    }

    res.status(403).json({ error: 'Verifikasi webhook gagal.' });
  });

  // Receive incoming messages from Fonnte, Wablas, Meta Cloud API, or Android MacroDroid/Tasker
  app.post('/api/whatsapp/webhook', (req, res) => {
    const appSecret = process.env.WHATSAPP_APP_SECRET || '';
    const sigHeader = req.header('x-hub-signature-256');
    const rawBody = (req as express.Request & { rawBody?: string }).rawBody || '';

    if (appSecret && req.body && Array.isArray(req.body.entry)) {
      if (!verifyMetaSignature(rawBody, sigHeader, appSecret)) {
        res.status(401).json({ error: 'Signature webhook tidak valid.' });
        return;
      }
    }

    const queryToken = typeof req.query.token === 'string' ? req.query.token.trim() : '';
    const headerToken =
      req.header('x-webhook-token')?.trim() ||
      extractBearerToken(req.header('authorization'));
    const syncToken = queryToken || headerToken;

    if (!isValidSyncToken(syncToken)) {
      res.status(401).json({
        error: 'Token sinkronisasi tidak valid. Sertakan ?token=<syncToken> atau Bearer token.',
      });
      return;
    }

    const messages = extractIncomingWhatsAppMessages(req.body);
    if (messages.length === 0) {
      res.status(200).json({ ok: true, queued: 0, message: 'Tidak ada teks pesan transaksi.' });
      return;
    }

    const saved = enqueueWhatsAppMessages(syncToken, messages);
    res.status(200).json({ ok: true, queued: saved.length, ids: saved.map((s) => s.id) });
  });

  // Poll queued incoming WhatsApp messages (authenticated via Bearer syncToken)
  app.get('/api/whatsapp/inbox', (req, res) => {
    const syncToken = extractBearerToken(req.header('authorization'));
    if (!isValidSyncToken(syncToken)) {
      res.status(401).json({ error: 'Token otorisasi tidak valid.' });
      return;
    }

    const items = listWhatsAppInbox(syncToken);
    res.json({ ok: true, items });
  });

  // Clear processed incoming WhatsApp messages
  app.delete('/api/whatsapp/inbox', (req, res) => {
    const syncToken = extractBearerToken(req.header('authorization'));
    if (!isValidSyncToken(syncToken)) {
      res.status(401).json({ error: 'Token otorisasi tidak valid.' });
      return;
    }

    const rawIds = req.body && Array.isArray(req.body.ids) ? req.body.ids : undefined;
    const ids = rawIds?.filter((id: unknown): id is string => typeof id === 'string');
    const removed = acknowledgeWhatsAppInbox(syncToken, ids);
    res.json({ ok: true, removed });
  });

  const httpServer = http.createServer(app);

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const isHmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: isHmrDisabled ? false : true,
        ws: { server: httpServer },
        watch: isHmrDisabled ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
        return;
      }
      res.status(404).send('Build dist/index.html tidak ditemukan.');
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`KasKeluarga server berjalan di http://0.0.0.0:${PORT}`);
  });
}

void startServer();
