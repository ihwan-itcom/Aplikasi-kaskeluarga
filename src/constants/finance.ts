import type {
  BillReminder,
  BudgetMap,
  CategoryId,
  CategoryMeta,
  EWalletAccount,
  EWalletProvider,
  FamilyMember,
  PaymentMethod,
  Transaction,
  UserAccount,
  WhatsAppSyncConfig,
} from '../types/finance';

export const STORAGE_KEYS = {
  TRANSACTIONS: 'kaskeluarga_transactions_v1',
  BUDGETS: 'kaskeluarga_budgets_v1',
  MEMBERS: 'kaskeluarga_members_v1',
  BILLS: 'kaskeluarga_bills_v1',
  EWALLETS: 'kaskeluarga_ewallets_v1',
  ACCOUNTS: 'kaskeluarga_accounts_v1',
  ACTIVE_ACCOUNT: 'kaskeluarga_active_account_v1',
  READ_NOTIFICATIONS: 'kaskeluarga_read_notif_v1',
  THEME: 'kaskeluarga_theme_v1',
  GOOGLE_SHEETS_CONFIG: 'kaskeluarga_google_sheets_v1',
  WHATSAPP_SYNC_CONFIG: 'kaskeluarga_wa_sync_v1',
  INITIALIZED: 'kaskeluarga_initialized_v1',
} as const;

export function generateWhatsAppSyncToken(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(18);
    crypto.getRandomValues(bytes);
    return (
      'kkwa_' +
      Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
    );
  }
  return `kkwa_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 14)}`;
}

export function createDefaultWhatsAppConfig(): WhatsAppSyncConfig {
  return {
    syncToken: generateWhatsAppSyncToken(),
    autoPolling: true,
    autoSaveValid: false,
    providerPreset: 'android_macro',
    replyMode: 'text',
    phoneBindings: {
      suami: '',
      istri: '',
      anak: '',
      reportTargetPhone: '',
    },
    processedFingerprints: [],
  };
}

export const DEFAULT_USER_ACCOUNTS: UserAccount[] = [
  {
    id: 'akun_1',
    memberId: 'suami',
    username: 'suami',
    displayName: 'Akun Suami (Ayah)',
    roleTitle: 'Kepala Keluarga',
    color: '#0F766E',
    pinHash: null,
    pinSalt: null,
  },
  {
    id: 'akun_2',
    memberId: 'istri',
    username: 'istri',
    displayName: 'Akun Istri (Ibu)',
    roleTitle: 'Pengelola Keuangan',
    color: '#0284C7',
    pinHash: null,
    pinSalt: null,
  },
];

export const EWALLET_PROVIDERS: {
  id: EWalletProvider;
  color: string;
  hint: string;
}[] = [
  { id: 'GoPay', color: '#00AA13', hint: 'QRIS, ojek online, tagihan' },
  { id: 'OVO', color: '#4C3494', hint: 'Belanja merchant & Grab' },
  { id: 'DANA', color: '#118EEA', hint: 'Transfer gratis & QRIS' },
  { id: 'ShopeePay', color: '#EE4D2D', hint: 'Belanja rumah & marketplace' },
  { id: 'LinkAja', color: '#E82529', hint: 'Transportasi & BUMN' },
  { id: 'Lainnya', color: '#475569', hint: 'Dompet digital lainnya' },
];

