import {
  CATEGORIES,
  CATEGORY_MAP,
  DEFAULT_FAMILY_MEMBERS,
} from '../constants/finance.ts';
import type {
  CategoryId,
  FamilyMember,
  MemberId,
  PaymentMethod,
  TransactionType,
  WalletScope,
  WhatsAppPhoneBindings,
} from '../types/finance.ts';

export interface ParsedWhatsAppDraft {
  id: string;
  fingerprint: string;
  selected: boolean;
  rawLine: string;
  type: TransactionType;
  amount: number;
  date: string;
  category: CategoryId;
  paymentMethod: PaymentMethod;
  memberId: MemberId;
  scope: WalletScope;
  note: string;
}

export interface ParseWhatsAppOptions {
  phoneBindings?: Partial<WhatsAppPhoneBindings>;
  senderPhone?: string;
  senderName?: string;
  defaultDate?: string;
}

const idrFormatterPure = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

function formatIDRPure(amount: number): string {
  return idrFormatterPure.format(Math.round(amount));
}

function getTodayDateStringPure(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function generateIdPure(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `tx-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function cleanWhatsAppJid(raw: string): string {
  if (!raw) return '';
  // Strip "@s.whatsapp.net", "@c.us", "@g.us", "@lid" and multi-device ":12"
  return raw
    .trim()
    .replace(/@(s\.whatsapp\.net|c\.us|g\.us|lid)$/i, '')
    .replace(/:\d+$/, '')
    .trim();
}

export function normalizeIndonesianPhone(raw: string): string {
  const withoutJid = cleanWhatsAppJid(raw);
  const digits = withoutJid.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

export function isKasKeluargaSystemMessage(text: string): boolean {
  const normalized = text.trim();
  if (!normalized) return false;

  if (
    /^\*?(Laporan KasKeluarga|Pengingat Tagihan KasKeluarga|Saldo E-Wallet KasKeluarga)\b/i.test(
      normalized,
    )
  ) {
    return true;
  }

  if (/Dikirim dari KasKeluarga\s*$/i.test(normalized)) {
    return true;
  }

  if (
    /^(✅\s*)?\*?(Diterima KasKeluarga|KasKeluarga:\s*(Diterima|Pesan Diterima|Siap Dicatat))\b/i.test(
      normalized,
    )
  ) {
    return true;
  }

  if (
    /Laporan KasKeluarga\s*—/i.test(normalized) &&
    /Selisih Kas:/i.test(normalized)
  ) {
    return true;
  }

  return false;
}

export function computeWhatsAppFingerprint(
  date: string,
  amount: number,
  rawLine: string,
): string {
  const clean = rawLine.trim().toLowerCase().replace(/\s+/g, ' ');
  let hash = 2166136261;
  const input = `${date}|${amount}|${clean}`;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `wa_${(hash >>> 0).toString(36)}`;
}

function parseIndonesianAmountFromText(text: string): {
  amount: number;
  matchedToken: string;
} {
  // Match patterns like: "Rp 1.500.000", "1,5jt", "2.5 juta", "85rb", "120k", "450.000", "50000"
  const regex =
    /(?:rp\.?\s*)?(\d{1,3}(?:[.,]\d{3})+|\d+(?:[.,]\d+)?)\s*(juta|jt|ribu|rb|k)?\b/gi;

  let bestAmount = 0;
  let bestToken = '';

  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const rawNum = match[1];
    const unit = (match[2] ?? '').toLowerCase();
    const full = match[0];

    // Skip obvious dates or times like 12/12, 12-12-2026, or 10:15
    const idx = match.index;
    const prevChar = idx > 0 ? text[idx - 1] : '';
    const nextChar = text[idx + full.length] ?? '';
    if (
      prevChar === '/' ||
      nextChar === '/' ||
      prevChar === ':' ||
      nextChar === ':' ||
      ((prevChar === '-' || nextChar === '-') && !unit && !/rp/i.test(full))
    ) {
      continue;
    }

    let numericValue = 0;
    if (unit === 'jt' || unit === 'juta') {
      numericValue = Number(rawNum.replace(/\./g, '').replace(',', '.')) * 1_000_000;
      if (/^\d+\.\d{1,2}$/.test(rawNum)) {
        numericValue = Number(rawNum) * 1_000_000;
      }
    } else if (unit === 'rb' || unit === 'ribu' || unit === 'k') {
      if (/^\d+[.,]\d{1,2}$/.test(rawNum)) {
        numericValue = Number(rawNum.replace(',', '.')) * 1_000;
      } else {
        numericValue = Number(rawNum.replace(/[.,]/g, '')) * 1_000;
      }
    } else {
      // Plain number: require >= 1000 or formatted with thousand separator or Rp prefix
      const cleanedDigits = rawNum.replace(/[.,]/g, '');
      const hasSeparator = /[.,]\d{3}/.test(rawNum);
      const hasRp = /rp/i.test(full);
      const val = Number(cleanedDigits);
      if (!hasSeparator && !hasRp && val < 1000) {
        continue;
      }
      numericValue = val;
    }

    if (Number.isFinite(numericValue) && numericValue > bestAmount) {
      bestAmount = Math.round(numericValue);
      bestToken = full;
    }
  }

  return { amount: bestAmount, matchedToken: bestToken };
}

function detectCategoryFromText(lower: string, type: TransactionType): CategoryId {
  if (type === 'income') {
    if (/\b(gaji|gajian|upah|honor)\b/.test(lower)) return 'gaji';
    if (/\b(bonus|thr|lembur|insentif|hadiah)\b/.test(lower)) return 'bonus';
    if (/\b(usaha|jual|jualan|penjualan|proyek|freelance|dagang|order|omzet)\b/.test(lower)) {
      return 'usaha';
    }
    if (/\b(dividen|bunga|deposito|reksadana|profit|cuan|saham)\b/.test(lower)) {
      return 'investasi';
    }
    return 'lainnya_masuk';
  }

  if (
    /\b(makan|makanan|minum|minuman|kopi|nasi|sayur|sayuran|lauk|sarapan|bakso|ayam|ikan|warung|warteg|jajan|jajanan|snack|cemilan|kafe|resto|gofood|grabfood|shopeefood|soto|sate|mie|roti|buah)\b/.test(
      lower,
    )
  ) {
    return 'makan';
  }
  if (
    /\b(listrik|pln|pdam|air|wifi|internet|indihome|biznet|pulsa|kuota|paket data|token|cicilan|angsuran|kpr|tagihan|pajak)\b/.test(
      lower,
    )
  ) {
    return 'tagihan';
  }
  if (
    /\b(bensin|bbm|pertamax|pertalite|solar|tol|parkir|parkiran|gojek|grab|maxim|ojol|ojek|kereta|bus|tiket|ongkir|servis|transport|transportasi)\b/.test(
      lower,
    )
  ) {
    return 'transportasi';
  }
  if (
    /\b(spp|sekolah|buku|les|kursus|kuliah|seragam|alat tulis|atk|uang saku|pendidikan)\b/.test(
      lower,
    )
  ) {
    return 'pendidikan';
  }
  if (
    /\b(obat|dokter|klinik|apotek|vitamin|bpjs|rs|rumah sakit|sehat|kesehatan|berobat|periksa)\b/.test(
      lower,
    )
  ) {
    return 'kesehatan';
  }
  if (
    /\b(tabung|tabungan|nabung|emas|invest|investasi|reksadana|dana darurat|deposito)\b/.test(
      lower,
    )
  ) {
    return 'tabungan';
  }
  if (
    /\b(nonton|bioskop|wisata|rekreasi|liburan|netflix|spotify|game|mainan|hiburan)\b/.test(
      lower,
    )
  ) {
    return 'hiburan';
  }
  if (
    /\b(belanja|belanjaan|beli|pembelian|beras|minyak|sabun|deterjen|popok|susu|galon|gas|supermarket|minimarket|indomaret|alfamart|pasar|sembako|laundry|kebutuhan)\b/.test(
      lower,
    )
  ) {
    return 'belanja';
  }
  return 'lainnya_keluar';
}

function matchMemberByPhone(
  phoneRaw: string | undefined,
  bindings?: Partial<WhatsAppPhoneBindings>,
): MemberId | null {
  if (!phoneRaw || !bindings) return null;
  const target = normalizeIndonesianPhone(phoneRaw);
  if (!target || target.length < 7) return null;

  const check = (bound: string | undefined) => {
    if (!bound) return false;
    const parts = bound
      .split(/[,;\s]+/)
      .map(normalizeIndonesianPhone)
      .filter((p) => p.length >= 7);
    return parts.some((p) => p === target || target.endsWith(p.slice(-9)));
  };

  if (check(bindings.istri)) return 'istri';
  if (check(bindings.anak)) return 'anak';
  if (check(bindings.suami)) return 'suami';
  return null;
}

export function parseWhatsAppMessages(
  rawText: string,
  members: FamilyMember[] = DEFAULT_FAMILY_MEMBERS,
  options?: ParseWhatsAppOptions,
): ParsedWhatsAppDraft[] {
  if (isKasKeluargaSystemMessage(rawText)) {
    return [];
  }

  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const drafts: ParsedWhatsAppDraft[] = [];

  for (const line of lines) {
    // Skip WhatsApp system metadata lines and KasKeluarga outbound report lines
    if (
      /terenkripsi secara end-to-end|end-to-end encrypted|<media omitted>|<media tidak disertakan>|pesan ini telah dihapus|this message was deleted/i.test(
        line,
      ) ||
      /^(Pemasukan|Pengeluaran|Selisih Kas|Sisa Anggaran|Total Belum Lunas|Total Saldo E-Wallet|\*?Pengeluaran Terbesar):/i.test(
        line,
      )
    ) {
      continue;
    }

    let working = line;
    let detectedDate = options?.defaultDate || getTodayDateStringPure();
    let senderHint = options?.senderName || '';
    const senderPhoneHint = options?.senderPhone || '';

    // Parse WA timestamp prefix:
    // [12/12/2026, 10:15] Istri: ...
    // 12/12/26, 09.15 - Suami: ...
    // 12/12/26, 9:15 AM - +62 812-3456: ...
    const bracketPrefix = working.match(
      /^\[?(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4}),?\s*\d{1,2}[:.]\d{2}(?:[:.]\d{2})?(?:\s*(?:AM|PM))?\]?\s*(?:-\s*)?([^:]{1,50}):\s*(.+)$/i,
    );
    if (bracketPrefix) {
      const dd = Number(bracketPrefix[1]);
      const mm = Number(bracketPrefix[2]);
      let yyyy = Number(bracketPrefix[3]);
      if (yyyy < 100) yyyy += 2000;
      if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
        detectedDate = `${yyyy}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
      }
      senderHint = bracketPrefix[4].trim();
      working = bracketPrefix[5].trim();
    } else {
      const senderOnly = working.match(/^(suami|istri|ayah|ibu|mama|papa|anak)\s*:\s*(.+)$/i);
      if (senderOnly) {
        senderHint = senderOnly[1];
        working = senderOnly[2].trim();
      }
    }

    const { amount, matchedToken } = parseIndonesianAmountFromText(working);
    if (amount <= 0) continue;

    const lower = `${senderHint} ${working}`.toLowerCase();

    const isIncome =
      /\b(masuk|pemasukan|gaji|gajian|bonus|thr|terima|dividen|transfer masuk|pendapatan|honor|omzet)\b/.test(
        lower,
      );
    const type: TransactionType = isIncome ? 'income' : 'expense';
    const category = detectCategoryFromText(lower, type);

    let paymentMethod: PaymentMethod = 'Tunai';
    if (/\bqris\b/.test(lower)) paymentMethod = 'QRIS';
    else if (/\b(transfer|tf|bca|bri|mandiri|bni|bsi|bank|va)\b/.test(lower)) {
      paymentMethod = 'Transfer Bank';
    } else if (/\b(gopay|ovo|dana|shopeepay|linkaja|ewallet|e-wallet)\b/.test(lower)) {
      paymentMethod = 'E-Wallet';
    } else if (/\b(kartu|debit|kredit|cc)\b/.test(lower)) {
      paymentMethod = 'Kartu Debit/Kredit';
    }

    const phoneMatchedMember =
      matchMemberByPhone(senderPhoneHint, options?.phoneBindings) ||
      matchMemberByPhone(senderHint, options?.phoneBindings);

    let memberId: MemberId = phoneMatchedMember ?? 'suami';
    if (!phoneMatchedMember) {
      const customMatch = members.find((m) => lower.includes(m.name.toLowerCase()));
      if (customMatch) {
        memberId = customMatch.id;
      } else if (/\b(istri|ibu|mama|bunda)\b/.test(lower)) {
        memberId = 'istri';
      } else if (/\b(anak|adik|kakak|sekolah|spp)\b/.test(lower)) {
        memberId = 'anak';
      } else if (/\b(suami|ayah|papa|bapak)\b/.test(lower)) {
        memberId = 'suami';
      }
    }

    const scope: WalletScope = /\b(pribadi|sendiri|personal)\b/.test(lower)
      ? 'pribadi'
      : 'bersama';

    let cleanNote = working;
    if (matchedToken) {
      cleanNote = cleanNote.replace(matchedToken, '').trim();
    }
    cleanNote = cleanNote
      .replace(/^(catat|input|keluar|masuk)\s*[:\-]?\s*/i, '')
      .replace(/^[,.\-]+\s*/, '')
      .replace(/\s{2,}/g, ' ')
      .replace(/^[-,·:\s]+|[-,·:\s]+$/g, '');

    if (!cleanNote) {
      cleanNote = CATEGORY_MAP[category]?.label ?? 'Catatan WhatsApp';
    }

    const fingerprint = computeWhatsAppFingerprint(detectedDate, amount, line);

    drafts.push({
      id: generateIdPure(),
      fingerprint,
      selected: true,
      rawLine: line,
      type,
      amount,
      date: detectedDate,
      category,
      paymentMethod,
      memberId,
      scope,
      note: cleanNote,
    });
  }

  return drafts;
}

export function formatWhatsAppWebhookReply(drafts: ParsedWhatsAppDraft[]): string {
  if (drafts.length === 0) return '';

  if (drafts.length === 1) {
    const d = drafts[0];
    const kindLabel = d.type === 'income' ? 'Pemasukan' : 'Pengeluaran';
    const catLabel = CATEGORY_MAP[d.category]?.label ?? d.category;
    return [
      '✅ *KasKeluarga: Diterima*',
      `• ${kindLabel}: ${formatIDRPure(d.amount)} (${catLabel})`,
      `• Catatan: ${d.note}`,
    ].join('\n');
  }

  const lines = drafts.slice(0, 5).map((d) => {
    const sign = d.type === 'income' ? '+' : '-';
    const catLabel = CATEGORY_MAP[d.category]?.label ?? d.category;
    return `• ${sign}${formatIDRPure(d.amount)} — ${d.note} (${catLabel})`;
  });
  if (drafts.length > 5) {
    lines.push(`• ...dan ${drafts.length - 5} transaksi lainnya`);
  }

  return [`✅ *KasKeluarga: ${drafts.length} Transaksi Diterima*`, ...lines].join('\n');
}

export function hasCategoriesAvailable(): boolean {
  return CATEGORIES.length > 0;
}
