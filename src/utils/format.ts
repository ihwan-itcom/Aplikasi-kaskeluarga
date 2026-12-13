import {
  CATEGORIES,
  CATEGORY_MAP,
  DEFAULT_FAMILY_MEMBERS,
  PAYMENT_METHODS,
} from '../constants/finance';
import type {
  BillReminder,
  BudgetMap,
  CategoryId,
  EWalletAccount,
  EWalletProvider,
  FamilyMember,
  FinanceBackupPayload,
  MemberId,
  PaymentMethod,
  Transaction,
  TransactionType,
  WalletScope,
  WhatsAppPhoneBindings,
} from '../types/finance';

const idrFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const numberFormatter = new Intl.NumberFormat('id-ID');

export function formatIDR(amount: number): string {
  return idrFormatter.format(Math.round(amount));
}

export function formatCompactIDR(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    return `${sign}Rp ${(abs / 1_000_000_000).toFixed(1).replace('.', ',')} M`;
  }
  if (abs >= 1_000_000) {
    const val = abs / 1_000_000;
    return `${sign}Rp ${val % 1 === 0 ? val.toFixed(0) : val.toFixed(1).replace('.', ',')} jt`;
  }
  if (abs >= 1_000) {
    return `${sign}Rp ${Math.round(abs / 1_000)} rb`;
  }
  return formatIDR(amount);
}

export function formatNumberInput(digitsOnly: string): string {
  const clean = digitsOnly.replace(/\D/g, '');
  if (!clean) return '';
  return numberFormatter.format(Number(clean));
}

export function parseFormattedAmount(formatted: string): number {
  const clean = formatted.replace(/\D/g, '');
  return clean ? Number(clean) : 0;
}

export function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getMonthKey(dateStr: string): string {
  return dateStr.slice(0, 7);
}

const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const SHORT_MONTH_NAMES_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

export function formatMonthLabelID(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const mIdx = Number(mStr) - 1;
  if (!yStr || Number.isNaN(mIdx) || mIdx < 0 || mIdx > 11) {
    return monthKey;
  }
  return `${MONTH_NAMES_ID[mIdx]} ${yStr}`;
}

export function formatShortMonthLabelID(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const mIdx = Number(mStr) - 1;
  if (!yStr || Number.isNaN(mIdx) || mIdx < 0 || mIdx > 11) {
    return monthKey;
  }
  return `${SHORT_MONTH_NAMES_ID[mIdx]} '${yStr.slice(-2)}`;
}

export function formatDateID(dateStr: string): string {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const [y, m, d] = parts;
  const mIdx = Number(m) - 1;
  if (Number.isNaN(mIdx) || mIdx < 0 || mIdx > 11) return dateStr;
  return `${Number(d)} ${SHORT_MONTH_NAMES_ID[mIdx]} ${y}`;
}