export function createSeedEWallets(): EWalletAccount[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'ew-gopay',
      provider: 'GoPay',
      label: 'GoPay Keluarga',
      accountNumber: '0812-••••-3410',
      balance: 850000,
      ownerId: 'suami',
      scope: 'bersama',
      color: '#00AA13',
      updatedAt: now,
    },
    {
      id: 'ew-dana',
      provider: 'DANA',
      label: 'DANA Belanja Ibu',
      accountNumber: '0813-••••-9821',
      balance: 620000,
      ownerId: 'istri',
      scope: 'bersama',
      color: '#118EEA',
      updatedAt: now,
    },
    {
      id: 'ew-ovo',
      provider: 'OVO',
      label: 'OVO Pribadi Suami',
      accountNumber: '0812-••••-3410',
      balance: 315000,
      ownerId: 'suami',
      scope: 'pribadi',
      color: '#4C3494',
      updatedAt: now,
    },
    {
      id: 'ew-shopeepay',
      provider: 'ShopeePay',
      label: 'ShopeePay Rumah & Anak',
      accountNumber: '0813-••••-9821',
      balance: 440000,
      ownerId: 'anak',
      scope: 'pribadi',
      color: '#EE4D2D',
      updatedAt: now,
    },
  ];
}

export const DEFAULT_FAMILY_MEMBERS: FamilyMember[] = [
  {
    id: 'suami',
    roleLabel: 'Suami',
    name: 'Ayah (Suami)',
    color: '#0F766E',
    monthlyTargetContribution: 8500000,
  },
  {
    id: 'istri',
    roleLabel: 'Istri',
    name: 'Ibu (Istri)',
    color: '#0284C7',
    monthlyTargetContribution: 4500000,
  },
  {
    id: 'anak',
    roleLabel: 'Anak',
    name: 'Anak',
    color: '#7C3AED',
    monthlyTargetContribution: 0,
  },
];

export const PAYMENT_METHODS: PaymentMethod[] = [
  'QRIS',
  'Transfer Bank',
  'Tunai',
  'E-Wallet',
  'Kartu Debit/Kredit',
];

export const QUICK_AMOUNTS: number[] = [
  25000,
  50000,
  100000,
  250000,
  500000,
  1000000,
];

export const CATEGORIES: CategoryMeta[] = [
  {
    id: 'makan',
    label: 'Makan & Minum',
    type: 'expense',
    color: '#0F766E',
    description: 'Belanja dapur, lauk, makan di luar, kopi',
  },
  {
    id: 'belanja',
    label: 'Rumah Tangga',
    type: 'expense',
    color: '#0284C7',
    description: 'Kebutuhan rumah, kebersihan, perlengkapan keluarga',
  },
  {
    id: 'tagihan',
    label: 'Tagihan & Utilitas',
    type: 'expense',
    color: '#D97706',
    description: 'Listrik PLN, air PDAM, internet, pulsa, cicilan',
  },
  {
    id: 'transportasi',
    label: 'Transportasi',
    type: 'expense',
    color: '#4F46E5',
    description: 'Bensin, tol, parkir, ojek online, servis kendaraan',
  },
  {
    id: 'kesehatan',
    label: 'Kesehatan',
    type: 'expense',
    color: '#DC2626',
    description: 'Obat, dokter, vitamin, iuran BPJS/asuransi',
  },
  {
    id: 'pendidikan',
    label: 'Pendidikan & Anak',
    type: 'expense',
    color: '#7C3AED',
    description: 'SPP sekolah, buku, les, uang saku anak',
  },
  {
    id: 'hiburan',
    label: 'Hiburan & Rekreasi',
    type: 'expense',
    color: '#DB2777',
    description: 'Wisata keluarga, langganan streaming, hobi',
  },
  {
    id: 'tabungan',
    label: 'Tabungan & Dana Darurat',
    type: 'expense',
    color: '#059669',
    description: 'Setoran tabungan berencana, reksadana, emas',
  },
  {
    id: 'lainnya_keluar',
    label: 'Pengeluaran Lainnya',
    type: 'expense',
    color: '#64748B',
    description: 'Donasi, hadiah keluarga, kebutuhan tak terduga',
  },
  {
    id: 'gaji',
    label: 'Gaji Bulanan',
    type: 'income',
    color: '#15803D',
    description: 'Gaji pokok dan tunjangan tetap',
  },
  {
    id: 'bonus',
    label: 'Bonus & THR',
    type: 'income',
    color: '#0D9488',
    description: 'Insentif kinerja, uang lembur, atau THR',
  },
  {
    id: 'usaha',
    label: 'Usaha & Sampingan',
    type: 'income',
    color: '#0369A1',
    description: 'Hasil dagang, proyek lepas, jasa keluarga',
  },
  {
    id: 'investasi',
    label: 'Imbal Hasil & Dividen',
    type: 'income',
    color: '#65A30D',
    description: 'Bunga deposito, dividen, bagi hasil',
  },
  {
    id: 'lainnya_masuk',
    label: 'Pemasukan Lainnya',
    type: 'income',
    color: '#475569',
    description: 'Pengembalian dana, hadiah, pemasukan lain',
  },
];

