import type { WhatsAppInboxItem } from '../types/finance';
import { normalizeIndonesianPhone } from '../utils/format';

export class WhatsAppSyncError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = 'WhatsAppSyncError';
  }
}

export function getWebhookUrl(syncToken: string): string {
  if (typeof window === 'undefined') {
    return `/api/whatsapp/webhook?token=${encodeURIComponent(syncToken)}`;
  }
  return `${window.location.origin}/api/whatsapp/webhook?token=${encodeURIComponent(syncToken)}`;
}

export async function checkWhatsAppSyncHealth(): Promise<boolean> {
  try {
    const res = await fetch('/api/health', { cache: 'no-store' });
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchWhatsAppInbox(
  syncToken: string,
): Promise<WhatsAppInboxItem[]> {
  const res = await fetch('/api/whatsapp/inbox', {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${syncToken}`,
    },
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new WhatsAppSyncError(
      res.status,
      'Gagal mengambil antrean sinkronisasi WhatsApp dari server.',
    );
  }

  const data = (await res.json()) as { items?: WhatsAppInboxItem[] };
  return Array.isArray(data.items) ? data.items : [];
}

export async function acknowledgeWhatsAppInbox(
  syncToken: string,
  ids?: string[],
): Promise<number> {
  const res = await fetch('/api/whatsapp/inbox', {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${syncToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(ids ? { ids } : {}),
  });

  if (!res.ok) {
    throw new WhatsAppSyncError(
      res.status,
      'Gagal menandai pesan WhatsApp sebagai sudah disinkronkan.',
    );
  }

  const data = (await res.json()) as { removed?: number };
  return Number(data.removed) || 0;
}

export async function sendWhatsAppWebhookTest(
  syncToken: string,
  params: {
    senderPhone: string;
    senderName: string;
    message: string;
    provider?: string;
  },
): Promise<{ queued: number }> {
  const res = await fetch(
    `/api/whatsapp/webhook?token=${encodeURIComponent(syncToken)}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        sender: params.senderPhone,
        name: params.senderName,
        message: params.message,
        provider: params.provider || 'uji_coba',
      }),
    },
  );

  if (!res.ok) {
    throw new WhatsAppSyncError(
      res.status,
      'Uji coba kirim ke webhook WhatsApp gagal.',
    );
  }

  const data = (await res.json()) as { queued?: number };
  return { queued: Number(data.queued) || 0 };
}

export function buildWhatsAppSendUrl(phoneRaw: string, text: string): string {
  const normalized = normalizeIndonesianPhone(phoneRaw);
  const encodedText = encodeURIComponent(text);
  if (normalized.length >= 8) {
    return `https://wa.me/${normalized}?text=${encodedText}`;
  }
  return `https://wa.me/?text=${encodedText}`;
}