export function shiftMonthKey(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return getCurrentMonthKey();
  const next = new Date(y, m - 1 + delta, 1);
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`;
}

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `tx-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

// Bill reminder helpers
export function getBillEffectiveDueDate(bill: BillReminder, targetMonthKey: string): string {
  if (bill.recurrence === 'sekali') {
    return bill.dueDate;
  }
  const dayPart = Number(bill.dueDate.split('-')[2] ?? '1') || 1;
  const [y, m] = targetMonthKey.split('-').map(Number);
  const maxDayInMonth = new Date(y, m, 0).getDate();
  const clampedDay = String(Math.min(dayPart, maxDayInMonth)).padStart(2, '0');
  return `${targetMonthKey}-${clampedDay}`;
}

export function isBillPaidForMonth(bill: BillReminder, targetMonthKey: string): boolean {
  if (bill.recurrence === 'sekali') {
    return bill.paidMonths.includes('paid') || bill.paidMonths.includes(getMonthKey(bill.dueDate));
  }
  return bill.paidMonths.includes(targetMonthKey);
}

export function daysDiffFromToday(dateStr: string): number {
  const todayStr = getTodayDateString();
  const [ty, tm, td] = todayStr.split('-').map(Number);
  const [dy, dm, dd] = dateStr.split('-').map(Number);
  const todayUtc = Date.UTC(ty, tm - 1, td);
  const dueUtc = Date.UTC(dy, dm - 1, dd);
  return Math.round((dueUtc - todayUtc) / 86_400_000);
}

// CSV / JSON export & import
function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportTransactionsToCSV(
  transactions: Transaction[],
  members: FamilyMember[] = DEFAULT_FAMILY_MEMBERS,
): string {
  const memberLookup = members.reduce<Record<string, string>>((acc, m) => {
    acc[m.id] = m.name;
    return acc;
  }, {});

  const headers = [
    'ID',
    'Tanggal',
    'Jenis',
    'Kategori_ID',
    'Kategori',
    'Nominal_IDR',
    'Metode_Bayar',
    'Anggota_ID',
    'Anggota',
    'Dompet',
    'Catatan',
  ];

  const sorted = [...transactions].sort((a, b) => b.date.localeCompare(a.date));
  const rows = sorted.map((tx) => {
    const catLabel = CATEGORY_MAP[tx.category]?.label ?? tx.category;
    return [
      escapeCsvCell(tx.id),
      escapeCsvCell(tx.date),
      escapeCsvCell(tx.type === 'income' ? 'Pemasukan' : 'Pengeluaran'),
      escapeCsvCell(tx.category),
      escapeCsvCell(catLabel),
      escapeCsvCell(tx.amount),
      escapeCsvCell(tx.paymentMethod),
      escapeCsvCell(tx.memberId ?? 'suami'),
      escapeCsvCell(memberLookup[tx.memberId ?? 'suami'] ?? 'Suami'),
      escapeCsvCell(tx.scope === 'pribadi' ? 'Pribadi' : 'Bersama'),
      escapeCsvCell(tx.note),
    ].join(',');
  });

  return '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
}

function parseCsvLines(rawText: string): string[][] {
  const text = rawText.replace(/^\uFEFF/, '').trim();
  if (!text) return [];

  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (inQuotes) {
      if (char === '"' && nextChar === '"') {
        currentCell += '"';
        i += 1;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        currentCell += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === ',' || char === ';') {
      currentRow.push(currentCell.trim());
      currentCell = '';
    } else if (char === '\r' && nextChar === '\n') {
      currentRow.push(currentCell.trim());
      rows.push(currentRow);
      currentRow = [];
      currentCell = '';
      i += 1;
    } else if (char === '\n' || char === '\r') {
      currentRow.push(currentCell.trim());
      rows.push(currentRow);
      currentRow = [];
      currentCell = '';
    } else {
      currentCell += char;
    }
  }

  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell.trim());
    rows.push(currentRow);
  }

  return rows;
}

function normalizeCategory(rawIdOrLabel: string, type: TransactionType): CategoryId {
  const normalized = rawIdOrLabel.trim().toLowerCase();
  const direct = CATEGORIES.find((c) => c.id === normalized);
  if (direct && direct.type === type) return direct.id;

  const byLabel = CATEGORIES.find((c) => c.label.toLowerCase() === normalized);
  if (byLabel && byLabel.type === type) return byLabel.id;

  const fuzzy = CATEGORIES.find(
    (c) => c.type === type && (c.label.toLowerCase().includes(normalized) || normalized.includes(c.id)),
  );
  if (fuzzy) return fuzzy.id;

  return type === 'income' ? 'lainnya_masuk' : 'lainnya_keluar';
}

function normalizePaymentMethod(raw: string): PaymentMethod {
  const clean = raw.trim().toLowerCase();
  const match = PAYMENT_METHODS.find((m) => m.toLowerCase() === clean);
  if (match) return match;
  if (clean.includes('qris')) return 'QRIS';
  if (clean.includes('bank') || clean.includes('transfer')) return 'Transfer Bank';
  if (
    clean.includes('wallet') ||
    clean.includes('ovo') ||
    clean.includes('gopay') ||
    clean.includes('dana') ||
    clean.includes('shopee')
  ) {
    return 'E-Wallet';
  }
  if (clean.includes('kartu') || clean.includes('debit') || clean.includes('kredit')) {
    return 'Kartu Debit/Kredit';
  }
  return 'Tunai';
}

function normalizeMemberId(raw: string): MemberId {
  const clean = raw.trim().toLowerCase();
  if (clean === 'istri' || clean.includes('ibu') || clean.includes('mama')) return 'istri';
  if (clean === 'anak' || clean.includes('adik') || clean.includes('kakak')) return 'anak';
  return 'suami';
}

function normalizeScope(raw: string): WalletScope {
  const clean = raw.trim().toLowerCase();
  if (clean.includes('pribadi') || clean.includes('personal')) return 'pribadi';
  return 'bersama';
}