export const EXPENSE_CATEGORIES = CATEGORIES.filter((c) => c.type === 'expense');
export const INCOME_CATEGORIES = CATEGORIES.filter((c) => c.type === 'income');

export const CATEGORY_MAP: Record<CategoryId, CategoryMeta> = CATEGORIES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<CategoryId, CategoryMeta>,
);

export const DEFAULT_BUDGETS: BudgetMap = {
  makan: 2800000,
  belanja: 1500000,
  tagihan: 1750000,
  transportasi: 1000000,
  kesehatan: 600000,
  pendidikan: 1200000,
  hiburan: 600000,
  tabungan: 2000000,
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function monthOffsetStr(referenceDate: Date, deltaMonths: number): string {
  const d = new Date(referenceDate.getFullYear(), referenceDate.getMonth() + deltaMonths, 1);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
}

export function createSeedTransactions(referenceDate = new Date()): Transaction[] {
  const day = referenceDate.getDate();
  const clampDay = (targetDay: number) => pad2(Math.min(targetDay, Math.max(1, day)));

  const m0 = monthOffsetStr(referenceDate, 0);
  const m1 = monthOffsetStr(referenceDate, -1);
  const m2 = monthOffsetStr(referenceDate, -2);
  const m3 = monthOffsetStr(referenceDate, -3);

  return [
    {
      id: 'seed-1',
      type: 'income',
      amount: 9200000,
      date: `${m0}-01`,
      category: 'gaji',
      paymentMethod: 'Transfer Bank',
      note: 'Gaji bulanan Suami untuk kas keluarga',
      memberId: 'suami',
      scope: 'bersama',
      source: 'manual',
      createdAt: `${m0}-01T08:30:00.000Z`,
    },
    {
      id: 'seed-2',
      type: 'income',
      amount: 4500000,
      date: `${m0}-02`,
      category: 'gaji',
      paymentMethod: 'Transfer Bank',
      note: 'Gaji bulanan Istri masuk kas bersama',
      memberId: 'istri',
      scope: 'bersama',
      source: 'manual',
      createdAt: `${m0}-02T09:15:00.000Z`,
    },
    {
      id: 'seed-2b',
      type: 'income',
      amount: 1450000,
      date: `${m0}-${clampDay(4)}`,
      category: 'usaha',
      paymentMethod: 'Transfer Bank',
      note: 'Proyek sampingan akhir pekan',
      memberId: 'suami',
      scope: 'pribadi',
      source: 'manual',
      createdAt: `${m0}-04T14:15:00.000Z`,
    },
    {
      id: 'seed-3',
      type: 'expense',
      amount: 2000000,
      date: `${m0}-02`,
      category: 'tabungan',
      paymentMethod: 'Transfer Bank',
      note: 'Setoran dana darurat keluarga',
      memberId: 'suami',
      scope: 'bersama',
      source: 'manual',
      createdAt: `${m0}-02T10:00:00.000Z`,
    },
    {
      id: 'seed-4',
      type: 'expense',
      amount: 1480000,
      date: `${m0}-${clampDay(5)}`,
      category: 'tagihan',
      paymentMethod: 'Transfer Bank',
      note: 'Listrik PLN, internet rumah, dan air PDAM',
      memberId: 'suami',
      scope: 'bersama',
      source: 'tagihan',
      createdAt: `${m0}-05T10:20:00.000Z`,
    },
    {
      id: 'seed-5',
      type: 'expense',
      amount: 1150000,
      date: `${m0}-${clampDay(6)}`,
      category: 'pendidikan',
      paymentMethod: 'Transfer Bank',
      note: 'Biaya SPP sekolah dan buku pelajaran',
      memberId: 'anak',
      scope: 'bersama',
      source: 'tagihan',
      createdAt: `${m0}-06T11:00:00.000Z`,
    },
    {
      id: 'seed-6',
      type: 'expense',
      amount: 1320000,
      date: `${m0}-${clampDay(7)}`,
      category: 'belanja',
      paymentMethod: 'Kartu Debit/Kredit',
      note: 'Belanja bulanan beras, minyak, dan keperluan dapur',
      memberId: 'istri',
      scope: 'bersama',
      source: 'manual',
      createdAt: `${m0}-07T16:45:00.000Z`,
    },
    {
      id: 'seed-7',
      type: 'expense',
      amount: 940000,
      date: `${m0}-${clampDay(8)}`,
      category: 'makan',
      paymentMethod: 'QRIS',
      note: 'Belanja sayur, lauk mingguan, dan makan siang',
      memberId: 'istri',
      scope: 'bersama',
      source: 'whatsapp',
      createdAt: `${m0}-08T12:30:00.000Z`,
    },
    {
      id: 'seed-8',
      type: 'expense',
      amount: 520000,
      date: `${m0}-${clampDay(9)}`,
      category: 'transportasi',
      paymentMethod: 'E-Wallet',
      ewalletId: 'ew-ovo',
      note: 'Isi BBM Pertamax dan saldo e-toll via OVO',
      memberId: 'suami',
      scope: 'pribadi',
      source: 'manual',
      createdAt: `${m0}-09T18:10:00.000Z`,
    },
    {
      id: 'seed-9',
      type: 'expense',
      amount: 640000,
      date: `${m0}-${clampDay(10)}`,
      category: 'kesehatan',
      paymentMethod: 'QRIS',
      note: 'Vitamin anak dan iuran BPJS keluarga',
      memberId: 'istri',
      scope: 'bersama',
      source: 'manual',
      createdAt: `${m0}-10T15:20:00.000Z`,
    },
    {
      id: 'seed-10',
      type: 'expense',
      amount: 1450000,
      date: `${m0}-${clampDay(11)}`,
      category: 'makan',
      paymentMethod: 'E-Wallet',
      ewalletId: 'ew-gopay',
      note: 'Makan malam keluarga akhir pekan (GoPay)',
      memberId: 'suami',
      scope: 'bersama',
      source: 'manual',
      createdAt: `${m0}-11T19:40:00.000Z`,
    },
    {
      id: 'seed-11',
      type: 'expense',
      amount: 275000,
      date: `${m0}-${clampDay(12)}`,
      category: 'hiburan',
      paymentMethod: 'E-Wallet',
      ewalletId: 'ew-shopeepay',
      note: 'Uang jajan & tiket rekreasi Anak',
      memberId: 'anak',
      scope: 'pribadi',
      source: 'whatsapp',
      createdAt: `${m0}-12T13:05:00.000Z`,
    },
    {
      id: 'seed-m1-in',
      type: 'income',
      amount: 13700000,
      date: `${m1}-01`,
      category: 'gaji',
      paymentMethod: 'Transfer Bank',
      note: 'Total gaji keluarga bulan lalu',
      memberId: 'suami',
      scope: 'bersama',
      source: 'manual',
      createdAt: `${m1}-01T08:30:00.000Z`,
    },
    {
      id: 'seed-m1-out1',
      type: 'expense',
      amount: 8450000,
      date: `${m1}-15`,
      category: 'belanja',
      paymentMethod: 'Transfer Bank',
      note: 'Pengeluaran rumah tangga, makan & tagihan bulan lalu',
      memberId: 'istri',
      scope: 'bersama',
      source: 'manual',
      createdAt: `${m1}-15T12:00:00.000Z`,
    },
    {
      id: 'seed-m2-in',
      type: 'income',
      amount: 13200000,
      date: `${m2}-01`,
      category: 'gaji',
      paymentMethod: 'Transfer Bank',
      note: 'Pemasukan gabungan 2 bulan lalu',
      memberId: 'suami',
      scope: 'bersama',
      source: 'manual',
      createdAt: `${m2}-01T08:30:00.000Z`,
    },
    {
      id: 'seed-m2-out',
      type: 'expense',
      amount: 9100000,
      date: `${m2}-18`,
      category: 'tagihan',
      paymentMethod: 'Transfer Bank',
      note: 'Biaya operasional & servis kendaraan keluarga',
      memberId: 'suami',
      scope: 'bersama',
      source: 'manual',
      createdAt: `${m2}-18T14:00:00.000Z`,
    },
    {
      id: 'seed-m3-in',
      type: 'income',
      amount: 12900000,
      date: `${m3}-01`,
      category: 'gaji',
      paymentMethod: 'Transfer Bank',
      note: 'Gaji gabungan 3 bulan lalu',
      memberId: 'istri',
      scope: 'bersama',
      source: 'manual',
      createdAt: `${m3}-01T08:30:00.000Z`,
    },
    {
      id: 'seed-m3-out',
      type: 'expense',
      amount: 7950000,
      date: `${m3}-12`,
      category: 'makan',
      paymentMethod: 'QRIS',
      note: 'Kebutuhan rumah tangga dan sekolah anak',
      memberId: 'istri',
      scope: 'bersama',
      source: 'manual',
      createdAt: `${m3}-12T10:00:00.000Z`,
    },
  ];
}

export function createSeedBills(referenceDate = new Date()): BillReminder[] {
  const year = referenceDate.getFullYear();
  const month = referenceDate.getMonth() + 1;
  const day = referenceDate.getDate();

  const fmtDate = (dOffset: number) => {
    const dt = new Date(year, month - 1, day + dOffset);
    return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
  };

  const currentMonthKey = `${year}-${pad2(month)}`;

  return [
    {
      id: 'bill-pln',
      title: 'Tagihan Listrik PLN & Internet WiFi',
      amount: 850000,
      dueDate: fmtDate(2),
      recurrence: 'bulanan',
      category: 'tagihan',
      memberId: 'suami',
      scope: 'bersama',
      paidMonths: [],
      reminderDaysBefore: 5,
      notes: 'Bayar lewat mobile banking sebelum tanggal jatuh tempo',
    },
    {
      id: 'bill-bpjs',
      title: 'Iuran BPJS Kesehatan Keluarga',
      amount: 450000,
      dueDate: fmtDate(-1),
      recurrence: 'bulanan',
      category: 'kesehatan',
      memberId: 'istri',
      scope: 'bersama',
      paidMonths: [],
      reminderDaysBefore: 5,
      notes: 'Kepesertaan 3 anggota keluarga',
    },
    {
      id: 'bill-spp',
      title: 'SPP Sekolah & Ekstrakurikuler Anak',
      amount: 1150000,
      dueDate: `${currentMonthKey}-${pad2(Math.min(25, Math.max(10, day + 8)))}`,
      recurrence: 'bulanan',
      category: 'pendidikan',
      memberId: 'anak',
      scope: 'bersama',
      paidMonths: [currentMonthKey],
      reminderDaysBefore: 7,
      notes: 'Sudah dibayar bulan ini via Virtual Account',
    },
    {
      id: 'bill-pdam',
      title: 'Air PDAM & Iuran Kebersihan RT',
      amount: 215000,
      dueDate: fmtDate(6),
      recurrence: 'bulanan',
      category: 'tagihan',
      memberId: 'istri',
      scope: 'bersama',
      paidMonths: [],
      reminderDaysBefore: 5,
      notes: 'Pembayaran rutin awal hingga pertengahan bulan',
    },
  ];
}