export function importTransactionsFromCSV(csvText: string): Transaction[] {
  const rows = parseCsvLines(csvText);
  if (rows.length < 2) {
    throw new Error('File CSV kosong atau tidak memiliki baris data.');
  }

  const header = rows[0].map((h) => h.toLowerCase());
  const idxDate = header.findIndex((h) => h.includes('tanggal') || h === 'date');
  const idxType = header.findIndex((h) => h.includes('jenis') || h === 'type');
  const idxCatId = header.findIndex((h) => h === 'kategori_id' || h === 'category_id');
  const idxCat = header.findIndex((h) => h === 'kategori' || h === 'category');
  const idxAmount = header.findIndex((h) => h.includes('nominal') || h.includes('amount') || h.includes('jumlah'));
  const idxMethod = header.findIndex((h) => h.includes('metode') || h.includes('method'));
  const idxMemberId = header.findIndex((h) => h === 'anggota_id' || h === 'member_id');
  const idxMember = header.findIndex((h) => h === 'anggota' || h === 'member');
  const idxScope = header.findIndex((h) => h === 'dompet' || h === 'scope');
  const idxNote = header.findIndex((h) => h.includes('catatan') || h.includes('note') || h.includes('keterangan'));
  const idxId = header.findIndex((h) => h === 'id');

  if (idxAmount === -1 || idxDate === -1) {
    throw new Error('Header CSV harus memiliki kolom Tanggal dan Nominal.');
  }

  const imported: Transaction[] = [];

  for (let i = 1; i < rows.length; i += 1) {
    const row = rows[i];
    if (row.every((cell) => !cell)) continue;

    const rawDate = row[idxDate] ?? '';
    const validDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : getTodayDateString();

    const rawAmount = (row[idxAmount] ?? '0').replace(/[^\d]/g, '');
    const amount = Number(rawAmount);
    if (!Number.isFinite(amount) || amount <= 0) continue;

    const rawType = (idxType >= 0 ? row[idxType] : '').toLowerCase();
    const type: TransactionType =
      rawType.includes('masuk') || rawType === 'income' ? 'income' : 'expense';

    const rawCat = (idxCatId >= 0 ? row[idxCatId] : '') || (idxCat >= 0 ? row[idxCat] : '');
    const category = normalizeCategory(rawCat, type);
    const paymentMethod = normalizePaymentMethod(idxMethod >= 0 ? row[idxMethod] : 'Tunai');
    const rawMember = (idxMemberId >= 0 ? row[idxMemberId] : '') || (idxMember >= 0 ? row[idxMember] : 'suami');
    const memberId = normalizeMemberId(rawMember);
    const scope = normalizeScope(idxScope >= 0 ? row[idxScope] : 'bersama');
    const note = (idxNote >= 0 ? row[idxNote] : '') || '';
    const id = idxId >= 0 && row[idxId] ? row[idxId] : generateId();

    imported.push({
      id,
      type,
      amount,
      date: validDate,
      category,
      paymentMethod,
      memberId,
      scope,
      note,
      source: 'manual',
      createdAt: new Date().toISOString(),
    });
  }

  if (imported.length === 0) {
    throw new Error('Tidak ada transaksi valid yang dapat dibaca dari file CSV.');
  }

  return imported;
}

export function exportFullBackupJSON(
  transactions: Transaction[],
  budgets: BudgetMap,
  members: FamilyMember[] = DEFAULT_FAMILY_MEMBERS,
  bills: BillReminder[] = [],
  ewallets: EWalletAccount[] = [],
): string {
  const payload: FinanceBackupPayload = {
    version: 3,
    exportedAt: new Date().toISOString(),
    transactions,
    budgets,
    members,
    bills,
    ewallets,
  };
  return JSON.stringify(payload, null, 2);
}

export function importFullBackupJSON(jsonText: string): {
  transactions: Transaction[];
  budgets?: BudgetMap;
  members?: FamilyMember[];
  bills?: BillReminder[];
  ewallets?: EWalletAccount[];
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('Format file JSON tidak valid.');
  }

  const rawList = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray((parsed as FinanceBackupPayload).transactions)
      ? (parsed as FinanceBackupPayload).transactions
      : null;

  if (!rawList) {
    throw new Error('Struktur JSON tidak berisi daftar transaksi.');
  }

  const validTransactions: Transaction[] = [];
  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const amount = Number(obj.amount);
    if (!Number.isFinite(amount) || amount <= 0) continue;

    const type: TransactionType = obj.type === 'income' ? 'income' : 'expense';
    const date =
      typeof obj.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.date)
        ? obj.date
        : getTodayDateString();
    const category = normalizeCategory(String(obj.category ?? ''), type);
    const paymentMethod = normalizePaymentMethod(String(obj.paymentMethod ?? 'Tunai'));
    const memberId = normalizeMemberId(String(obj.memberId ?? 'suami'));
    const scope = normalizeScope(String(obj.scope ?? 'bersama'));

    validTransactions.push({
      id: typeof obj.id === 'string' && obj.id ? obj.id : generateId(),
      type,
      amount,
      date,
      category,
      paymentMethod,
      memberId,
      scope,
      ewalletId: typeof obj.ewalletId === 'string' ? obj.ewalletId : undefined,
      note: typeof obj.note === 'string' ? obj.note : '',
      source:
        obj.source === 'whatsapp' || obj.source === 'tagihan' || obj.source === 'ewallet'
          ? obj.source
          : 'manual',
      createdAt: typeof obj.createdAt === 'string' ? obj.createdAt : new Date().toISOString(),
    });
  }

  let validBudgets: BudgetMap | undefined;
  let validMembers: FamilyMember[] | undefined;
  let validBills: BillReminder[] | undefined;
  let validEWallets: EWalletAccount[] | undefined;

  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
    const payload = parsed as FinanceBackupPayload;
    if (payload.budgets && typeof payload.budgets === 'object') {
      validBudgets = {};
      for (const [k, v] of Object.entries(payload.budgets)) {
        const num = Number(v);
        if (k in CATEGORY_MAP && Number.isFinite(num) && num >= 0) {
          validBudgets[k as CategoryId] = num;
        }
      }
    }

    if (Array.isArray(payload.members) && payload.members.length > 0) {
      validMembers = payload.members
        .filter((m) => m && (m.id === 'suami' || m.id === 'istri' || m.id === 'anak'))
        .map((m) => ({
          id: m.id,
          roleLabel: m.id === 'suami' ? 'Suami' : m.id === 'istri' ? 'Istri' : 'Anak',
          name: typeof m.name === 'string' && m.name.trim() ? m.name.trim() : m.roleLabel,
          color: typeof m.color === 'string' ? m.color : '#0F766E',
          monthlyTargetContribution: Number(m.monthlyTargetContribution) || 0,
        }));
    }

    if (Array.isArray(payload.bills)) {
      validBills = payload.bills
        .filter((b) => b && typeof b.title === 'string' && Number(b.amount) > 0)
        .map((b) => ({
          id: typeof b.id === 'string' && b.id ? b.id : generateId(),
          title: b.title,
          amount: Number(b.amount),
          dueDate:
            typeof b.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(b.dueDate)
              ? b.dueDate
              : getTodayDateString(),
          recurrence: b.recurrence === 'sekali' ? 'sekali' : 'bulanan',
          category: normalizeCategory(String(b.category ?? 'tagihan'), 'expense'),
          memberId: normalizeMemberId(String(b.memberId ?? 'suami')),
          scope: normalizeScope(String(b.scope ?? 'bersama')),
          paidMonths: Array.isArray(b.paidMonths) ? b.paidMonths.map(String) : [],
          reminderDaysBefore: Number(b.reminderDaysBefore) || 5,
          notes: typeof b.notes === 'string' ? b.notes : '',
        }));
    }
    if (Array.isArray(payload.ewallets)) {
      const validProviders: EWalletProvider[] = [
        'GoPay',
        'OVO',
        'DANA',
        'ShopeePay',
        'LinkAja',
        'Lainnya',
      ];
      validEWallets = payload.ewallets
        .filter((w) => w && typeof w.label === 'string')
        .map((w) => ({
          id: typeof w.id === 'string' && w.id ? w.id : generateId(),
          provider: validProviders.includes(w.provider) ? w.provider : 'Lainnya',
          label: w.label,
          accountNumber: typeof w.accountNumber === 'string' ? w.accountNumber : '',
          balance: Math.max(0, Number(w.balance) || 0),
          ownerId: normalizeMemberId(String(w.ownerId ?? 'suami')),
          scope: normalizeScope(String(w.scope ?? 'bersama')),
          color: typeof w.color === 'string' ? w.color : '#0F766E',
          updatedAt: typeof w.updatedAt === 'string' ? w.updatedAt : new Date().toISOString(),
        }));
    }
  }

  return {
    transactions: validTransactions,
    budgets: validBudgets,
    members: validMembers,
    bills: validBills,
    ewallets: validEWallets,
  };
}

export function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

// WhatsApp smart chat parser & sync helpers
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

export function normalizeIndonesianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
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

function parseIndonesianAmountFromText(text: string): { amount: number; matchedToken: string } {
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

    // Skip obvious dates or times like 12/12 or 10:15
    const idx = match.index;
    const prevChar = idx > 0 ? text[idx - 1] : '';
    const nextChar = text[idx + full.length] ?? '';
    if (prevChar === '/' || nextChar === '/' || prevChar === ':' || nextChar === ':') {
      continue;
    }

    let numericValue = 0;
    if (unit === 'jt' || unit === 'juta') {
      numericValue = Number(rawNum.replace(/\./g, '').replace(',', '.')) * 1_000_000;
      // Handle "1.5jt" where dot is decimal separator rather than thousand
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
    if (/\b(gaji|gajian|upah)\b/.test(lower)) return 'gaji';
    if (/\b(bonus|thr|lembur|insentif)\b/.test(lower)) return 'bonus';
    if (/\b(usaha|jual|proyek|freelance|dagang|order)\b/.test(lower)) return 'usaha';
    if (/\b(dividen|bunga|deposito|reksadana|profit)\b/.test(lower)) return 'investasi';
    return 'lainnya_masuk';
  }

  if (/\b(makan|minum|kopi|nasi|sayur|lauk|sarapan|bakso|ayam|ikan|warung|jajan|snack|kafe|resto)\b/.test(lower)) {
    return 'makan';
  }
  if (/\b(listrik|pln|pdam|air|wifi|internet|indihome|pulsa|paket data|token|cicilan|kpr|tagihan)\b/.test(lower)) {
    return 'tagihan';
  }
  if (/\b(bensin|bbm|pertamax|pertalite|solar|tol|parkir|gojek|grab|ojol|ojek|kereta|bus|servis)\b/.test(lower)) {
    return 'transportasi';
  }
  if (/\b(spp|sekolah|buku|les|kursus|kuliah|seragam|alat tulis|uang saku)\b/.test(lower)) {
    return 'pendidikan';
  }
  if (/\b(obat|dokter|klinik|apotek|vitamin|bpjs|rs|rumah sakit|sehat)\b/.test(lower)) {
    return 'kesehatan';
  }
  if (/\b(tabung|tabungan|emas|invest|reksadana|dana darurat|deposito|nabung)\b/.test(lower)) {
    return 'tabungan';
  }
  if (/\b(nonton|bioskop|wisata|rekreasi|liburan|netflix|spotify|game|mainan|hiburan)\b/.test(lower)) {
    return 'hiburan';
  }
  if (/\b(belanja|beras|minyak|sabun|deterjen|popok|susu|galon|gas|supermarket|minimarket|indomaret|alfamart|pasar)\b/.test(lower)) {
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
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const drafts: ParsedWhatsAppDraft[] = [];

  for (const line of lines) {
    // Skip WhatsApp system metadata lines
    if (
      /terenkripsi secara end-to-end|end-to-end encrypted|<media omitted>|<media tidak disertakan>|pesan ini telah dihapus|this message was deleted/i.test(
        line,
      )
    ) {
      continue;
    }

    let working = line;
    let detectedDate = options?.defaultDate || getTodayDateString();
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

    const isIncome = /\b(masuk|pemasukan|gaji|gajian|bonus|thr|terima|dividen|transfer masuk|pendapatan)\b/.test(
      lower,
    );
    const type: TransactionType = isIncome ? 'income' : 'expense';
    const category = detectCategoryFromText(lower, type);

    let paymentMethod: PaymentMethod = 'Tunai';
    if (/\bqris\b/.test(lower)) paymentMethod = 'QRIS';
    else if (/\b(transfer|tf|bca|bri|mandiri|bni|bsi|bank|va)\b/.test(lower)) paymentMethod = 'Transfer Bank';
    else if (/\b(gopay|ovo|dana|shopeepay|linkaja|ewallet|e-wallet)\b/.test(lower)) paymentMethod = 'E-Wallet';
    else if (/\b(kartu|debit|kredit|cc)\b/.test(lower)) paymentMethod = 'Kartu Debit/Kredit';

    // Detect member from phone bindings, custom member names, or role keywords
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

    const scope: WalletScope = /\b(pribadi|sendiri|personal)\b/.test(lower) ? 'pribadi' : 'bersama';

    // Clean note text
    let cleanNote = working;
    if (matchedToken) {
      cleanNote = cleanNote.replace(matchedToken, '').trim();
    }
    cleanNote = cleanNote
      .replace(/^(catat|input|keluar|masuk)\s*[:\-]?\s*/i, '')
      .replace(/\s{2,}/g, ' ')
      .replace(/^[-,·:\s]+|[-,·:\s]+$/g, '');

    if (!cleanNote) {
      cleanNote = CATEGORY_MAP[category]?.label ?? 'Catatan WhatsApp';
    }

    const fingerprint = computeWhatsAppFingerprint(detectedDate, amount, line);

    drafts.push({
      id: generateId(),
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

export function buildWhatsAppMonthlyReport(
  monthKey: string,
  transactions: Transaction[],
  budgets: BudgetMap,
): string {
  const monthTx = transactions.filter((t) => getMonthKey(t.date) === monthKey);
  const income = monthTx
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);
  const expense = monthTx
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);
  const totalBudget = Object.values(budgets).reduce((sum, v) => sum + (v ?? 0), 0);

  const byCat = monthTx
    .filter((t) => t.type === 'expense')
    .reduce<Partial<Record<CategoryId, number>>>((acc, t) => {
      acc[t.category] = (acc[t.category] ?? 0) + t.amount;
      return acc;
    }, {});

  const topCategories = Object.entries(byCat)
    .sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))
    .slice(0, 4)
    .map(
      ([catId, amt]) =>
        `• ${CATEGORY_MAP[catId as CategoryId]?.label ?? catId}: ${formatIDR(amt ?? 0)}`,
    );

  const lines = [
    `*Laporan KasKeluarga — ${formatMonthLabelID(monthKey)}*`,
    `Pemasukan: ${formatIDR(income)}`,
    `Pengeluaran: ${formatIDR(expense)}`,
    `Selisih Kas: ${formatIDR(income - expense)}`,
    totalBudget > 0 ? `Sisa Anggaran: ${formatIDR(totalBudget - expense)}` : null,
    topCategories.length > 0 ? `\n*Pengeluaran Terbesar:*\n${topCategories.join('\n')}` : null,
    `\nDikirim dari KasKeluarga`,
  ].filter(Boolean);

  return lines.join('\n');
}

export function buildWhatsAppBillsReport(
  monthKey: string,
  bills: BillReminder[],
): string {
  const unpaid = bills.filter((b) => !isBillPaidForMonth(b, monthKey));
  if (unpaid.length === 0) {
    return `*Pengingat Tagihan KasKeluarga — ${formatMonthLabelID(monthKey)}*\nSemua tagihan bulan ini sudah lunas.`;
  }

  const totalUnpaid = unpaid.reduce((sum, b) => sum + b.amount, 0);
  const items = unpaid.map((b) => {
    const due = getBillEffectiveDueDate(b, monthKey);
    const diff = daysDiffFromToday(due);
    const status =
      diff < 0
        ? `Terlambat ${Math.abs(diff)} hr`
        : diff === 0
          ? 'Jatuh tempo HARI INI'
          : `${diff} hr lagi`;
    return `• ${b.title}: ${formatIDR(b.amount)} (${formatDateID(due)} — ${status})`;
  });

  return [
    `*Pengingat Tagihan KasKeluarga — ${formatMonthLabelID(monthKey)}*`,
    ...items,
    `\nTotal Belum Lunas: *${formatIDR(totalUnpaid)}*`,
  ].join('\n');
}

export function buildWhatsAppEWalletReport(ewallets: EWalletAccount[]): string {
  const total = ewallets.reduce((sum, w) => sum + w.balance, 0);
  const items = ewallets.map(
    (w) => `• ${w.label} (${w.provider}): ${formatIDR(w.balance)}`,
  );
  return [
    `*Saldo E-Wallet KasKeluarga*`,
    ...(items.length > 0 ? items : ['Belum ada akun E-Wallet terdaftar.']),
    `\nTotal Saldo E-Wallet: *${formatIDR(total)}*`,
  ].join('\n');
}

