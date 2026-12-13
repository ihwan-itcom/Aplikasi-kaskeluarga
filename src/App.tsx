import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Bell,
  BellRing,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  LayoutDashboard,
  LayoutGrid,
  ListOrdered,
  LogOut,
  MessageSquarePlus,
  Moon,
  PiggyBank,
  Plus,
  Settings,
  Smartphone,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { AnalyticsView } from './components/AnalyticsView';
import { BillsView } from './components/BillsView';
import { BudgetsView } from './components/BudgetsView';
import { DashboardView } from './components/DashboardView';
import { EWalletsView } from './components/EWalletsView';
import { FamilyView } from './components/FamilyView';
import { LoginScreen } from './components/LoginScreen';
import { NotificationCenter } from './components/NotificationCenter';
import { SettingsView } from './components/SettingsView';
import { TransactionModal } from './components/TransactionModal';
import { TransactionsView } from './components/TransactionsView';
import { WhatsAppModal } from './components/WhatsAppModal';
import {
  CATEGORIES,
  createDefaultWhatsAppConfig,
  createSeedBills,
  createSeedEWallets,
  createSeedTransactions,
  DEFAULT_BUDGETS,
  DEFAULT_FAMILY_MEMBERS,
  DEFAULT_USER_ACCOUNTS,
  EXPENSE_CATEGORIES,
  generateWhatsAppSyncToken,
  STORAGE_KEYS,
} from './constants/finance';
import type { User } from 'firebase/auth';
import {
  getGoogleAccessToken,
  googleSignIn,
  googleSignOut,
  initGoogleAuth,
  invalidateGoogleAccessToken,
} from './services/googleAuth';
import {
  appendTransactionsToSpreadsheet,
  GoogleWorkspaceError,
} from './services/googleWorkspace';
import {
  acknowledgeWhatsAppInbox,
  fetchWhatsAppInbox,
} from './services/whatsappSync';
import { usePWAInstall } from './hooks/usePWAInstall';
import type {
  AccountId,
  ActiveTab,
  AppNotificationItem,
  BillReminder,
  BudgetMap,
  CategoryId,
  EWalletAccount,
  FamilyMember,
  GoogleSheetsConfig,
  MemberId,
  SettingsSection,
  ThemeMode,
  ToastNotice,
  Transaction,
  UserAccount,
  WalletScope,
  WhatsAppInboxItem,
  WhatsAppSyncConfig,
} from './types/finance';
import {
  daysDiffFromToday,
  formatDateID,
  formatIDR,
  formatMonthLabelID,
  generateId,
  getBillEffectiveDueDate,
  getCurrentMonthKey,
  getMonthKey,
  getTodayDateString,
  isBillPaidForMonth,
  parseWhatsAppMessages,
  shiftMonthKey,
} from './utils/format';

function loadInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.THEME);
    if (saved === 'dark' || saved === 'light') return saved;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
    ) {
      return 'dark';
    }
  } catch {
    // Ignore
  }
  return 'light';
}

function loadInitialSheetsConfig(): GoogleSheetsConfig | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.GOOGLE_SHEETS_CONFIG);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GoogleSheetsConfig>;
    if (
      parsed &&
      typeof parsed.spreadsheetId === 'string' &&
      parsed.spreadsheetId.trim()
    ) {
      return {
        spreadsheetId: parsed.spreadsheetId,
        spreadsheetTitle: parsed.spreadsheetTitle || 'Laporan KasKeluarga',
        spreadsheetUrl:
          parsed.spreadsheetUrl ||
          `https://docs.google.com/spreadsheets/d/${encodeURIComponent(
            parsed.spreadsheetId,
          )}`,
        autoLogTransactions: Boolean(parsed.autoLogTransactions),
        lastSyncedAt: parsed.lastSyncedAt,
      };
    }
  } catch {
    // Ignore
  }
  return null;
}

function loadInitialWhatsAppConfig(): WhatsAppSyncConfig {
  const fallback = createDefaultWhatsAppConfig();
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.WHATSAPP_SYNC_CONFIG);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<WhatsAppSyncConfig>;
    if (!parsed || typeof parsed !== 'object') return fallback;
    const syncToken =
      typeof parsed.syncToken === 'string' && parsed.syncToken.trim().length >= 16
        ? parsed.syncToken.trim()
        : generateWhatsAppSyncToken();
    return {
      syncToken,
      autoPolling: parsed.autoPolling !== undefined ? Boolean(parsed.autoPolling) : true,
      autoSaveValid: Boolean(parsed.autoSaveValid),
      providerPreset:
        parsed.providerPreset === 'fonnte' ||
        parsed.providerPreset === 'wablas' ||
        parsed.providerPreset === 'autoresponder' ||
        parsed.providerPreset === 'meta_cloud'
          ? parsed.providerPreset
          : 'android_macro',
      replyMode:
        parsed.replyMode === 'silent' ||
        parsed.replyMode === 'autoresponder' ||
        parsed.replyMode === 'json'
          ? parsed.replyMode
          : 'text',
      phoneBindings: {
        suami: parsed.phoneBindings?.suami ?? '',
        istri: parsed.phoneBindings?.istri ?? '',
        anak: parsed.phoneBindings?.anak ?? '',
        reportTargetPhone: parsed.phoneBindings?.reportTargetPhone ?? '',
      },
      lastSyncedAt: parsed.lastSyncedAt,
      processedFingerprints: Array.isArray(parsed.processedFingerprints)
        ? parsed.processedFingerprints.filter((x): x is string => typeof x === 'string').slice(0, 500)
        : [],
    };
  } catch {
    return fallback;
  }
}

function loadInitialState(): {
  transactions: Transaction[];
  budgets: BudgetMap;
  members: FamilyMember[];
  bills: BillReminder[];
  ewallets: EWalletAccount[];
  accounts: UserAccount[];
  activeAccountId: AccountId;
  readNotifications: string[];
} {
  try {
    const initialized = localStorage.getItem(STORAGE_KEYS.INITIALIZED);
    const rawTx = localStorage.getItem(STORAGE_KEYS.TRANSACTIONS);
    const rawBudgets = localStorage.getItem(STORAGE_KEYS.BUDGETS);
    const rawMembers = localStorage.getItem(STORAGE_KEYS.MEMBERS);
    const rawBills = localStorage.getItem(STORAGE_KEYS.BILLS);
    const rawEWallets = localStorage.getItem(STORAGE_KEYS.EWALLETS);
    const rawAccounts = localStorage.getItem(STORAGE_KEYS.ACCOUNTS);
    const rawActiveAcc = localStorage.getItem(STORAGE_KEYS.ACTIVE_ACCOUNT);
    const rawRead = localStorage.getItem(STORAGE_KEYS.READ_NOTIFICATIONS);

    if (!initialized && !rawTx && !rawBudgets) {
      const seedTx = createSeedTransactions();
      const seedBills = createSeedBills();
      const seedEWallets = createSeedEWallets();
      localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(seedTx));
      localStorage.setItem(STORAGE_KEYS.BUDGETS, JSON.stringify(DEFAULT_BUDGETS));
      localStorage.setItem(STORAGE_KEYS.MEMBERS, JSON.stringify(DEFAULT_FAMILY_MEMBERS));
      localStorage.setItem(STORAGE_KEYS.BILLS, JSON.stringify(seedBills));
      localStorage.setItem(STORAGE_KEYS.EWALLETS, JSON.stringify(seedEWallets));
      localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(DEFAULT_USER_ACCOUNTS));
      localStorage.setItem(STORAGE_KEYS.ACTIVE_ACCOUNT, 'akun_1');
      localStorage.setItem(STORAGE_KEYS.INITIALIZED, '1');
      return {
        transactions: seedTx,
        budgets: DEFAULT_BUDGETS,
        members: DEFAULT_FAMILY_MEMBERS,
        bills: seedBills,
        ewallets: seedEWallets,
        accounts: DEFAULT_USER_ACCOUNTS,
        activeAccountId: 'akun_1',
        readNotifications: [],
      };
    }

    const parsedTxRaw = rawTx ? (JSON.parse(rawTx) as Partial<Transaction>[]) : [];
    const transactions: Transaction[] = Array.isArray(parsedTxRaw)
      ? parsedTxRaw.map((t) => ({
          id: t.id ?? generateId(),
          type: t.type === 'income' ? 'income' : 'expense',
          amount: Number(t.amount) || 0,
          date: t.date ?? `${getCurrentMonthKey()}-01`,
          category: t.category ?? 'lainnya_keluar',
          paymentMethod: t.paymentMethod ?? 'Tunai',
          note: t.note ?? '',
          memberId: t.memberId ?? 'suami',
          scope: t.scope ?? 'bersama',
          ewalletId: t.ewalletId,
          source: t.source ?? 'manual',
          createdAt: t.createdAt ?? new Date().toISOString(),
        }))
      : [];

    const parsedBudgets = rawBudgets ? (JSON.parse(rawBudgets) as BudgetMap) : {};
    const parsedMembers = rawMembers ? (JSON.parse(rawMembers) as FamilyMember[]) : [];
    const parsedBills = rawBills ? (JSON.parse(rawBills) as BillReminder[]) : createSeedBills();
    const parsedEWallets = rawEWallets
      ? (JSON.parse(rawEWallets) as EWalletAccount[])
      : createSeedEWallets();
    const parsedAccounts = rawAccounts
      ? (JSON.parse(rawAccounts) as UserAccount[])
      : DEFAULT_USER_ACCOUNTS;
    const activeAccountId: AccountId = rawActiveAcc === 'akun_2' ? 'akun_2' : 'akun_1';
    const parsedRead = rawRead ? (JSON.parse(rawRead) as string[]) : [];

    return {
      transactions,
      budgets: parsedBudgets && typeof parsedBudgets === 'object' ? parsedBudgets : {},
      members:
        Array.isArray(parsedMembers) && parsedMembers.length === 3
          ? parsedMembers
          : DEFAULT_FAMILY_MEMBERS,
      bills: Array.isArray(parsedBills) ? parsedBills : [],
      ewallets: Array.isArray(parsedEWallets) ? parsedEWallets : createSeedEWallets(),
      accounts:
        Array.isArray(parsedAccounts) && parsedAccounts.length === 2
          ? parsedAccounts
          : DEFAULT_USER_ACCOUNTS,
      activeAccountId,
      readNotifications: Array.isArray(parsedRead) ? parsedRead : [],
    };
  } catch {
    return {
      transactions: createSeedTransactions(),
      budgets: DEFAULT_BUDGETS,
      members: DEFAULT_FAMILY_MEMBERS,
      bills: createSeedBills(),
      ewallets: createSeedEWallets(),
      accounts: DEFAULT_USER_ACCOUNTS,
      activeAccountId: 'akun_1',
      readNotifications: [],
    };
  }
}

const NAV_ITEMS: { id: ActiveTab; label: string }[] = [
  { id: 'dashboard', label: 'Ringkasan' },
  { id: 'history', label: 'Riwayat & Filter' },
  { id: 'ewallets', label: 'Menu E-Wallet' },
  { id: 'bills', label: 'Pengingat Tagihan' },
  { id: 'analytics', label: 'Grafik Analitik' },
  { id: 'budgets', label: 'Anggaran Bulanan' },
  { id: 'family', label: 'Keluarga & Bersama' },
  { id: 'settings', label: 'Pengaturan' },
];

const NAV_FEATURE_STYLES: Record<
  ActiveTab,
  {
    iconBox: string;
    activeIconBox: string;
    activeRow: string;
    tileCard: string;
    activeTileCard: string;
    bottomIcon: string;
    bottomActiveText: string;
  }
> = {
  dashboard: {
    iconBox: 'bg-teal-50 dark:bg-teal-950/70 text-teal-600 dark:text-teal-400',
    activeIconBox: 'bg-teal-600 text-white',
    activeRow: 'bg-teal-50/90 dark:bg-teal-950/70 text-teal-900 dark:text-teal-200 font-semibold',
    tileCard: 'border-teal-200/70 dark:border-teal-900/60 bg-teal-50/35 dark:bg-teal-950/25',
    activeTileCard: 'border-teal-600 bg-teal-50 dark:bg-teal-950/70 text-teal-900 dark:text-teal-200',
    bottomIcon: 'text-teal-600 dark:text-teal-400',
    bottomActiveText: 'text-teal-700 dark:text-teal-300 font-semibold',
  },
  history: {
    iconBox: 'bg-sky-50 dark:bg-sky-950/70 text-sky-600 dark:text-sky-400',
    activeIconBox: 'bg-sky-600 text-white',
    activeRow: 'bg-sky-50/90 dark:bg-sky-950/70 text-sky-900 dark:text-sky-200 font-semibold',
    tileCard: 'border-sky-200/70 dark:border-sky-900/60 bg-sky-50/35 dark:bg-sky-950/25',
    activeTileCard: 'border-sky-600 bg-sky-50 dark:bg-sky-950/70 text-sky-900 dark:text-sky-200',
    bottomIcon: 'text-sky-600 dark:text-sky-400',
    bottomActiveText: 'text-sky-700 dark:text-sky-300 font-semibold',
  },
  ewallets: {
    iconBox: 'bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400',
    activeIconBox: 'bg-indigo-600 text-white',
    activeRow: 'bg-indigo-50/90 dark:bg-indigo-950/70 text-indigo-900 dark:text-indigo-200 font-semibold',
    tileCard: 'border-indigo-200/70 dark:border-indigo-900/60 bg-indigo-50/35 dark:bg-indigo-950/25',
    activeTileCard: 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/70 text-indigo-900 dark:text-indigo-200',
    bottomIcon: 'text-indigo-600 dark:text-indigo-400',
    bottomActiveText: 'text-indigo-700 dark:text-indigo-300 font-semibold',
  },
  bills: {
    iconBox: 'bg-amber-50 dark:bg-amber-950/70 text-amber-600 dark:text-amber-400',
    activeIconBox: 'bg-amber-600 text-white',
    activeRow: 'bg-amber-50/90 dark:bg-amber-950/70 text-amber-900 dark:text-amber-200 font-semibold',
    tileCard: 'border-amber-200/70 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/25',
    activeTileCard: 'border-amber-600 bg-amber-50 dark:bg-amber-950/70 text-amber-900 dark:text-amber-200',
    bottomIcon: 'text-amber-600 dark:text-amber-400',
    bottomActiveText: 'text-amber-700 dark:text-amber-300 font-semibold',
  },
  analytics: {
    iconBox: 'bg-violet-50 dark:bg-violet-950/70 text-violet-600 dark:text-violet-400',
    activeIconBox: 'bg-violet-600 text-white',
    activeRow: 'bg-violet-50/90 dark:bg-violet-950/70 text-violet-900 dark:text-violet-200 font-semibold',
    tileCard: 'border-violet-200/70 dark:border-violet-900/60 bg-violet-50/40 dark:bg-violet-950/25',
    activeTileCard: 'border-violet-600 bg-violet-50 dark:bg-violet-950/70 text-violet-900 dark:text-violet-200',
    bottomIcon: 'text-violet-600 dark:text-violet-400',
    bottomActiveText: 'text-violet-700 dark:text-violet-300 font-semibold',
  },
  budgets: {
    iconBox: 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400',
    activeIconBox: 'bg-emerald-600 text-white',
    activeRow: 'bg-emerald-50/90 dark:bg-emerald-950/70 text-emerald-900 dark:text-emerald-200 font-semibold',
    tileCard: 'border-emerald-200/70 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/25',
    activeTileCard: 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/70 text-emerald-900 dark:text-emerald-200',
    bottomIcon: 'text-emerald-600 dark:text-emerald-400',
    bottomActiveText: 'text-emerald-700 dark:text-emerald-300 font-semibold',
  },
  family: {
    iconBox: 'bg-rose-50 dark:bg-rose-950/70 text-rose-600 dark:text-rose-400',
    activeIconBox: 'bg-rose-600 text-white',
    activeRow: 'bg-rose-50/90 dark:bg-rose-950/70 text-rose-900 dark:text-rose-200 font-semibold',
    tileCard: 'border-rose-200/70 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/25',
    activeTileCard: 'border-rose-600 bg-rose-50 dark:bg-rose-950/70 text-rose-900 dark:text-rose-200',
    bottomIcon: 'text-rose-600 dark:text-rose-400',
    bottomActiveText: 'text-rose-700 dark:text-rose-300 font-semibold',
  },
  settings: {
    iconBox: 'bg-cyan-50 dark:bg-cyan-950/70 text-cyan-600 dark:text-cyan-400',
    activeIconBox: 'bg-cyan-600 text-white',
    activeRow: 'bg-cyan-50/90 dark:bg-cyan-950/70 text-cyan-900 dark:text-cyan-200 font-semibold',
    tileCard: 'border-cyan-200/70 dark:border-cyan-900/60 bg-cyan-50/40 dark:bg-cyan-950/25',
    activeTileCard: 'border-cyan-600 bg-cyan-50 dark:bg-cyan-950/70 text-cyan-900 dark:text-cyan-200',
    bottomIcon: 'text-cyan-600 dark:text-cyan-400',
    bottomActiveText: 'text-cyan-700 dark:text-cyan-300 font-semibold',
  },
};

const VIEW_TITLES: Record<ActiveTab, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Ringkasan Keuangan',
    subtitle: 'Pantau saldo, filter kategori, tagihan dekat, dan e-wallet keluarga.',
  },
  history: {
    title: 'Riwayat & Filter Kategori',
    subtitle: 'Cari, filter per kategori, bulan, anggota, serta dompet bersama/pribadi.',
  },
  ewallets: {
    title: 'Menu E-Wallet',
    subtitle: 'Kelola saldo GoPay, OVO, DANA, ShopeePay, top up, dan pembayaran.',
  },
  bills: {
    title: 'Pengingat Tagihan',
    subtitle: 'Kelola tagihan rutin keluarga dan tandai lunas otomatis ke catatan kas.',
  },
  analytics: {
    title: 'Grafik Analitik',
    subtitle: 'Analisis tren 6 bulan, rasio hemat, dan belanja tiap anggota keluarga.',
  },
  budgets: {
    title: 'Anggaran Bulanan',
    subtitle: 'Atur batas pengeluaran per kategori dengan indikator peringatan otomatis.',
  },
  family: {
    title: 'Profil Keluarga & Bersama',
    subtitle: 'Kelola profil Suami, Istri, Anak serta pembagian kas bersama dan pribadi.',
  },
  settings: {
    title: 'Pengaturan',
    subtitle: 'Kelola Akun Login & Android, Data & Cadangan Cloud, serta Sinkronisasi WhatsApp.',
  },
};

export default function App() {
  const [initialState] = useState(loadInitialState);
  const [transactions, setTransactions] = useState<Transaction[]>(initialState.transactions);
  const [budgets, setBudgets] = useState<BudgetMap>(initialState.budgets);
  const [members, setMembers] = useState<FamilyMember[]>(initialState.members);
  const [bills, setBills] = useState<BillReminder[]>(initialState.bills);
  const [ewallets, setEWallets] = useState<EWalletAccount[]>(initialState.ewallets);
  const [accounts, setAccounts] = useState<UserAccount[]>(initialState.accounts);
  const [activeAccountId, setActiveAccountId] = useState<AccountId>(
    initialState.activeAccountId,
  );
  const [isLocked, setIsLocked] = useState<boolean>(() => {
    const active = initialState.accounts.find((a) => a.id === initialState.activeAccountId);
    return Boolean(active?.pinHash && active?.pinSalt);
  });
  const [loginTargetId, setLoginTargetId] = useState<AccountId>(initialState.activeAccountId);

  const [readNotifications, setReadNotifications] = useState<string[]>(
    initialState.readNotifications,
  );
  const [theme, setTheme] = useState<ThemeMode>(loadInitialTheme);

  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [settingsSection, setSettingsSection] = useState<SettingsSection>('account');
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthKey);
  const [workspaceMember, setWorkspaceMember] = useState<MemberId | 'all'>('all');
  const [workspaceScope, setWorkspaceScope] = useState<WalletScope | 'all'>('all');
  const [workspaceCategory, setWorkspaceCategory] = useState<CategoryId | 'all'>('all');

  const [historyInitialCategory, setHistoryInitialCategory] = useState<CategoryId | 'all'>('all');
  const [historyInitialMember, setHistoryInitialMember] = useState<MemberId | 'all'>('all');
  const [historyInitialScope, setHistoryInitialScope] = useState<WalletScope | 'all'>('all');
  const [historyFilterNonce, setHistoryFilterNonce] = useState(0);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [prefillEWallet, setPrefillEWallet] = useState<EWalletAccount | null>(null);
  const [isWhatsAppOpen, setIsWhatsAppOpen] = useState(false);
  const [waModalInitialText, setWaModalInitialText] = useState('');
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isMobileMoreOpen, setIsMobileMoreOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [toast, setToast] = useState<ToastNotice | null>(null);

  const { isInstallable, isInstalled, install } = usePWAInstall();

  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [needsGoogleAuth, setNeedsGoogleAuth] = useState<boolean>(true);
  const [isGoogleSigningIn, setIsGoogleSigningIn] = useState<boolean>(false);
  const [sheetsConfig, setSheetsConfig] = useState<GoogleSheetsConfig | null>(
    loadInitialSheetsConfig,
  );
  const [waConfig, setWaConfig] = useState<WhatsAppSyncConfig>(loadInitialWhatsAppConfig);
  const [waInboxItems, setWaInboxItems] = useState<WhatsAppInboxItem[]>([]);
  const [isSyncingWa, setIsSyncingWa] = useState(false);
  const waSyncInFlightRef = useRef(false);

  const [browserPermission, setBrowserPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return window.Notification.permission;
  });

  const activeAccount = accounts.find((a) => a.id === activeAccountId) ?? accounts[0];

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(STORAGE_KEYS.THEME, theme);
    } catch {
      // Ignore
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(transactions));
      localStorage.setItem(STORAGE_KEYS.INITIALIZED, '1');
    } catch {
      // Ignore
    }
  }, [transactions]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.BUDGETS, JSON.stringify(budgets));
    } catch {
      // Ignore
    }
  }, [budgets]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.MEMBERS, JSON.stringify(members));
    } catch {
      // Ignore
    }
  }, [members]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.BILLS, JSON.stringify(bills));
    } catch {
      // Ignore
    }
  }, [bills]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.EWALLETS, JSON.stringify(ewallets));
    } catch {
      // Ignore
    }
  }, [ewallets]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(accounts));
      localStorage.setItem(STORAGE_KEYS.ACTIVE_ACCOUNT, activeAccountId);
    } catch {
      // Ignore
    }
  }, [accounts, activeAccountId]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.READ_NOTIFICATIONS, JSON.stringify(readNotifications));
    } catch {
      // Ignore
    }
  }, [readNotifications]);

  useEffect(() => {
    const unsubscribe = initGoogleAuth(
      (user) => {
        setGoogleUser(user);
        setNeedsGoogleAuth(false);
      },
      () => {
        setGoogleUser(null);
        setNeedsGoogleAuth(true);
      },
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    try {
      if (sheetsConfig) {
        localStorage.setItem(
          STORAGE_KEYS.GOOGLE_SHEETS_CONFIG,
          JSON.stringify(sheetsConfig),
        );
      } else {
        localStorage.removeItem(STORAGE_KEYS.GOOGLE_SHEETS_CONFIG);
      }
    } catch {
      // Ignore
    }
  }, [sheetsConfig]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.WHATSAPP_SYNC_CONFIG, JSON.stringify(waConfig));
    } catch {
      // Ignore
    }
  }, [waConfig]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const sharedText =
      params.get('wa_text') || params.get('text') || params.get('wa') || '';
    const sharedTitle = params.get('wa_title') || params.get('title') || '';
    const combined = [sharedTitle, sharedText].filter(Boolean).join(': ').trim();
    if (combined) {
      setWaModalInitialText(combined);
      setIsWhatsAppOpen(true);
      const cleanUrl = `${window.location.pathname}${window.location.hash}`;
      window.history.replaceState({}, '', cleanUrl);
    }
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const notify = useCallback((tone: ToastNotice['tone'], message: string) => {
    setToast({ id: generateId(), tone, message });
  }, []);

  const handleGoogleSignIn = async () => {
    setIsGoogleSigningIn(true);
    try {
      const result = await googleSignIn();
      setGoogleUser(result.user);
      setNeedsGoogleAuth(false);
      notify('success', 'Berhasil terhubung dengan Google Drive & Google Sheets.');
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Gagal masuk dengan Google. Pastikan pop-up tidak diblokir.';
      notify('error', msg);
    } finally {
      setIsGoogleSigningIn(false);
    }
  };

  const handleGoogleSignOut = async () => {
    await googleSignOut();
    setGoogleUser(null);
    setNeedsGoogleAuth(true);
    notify('info', 'Koneksi akun Google diputus.');
  };

  const autoLogTransactionsToSheets = useCallback((newItems: Transaction[]) => {
    if (
      !sheetsConfig?.autoLogTransactions ||
      !sheetsConfig.spreadsheetId ||
      newItems.length === 0
    ) {
      return;
    }

    const token = getGoogleAccessToken();
    if (!token) {
      setNeedsGoogleAuth(true);
      notify(
        'info',
        'Catat otomatis Google Sheets menunggu Sign in with Google di menu Data & Cadangan.',
      );
      return;
    }

    void appendTransactionsToSpreadsheet(
      token,
      sheetsConfig.spreadsheetId,
      newItems,
      members,
      ewallets,
    )
      .then(() => {
        setSheetsConfig((prev) =>
          prev ? { ...prev, lastSyncedAt: new Date().toISOString() } : prev,
        );
      })
      .catch((err) => {
        if (err instanceof GoogleWorkspaceError && err.status === 401) {
          invalidateGoogleAccessToken();
          setNeedsGoogleAuth(true);
          notify(
            'error',
            'Sesi Google berakhir; silakan masuk ulang untuk melanjutkan catat otomatis Sheets.',
          );
          return;
        }
        notify('error', 'Transaksi tersimpan lokal, namun gagal mencatat ke Google Sheets.');
      });
  }, [sheetsConfig, members, ewallets, notify]);

  const syncWhatsAppInbox = useCallback(
    async (silent = false) => {
      if (waSyncInFlightRef.current || !waConfig.syncToken) return;
      waSyncInFlightRef.current = true;
      setIsSyncingWa(true);
      try {
        const items = await fetchWhatsAppInbox(waConfig.syncToken);
        const nowIso = new Date().toISOString();

        if (items.length === 0) {
          setWaInboxItems([]);
          setWaConfig((prev) => ({ ...prev, lastSyncedAt: nowIso }));
          if (!silent) {
            notify('info', 'Sinkronisasi selesai. Tidak ada pesan WhatsApp baru.');
          }
          return;
        }

        if (waConfig.autoSaveValid) {
          const knownFingerprints = new Set(waConfig.processedFingerprints);
          const createdTxList: Transaction[] = [];
          const newFingerprints: string[] = [];
          const ackIds: string[] = [];
          const remainingQueue: WhatsAppInboxItem[] = [];

          for (const item of items) {
            const drafts = parseWhatsAppMessages(item.text, members, {
              phoneBindings: waConfig.phoneBindings,
              senderPhone: item.senderPhone,
              senderName: item.senderName,
              defaultDate: item.receivedAt.slice(0, 10),
            });

            if (drafts.length === 0) {
              remainingQueue.push(item);
              continue;
            }

            let savedAnyFromItem = false;
            for (const draft of drafts) {
              if (knownFingerprints.has(draft.fingerprint)) continue;
              knownFingerprints.add(draft.fingerprint);
              newFingerprints.push(draft.fingerprint);
              createdTxList.push({
                id: generateId(),
                type: draft.type,
                amount: draft.amount,
                date: draft.date,
                category: draft.category,
                paymentMethod: draft.paymentMethod,
                memberId: draft.memberId,
                scope: draft.scope,
                note: draft.note,
                source: 'whatsapp',
                createdAt: nowIso,
              });
              savedAnyFromItem = true;
            }
            if (savedAnyFromItem || drafts.every((d) => knownFingerprints.has(d.fingerprint))) {
              ackIds.push(item.id);
            }
          }

          if (ackIds.length > 0) {
            await acknowledgeWhatsAppInbox(waConfig.syncToken, ackIds).catch(() => 0);
          }

          setWaInboxItems(remainingQueue);
          setWaConfig((prev) => ({
            ...prev,
            lastSyncedAt: nowIso,
            processedFingerprints: [
              ...newFingerprints,
              ...prev.processedFingerprints,
            ].slice(0, 500),
          }));

          if (createdTxList.length > 0) {
            setTransactions((prev) => [...createdTxList, ...prev]);
            autoLogTransactionsToSheets(createdTxList);
            notify(
              'success',
              `${createdTxList.length} transaksi WhatsApp otomatis disinkronkan.`,
            );
          } else if (!silent) {
            notify('info', 'Sinkronisasi WhatsApp selesai.');
          }
        } else {
          setWaInboxItems(items);
          setWaConfig((prev) => ({ ...prev, lastSyncedAt: nowIso }));
          if (!silent) {
            notify(
              'success',
              `${items.length} pesan WhatsApp siap dikonfirmasi di menu Sinkron WhatsApp.`,
            );
          }
        }
      } catch {
        if (!silent) {
          notify('error', 'Gagal menyinkronkan dengan server webhook WhatsApp.');
        }
      } finally {
        waSyncInFlightRef.current = false;
        setIsSyncingWa(false);
      }
    },
    [
      waConfig.syncToken,
      waConfig.autoSaveValid,
      waConfig.processedFingerprints,
      waConfig.phoneBindings,
      members,
      autoLogTransactionsToSheets,
      notify,
    ],
  );

  useEffect(() => {
    if (isLocked || !waConfig.autoPolling) return;
    void syncWhatsAppInbox(true);
    const interval = window.setInterval(() => {
      void syncWhatsAppInbox(true);
    }, 15000);
    return () => window.clearInterval(interval);
  }, [isLocked, waConfig.autoPolling, syncWhatsAppInbox]);

  const currentMonthKey = getCurrentMonthKey();
  const notifications = useMemo<AppNotificationItem[]>(() => {
    const list: AppNotificationItem[] = [];

    bills.forEach((bill) => {
      if (isBillPaidForMonth(bill, currentMonthKey)) return;
      const effectiveDue = getBillEffectiveDueDate(bill, currentMonthKey);
      const daysLeft = daysDiffFromToday(effectiveDue);
      if (daysLeft < 0) {
        list.push({
          id: `bill-over-${bill.id}-${currentMonthKey}`,
          title: `Tagihan Terlambat: ${bill.title}`,
          description: `Melewati jatuh tempo ${Math.abs(daysLeft)} hari (${formatDateID(
            effectiveDue,
          )}) sebesar ${formatIDR(bill.amount)}.`,
          severity: 'danger',
          targetTab: 'bills',
          createdAt: effectiveDue,
        });
      } else if (daysLeft <= bill.reminderDaysBefore) {
        list.push({
          id: `bill-due-${bill.id}-${currentMonthKey}`,
          title:
            daysLeft === 0
              ? `Jatuh Tempo Hari Ini: ${bill.title}`
              : `Pengingat Tagihan (${daysLeft} hari lagi)`,
          description: `${bill.title} sebesar ${formatIDR(
            bill.amount,
          )} jatuh tempo pada ${formatDateID(effectiveDue)}.`,
          severity: daysLeft === 0 ? 'danger' : 'warning',
          targetTab: 'bills',
          createdAt: effectiveDue,
        });
      }
    });

    const monthExpenses = transactions.filter(
      (tx) => tx.type === 'expense' && getMonthKey(tx.date) === currentMonthKey,
    );
    const spentByCat = monthExpenses.reduce<Partial<Record<CategoryId, number>>>((acc, tx) => {
      acc[tx.category] = (acc[tx.category] ?? 0) + tx.amount;
      return acc;
    }, {});

    EXPENSE_CATEGORIES.forEach((cat) => {
      const limit = budgets[cat.id] ?? 0;
      if (limit <= 0) return;
      const spent = spentByCat[cat.id] ?? 0;
      const ratio = (spent / limit) * 100;
      if (ratio >= 100) {
        list.push({
          id: `budget-over-${cat.id}-${currentMonthKey}`,
          title: `Anggaran ${cat.label} Melewati Batas`,
          description: `Pemakaian mencapai ${formatIDR(spent)} dari batas ${formatIDR(
            limit,
          )} (${ratio.toFixed(0)}%).`,
          severity: 'danger',
          targetTab: 'budgets',
          createdAt: currentMonthKey,
        });
      } else if (ratio >= 80) {
        list.push({
          id: `budget-near-${cat.id}-${currentMonthKey}`,
          title: `Anggaran ${cat.label} Mendekati Batas`,
          description: `Sudah terpakai ${ratio.toFixed(0)}% (${formatIDR(
            spent,
          )} dari ${formatIDR(limit)}).`,
          severity: 'warning',
          targetTab: 'budgets',
          createdAt: currentMonthKey,
        });
      }
    });

    return list;
  }, [bills, transactions, budgets, currentMonthKey]);

  const unreadNotifCount = notifications.filter((n) => !readNotifications.includes(n.id)).length;
  const urgentBillCount = bills.filter((b) => {
    if (isBillPaidForMonth(b, selectedMonth)) return false;
    const due = getBillEffectiveDueDate(b, selectedMonth);
    return daysDiffFromToday(due) <= b.reminderDaysBefore;
  }).length;

  const availableMonths = useMemo(() => {
    const set = new Set<string>([getCurrentMonthKey(), selectedMonth]);
    transactions.forEach((tx) => {
      const m = getMonthKey(tx.date);
      if (/^\d{4}-\d{2}$/.test(m)) set.add(m);
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [transactions, selectedMonth]);

  const adjustEWalletBalance = (
    walletId: string | undefined,
    delta: number,
  ) => {
    if (!walletId) return;
    setEWallets((prev) =>
      prev.map((w) =>
        w.id === walletId
          ? {
              ...w,
              balance: Math.max(0, w.balance + delta),
              updatedAt: new Date().toISOString(),
            }
          : w,
      ),
    );
  };

  const handleOpenAddModal = () => {
    setEditingTx(null);
    setPrefillEWallet(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (tx: Transaction) => {
    setPrefillEWallet(null);
    setEditingTx(tx);
    setIsModalOpen(true);
  };

  const handleSaveTransaction = (
    payload: Omit<Transaction, 'id' | 'createdAt'>,
    existingId?: string,
  ) => {
    if (existingId) {
      const oldTx = transactions.find((t) => t.id === existingId);
      if (oldTx?.ewalletId) {
        const revertDelta = oldTx.type === 'income' ? -oldTx.amount : oldTx.amount;
        adjustEWalletBalance(oldTx.ewalletId, revertDelta);
      }
      if (payload.ewalletId) {
        const applyDelta = payload.type === 'income' ? payload.amount : -payload.amount;
        adjustEWalletBalance(payload.ewalletId, applyDelta);
      }

      setTransactions((prev) =>
        prev.map((item) => (item.id === existingId ? { ...item, ...payload } : item)),
      );
      notify('success', 'Perubahan transaksi berhasil disimpan.');
    } else {
      const created: Transaction = {
        ...payload,
        id: generateId(),
        createdAt: new Date().toISOString(),
      };
      if (payload.ewalletId) {
        const applyDelta = payload.type === 'income' ? payload.amount : -payload.amount;
        adjustEWalletBalance(payload.ewalletId, applyDelta);
      }
      setTransactions((prev) => [created, ...prev]);
      setSelectedMonth(getMonthKey(payload.date));
      notify('success', 'Transaksi baru berhasil dicatat.');
      autoLogTransactionsToSheets([created]);
    }
  };

  const handleSaveWhatsAppDrafts = (
    items: Omit<Transaction, 'id' | 'createdAt'>[],
    fingerprints: string[] = [],
  ) => {
    const createdItems: Transaction[] = items.map((item) => ({
      ...item,
      id: generateId(),
      createdAt: new Date().toISOString(),
    }));
    setTransactions((prev) => [...createdItems, ...prev]);
    if (createdItems[0]) {
      setSelectedMonth(getMonthKey(createdItems[0].date));
    }
    if (fingerprints.length > 0) {
      setWaConfig((prev) => ({
        ...prev,
        lastSyncedAt: new Date().toISOString(),
        processedFingerprints: Array.from(
          new Set([...fingerprints, ...prev.processedFingerprints]),
        ).slice(0, 500),
      }));
    }
    notify('success', `${createdItems.length} transaksi dari WhatsApp berhasil disimpan.`);
    autoLogTransactionsToSheets(createdItems);
  };

  const handleSaveWhatsAppInboxItem = async (
    inboxId: string,
    txPayload: Omit<Transaction, 'id' | 'createdAt'>,
    fingerprint: string,
  ) => {
    const created: Transaction = {
      ...txPayload,
      id: generateId(),
      createdAt: new Date().toISOString(),
    };
    setTransactions((prev) => [created, ...prev]);
    setSelectedMonth(getMonthKey(created.date));
    setWaInboxItems((prev) => prev.filter((item) => item.id !== inboxId));
    setWaConfig((prev) => ({
      ...prev,
      lastSyncedAt: new Date().toISOString(),
      processedFingerprints: Array.from(
        new Set([fingerprint, ...prev.processedFingerprints]),
      ).slice(0, 500),
    }));
    await acknowledgeWhatsAppInbox(waConfig.syncToken, [inboxId]).catch(() => 0);
    autoLogTransactionsToSheets([created]);
    notify('success', 'Transaksi dari Kotak Masuk WhatsApp berhasil dicatat.');
  };

  const handleDismissWhatsAppInboxItem = async (inboxId: string) => {
    setWaInboxItems((prev) => prev.filter((item) => item.id !== inboxId));
    await acknowledgeWhatsAppInbox(waConfig.syncToken, [inboxId]).catch(() => 0);
    notify('info', 'Pesan dihapus dari kotak masuk sinkronisasi.');
  };

  const handleDeleteTransaction = (id: string) => {
    const oldTx = transactions.find((t) => t.id === id);
    if (oldTx?.ewalletId) {
      const revertDelta = oldTx.type === 'income' ? -oldTx.amount : oldTx.amount;
      adjustEWalletBalance(oldTx.ewalletId, revertDelta);
    }
    setTransactions((prev) => prev.filter((item) => item.id !== id));
    notify('info', 'Transaksi telah dihapus.');
  };

  const handleUpdateBudget = (categoryId: CategoryId, limit: number) => {
    setBudgets((prev) => {
      const next = { ...prev };
      if (limit <= 0) {
        delete next[categoryId];
      } else {
        next[categoryId] = limit;
      }
      return next;
    });
    notify('success', limit > 0 ? 'Batas anggaran diperbarui.' : 'Batas anggaran dihapus.');
  };

  const handleSaveBill = (
    payload: Omit<BillReminder, 'id' | 'paidMonths'>,
    existingId?: string,
  ) => {
    if (existingId) {
      setBills((prev) =>
        prev.map((b) => (b.id === existingId ? { ...b, ...payload } : b)),
      );
      notify('success', 'Pengingat tagihan diperbarui.');
    } else {
      const created: BillReminder = {
        ...payload,
        id: generateId(),
        paidMonths: [],
      };
      setBills((prev) => [created, ...prev]);
      notify('success', 'Pengingat tagihan baru ditambahkan.');
    }
  };

  const handleDeleteBill = (billId: string) => {
    setBills((prev) => prev.filter((b) => b.id !== billId));
    notify('info', 'Pengingat tagihan dihapus.');
  };

  const handlePayBill = (
    bill: BillReminder,
    targetMonth: string,
    alsoRecordTransaction: boolean,
  ) => {
    const paidKey = bill.recurrence === 'sekali' ? 'paid' : targetMonth;
    setBills((prev) =>
      prev.map((b) =>
        b.id === bill.id && !b.paidMonths.includes(paidKey)
          ? { ...b, paidMonths: [...b.paidMonths, paidKey] }
          : b,
      ),
    );

    if (alsoRecordTransaction) {
      const tx: Transaction = {
        id: generateId(),
        type: 'expense',
        amount: bill.amount,
        date: getBillEffectiveDueDate(bill, targetMonth),
        category: bill.category,
        paymentMethod: 'Transfer Bank',
        memberId: bill.memberId,
        scope: bill.scope,
        note: `Pembayaran ${bill.title}`,
        source: 'tagihan',
        createdAt: new Date().toISOString(),
      };
      setTransactions((prev) => [tx, ...prev]);
      autoLogTransactionsToSheets([tx]);
    }
    notify('success', `${bill.title} ditandai lunas dan dicatat ke pengeluaran.`);
  };

  const handleUnpayBill = (billId: string, targetMonth: string) => {
    setBills((prev) =>
      prev.map((b) =>
        b.id === billId
          ? {
              ...b,
              paidMonths: b.paidMonths.filter((m) => m !== targetMonth && m !== 'paid'),
            }
          : b,
      ),
    );
    notify('info', 'Status lunas tagihan dibatalkan.');
  };

  // E-Wallet handlers
  const handleSaveEWallet = (
    payload: Omit<EWalletAccount, 'id' | 'updatedAt'>,
    existingId?: string,
  ) => {
    if (existingId) {
      setEWallets((prev) =>
        prev.map((w) =>
          w.id === existingId
            ? { ...w, ...payload, updatedAt: new Date().toISOString() }
            : w,
        ),
      );
      notify('success', 'Akun E-Wallet diperbarui.');
    } else {
      const created: EWalletAccount = {
        ...payload,
        id: generateId(),
        updatedAt: new Date().toISOString(),
      };
      setEWallets((prev) => [created, ...prev]);
      notify('success', `E-Wallet ${payload.label} ditambahkan.`);
    }
  };

  const handleDeleteEWallet = (id: string) => {
    setEWallets((prev) => prev.filter((w) => w.id !== id));
    notify('info', 'Akun E-Wallet dihapus.');
  };

  const handleTopUpEWallet = (
    wallet: EWalletAccount,
    amount: number,
    recordTransaction: boolean,
  ) => {
    adjustEWalletBalance(wallet.id, amount);
    if (recordTransaction) {
      const tx: Transaction = {
        id: generateId(),
        type: 'income',
        amount,
        date: getTodayDateString(),
        category: 'lainnya_masuk',
        paymentMethod: 'E-Wallet',
        ewalletId: wallet.id,
        memberId: wallet.ownerId,
        scope: wallet.scope,
        note: `Top up ${wallet.label}`,
        source: 'ewallet',
        createdAt: new Date().toISOString(),
      };
      setTransactions((prev) => [tx, ...prev]);
      autoLogTransactionsToSheets([tx]);
    }
    notify('success', `Saldo ${wallet.label} ditambah ${formatIDR(amount)}.`);
  };

  const handleSpendFromEWallet = (wallet: EWalletAccount) => {
    setEditingTx(null);
    setPrefillEWallet(wallet);
    setIsModalOpen(true);
  };

  // Account & Auth handlers
  const handleUpdateAccount = (accountId: AccountId, patch: Partial<UserAccount>) => {
    setAccounts((prev) =>
      prev.map((acc) => (acc.id === accountId ? { ...acc, ...patch } : acc)),
    );
  };

  const handleSwitchAccount = (accountId: AccountId) => {
    const target = accounts.find((a) => a.id === accountId);
    if (!target) return;
    if (target.pinHash && target.pinSalt) {
      setLoginTargetId(accountId);
      setIsLocked(true);
    } else {
      setActiveAccountId(accountId);
      notify('success', `Berhasil beralih ke ${target.displayName}.`);
    }
  };

  const handleLoginSuccess = (accountId: AccountId) => {
    const acc = accounts.find((a) => a.id === accountId);
    setActiveAccountId(accountId);
    setIsLocked(false);
    if (acc) {
      notify('success', `Selamat datang, ${acc.displayName}.`);
    }
  };

  const handleUpdateMember = (memberId: MemberId, updates: Partial<FamilyMember>) => {
    setMembers((prev) =>
      prev.map((m) => (m.id === memberId ? { ...m, ...updates } : m)),
    );
    notify('success', 'Profil anggota keluarga diperbarui.');
  };

  const handleImportData = (
    importedTransactions: Transaction[],
    importedBudgets: BudgetMap | undefined,
    importedMembers: FamilyMember[] | undefined,
    importedBills: BillReminder[] | undefined,
    importedEWallets: EWalletAccount[] | undefined,
    mode: 'merge' | 'replace',
  ) => {
    if (mode === 'replace') {
      setTransactions(importedTransactions);
      if (importedBudgets) setBudgets(importedBudgets);
      if (importedMembers) setMembers(importedMembers);
      if (importedBills) setBills(importedBills);
      if (importedEWallets) setEWallets(importedEWallets);
    } else {
      setTransactions((prev) => {
        const existingIds = new Set(prev.map((t) => t.id));
        const additions = importedTransactions.map((t) =>
          existingIds.has(t.id) ? { ...t, id: generateId() } : t,
        );
        return [...additions, ...prev];
      });
      if (importedBudgets) {
        setBudgets((prev) => ({ ...prev, ...importedBudgets }));
      }
      if (importedMembers) {
        setMembers(importedMembers);
      }
      if (importedBills) {
        setBills((prev) => {
          const existingIds = new Set(prev.map((b) => b.id));
          const addBills = importedBills.filter((b) => !existingIds.has(b.id));
          return [...addBills, ...prev];
        });
      }
      if (importedEWallets) {
        setEWallets((prev) => {
          const existingIds = new Set(prev.map((w) => w.id));
          const addWallets = importedEWallets.filter((w) => !existingIds.has(w.id));
          return [...addWallets, ...prev];
        });
      }
    }
  };

  const handleResetSampleData = () => {
    setTransactions(createSeedTransactions());
    setBudgets(DEFAULT_BUDGETS);
    setMembers(DEFAULT_FAMILY_MEMBERS);
    setBills(createSeedBills());
    setEWallets(createSeedEWallets());
    setReadNotifications([]);
    setSelectedMonth(getCurrentMonthKey());
    notify('success', 'Data contoh keluarga berhasil dimuat ulang.');
  };

  const handleClearAllData = () => {
    setTransactions([]);
    setBudgets({});
    setBills([]);
    setEWallets([]);
    setReadNotifications([]);
    notify('info', 'Semua transaksi, e-wallet, tagihan, dan anggaran telah dikosongkan.');
  };

  const handleOpenHistoryWithCategory = (categoryId: CategoryId) => {
    setHistoryInitialCategory(categoryId);
    setHistoryInitialMember(workspaceMember);
    setHistoryInitialScope(workspaceScope);
    setHistoryFilterNonce((n) => n + 1);
    setActiveTab('history');
  };

  const handleFilterMemberHistory = (
    memberId: MemberId | 'all',
    scope: WalletScope | 'all',
  ) => {
    setHistoryInitialCategory('all');
    setHistoryInitialMember(memberId);
    setHistoryInitialScope(scope);
    setHistoryFilterNonce((n) => n + 1);
    setActiveTab('history');
  };

  const handleSelectNav = (tab: ActiveTab, section?: SettingsSection) => {
    if (tab === 'history') {
      setHistoryInitialCategory(workspaceCategory);
      setHistoryInitialMember(workspaceMember);
      setHistoryInitialScope(workspaceScope);
      setHistoryFilterNonce((n) => n + 1);
    }
    if (tab === 'settings' && section) {
      setSettingsSection(section);
    }
    setActiveTab(tab);
    setIsMobileMoreOpen(false);
  };

  const handleRequestBrowserNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const result = await window.Notification.requestPermission();
      setBrowserPermission(result);
      if (result === 'granted') {
        notify('success', 'Notifikasi browser diaktifkan.');
        if (notifications[0]) {
          new window.Notification(notifications[0].title, {
            body: notifications[0].description,
          });
        }
      }
    } catch {
      // Ignore
    }
  };

  const handleSelectNotification = (item: AppNotificationItem) => {
    if (!readNotifications.includes(item.id)) {
      setReadNotifications((prev) => [...prev, item.id]);
    }
    setIsNotifOpen(false);
    handleSelectNav(item.targetTab);
  };

  const handleMarkAllRead = () => {
    setReadNotifications(notifications.map((n) => n.id));
  };

  const renderNavGlyph = (id: ActiveTab, cls: string) => {
    switch (id) {
      case 'dashboard':
        return <LayoutDashboard className={cls} />;
      case 'history':
        return <ListOrdered className={cls} />;
      case 'ewallets':
        return <Smartphone className={cls} />;
      case 'bills':
        return <BellRing className={cls} />;
      case 'analytics':
        return <BarChart3 className={cls} />;
      case 'budgets':
        return <PiggyBank className={cls} />;
      case 'family':
        return <Users className={cls} />;
      case 'settings':
        return <Settings className={cls} />;
    }
  };

  const renderNavIcon = (id: ActiveTab, active: boolean, variant: 'badge' | 'bottom' = 'badge') => {
    const style = NAV_FEATURE_STYLES[id];
    if (variant === 'bottom') {
      return renderNavGlyph(
        id,
        `w-5 h-5 transition-transform ${style.bottomIcon} ${active ? 'scale-110' : 'opacity-80'}`,
      );
    }
    return (
      <span
        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
          active ? style.activeIconBox : style.iconBox
        }`}
      >
        {renderNavGlyph(id, 'w-4 h-4')}
      </span>
    );
  };

  if (isLocked) {
    return (
      <LoginScreen
        accounts={accounts}
        initialAccountId={loginTargetId}
        onLoginSuccess={handleLoginSuccess}
        onUpdateAccount={handleUpdateAccount}
      />
    );
  }

  const viewInfo = VIEW_TITLES[activeTab];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 z-30">
        <div className="h-16 px-6 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => handleSelectNav('dashboard')}
            className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap"
          >
            Kas<span className="text-teal-700 dark:text-teal-400">Keluarga</span>
          </button>
        </div>

        {/* Active Account Quick Switch Banner */}
        <div className="px-4 pt-3 pb-2 border-b border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={() => handleSelectNav('settings', 'account')}
            className="w-full flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-left"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold text-white shrink-0"
                style={{ backgroundColor: activeAccount.color }}
              >
                {activeAccount.displayName.slice(0, 2).toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                  {activeAccount.displayName}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  Ganti akun / PIN
                </p>
              </div>
            </div>
            <LogOut className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          </button>
        </div>

        <nav aria-label="Menu Utama" className="flex-1 px-3 py-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            const style = NAV_FEATURE_STYLES[item.id];
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNav(item.id)}
                className={`w-full min-h-[42px] flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? style.activeRow
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  {renderNavIcon(item.id, active, 'badge')}
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'bills' && urgentBillCount > 0 && (
                  <span className="text-[11px] font-bold font-mono tabular-nums text-rose-700 dark:text-rose-400">
                    {urgentBillCount}
                  </span>
                )}
                {item.id === 'settings' && waInboxItems.length > 0 && (
                  <span className="text-[11px] font-bold font-mono tabular-nums text-green-700 dark:text-green-400">
                    {waInboxItems.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <button
            type="button"
            onClick={handleOpenAddModal}
            className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Catat Transaksi
          </button>
          <button
            type="button"
            onClick={() => setIsWhatsAppOpen(true)}
            className="w-full min-h-[38px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 rounded-xl transition-colors whitespace-nowrap"
          >
            <MessageSquarePlus className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            Input dari WhatsApp
          </button>
          {isInstallable && !isInstalled && (
            <button
              type="button"
              onClick={install}
              className="w-full min-h-[38px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-cyan-800 dark:text-cyan-200 bg-cyan-50 dark:bg-cyan-950/60 border border-cyan-200 dark:border-cyan-800 hover:bg-cyan-100 dark:hover:bg-cyan-900/60 rounded-xl transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
              Install Aplikasi
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Mobile Header (non-sticky so fixed bottom bar keeps sticky ratio <= 10%) */}
        <header className="lg:hidden bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => handleSelectNav('dashboard')}
              className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0"
            >
              Kas<span className="text-teal-700 dark:text-teal-400">Keluarga</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectNav('settings', 'account')}
              className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate hover:underline"
            >
              · {activeAccount.memberId === 'suami' ? 'Suami' : 'Istri'}
            </button>
          </div>

          <div className="flex items-center gap-1">
            {isInstallable && !isInstalled && (
              <button
                type="button"
                onClick={install}
                aria-label="Install Aplikasi Android"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-cyan-700 dark:text-cyan-400 bg-cyan-50/70 dark:bg-cyan-950/40 hover:bg-cyan-100 dark:hover:bg-cyan-900/50"
              >
                <Download className="w-5 h-5" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsWhatsAppOpen(true)}
              aria-label="Input dari WhatsApp"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-emerald-700 dark:text-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50"
            >
              <MessageSquarePlus className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
              className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl transition-colors ${
                theme === 'dark'
                  ? 'text-amber-400 bg-amber-950/40 hover:bg-amber-900/50'
                  : 'text-indigo-600 bg-indigo-50/70 hover:bg-indigo-100'
              }`}
            >
              {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>

            <button
              type="button"
              onClick={() => setIsNotifOpen(true)}
              aria-label="Buka notifikasi"
              className="relative min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-amber-600 dark:text-amber-400 bg-amber-50/70 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/50"
            >
              <Bell className="w-5 h-5" />
              {unreadNotifCount > 0 && (
                <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadNotifCount}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* Desktop Top Bar */}
        <header className="hidden lg:flex h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-8 items-center justify-between gap-8 sticky top-0 z-20">
          <div className="min-w-0 flex items-center gap-3">
            {renderNavIcon(activeTab, true, 'badge')}
            <h1 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
              {viewInfo.title}
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {activeTab !== 'ewallets' &&
              !(activeTab === 'settings' && settingsSection !== 'whatsapp') && (
              <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 rounded-xl p-1">
                <button
                  type="button"
                  onClick={() => setSelectedMonth((m) => shiftMonthKey(m, -1))}
                  aria-label="Bulan sebelumnya"
                  className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-900 hover:text-teal-700 dark:hover:text-teal-400 transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-2.5 text-xs font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap min-w-[116px] text-center">
                  {formatMonthLabelID(selectedMonth)}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedMonth((m) => shiftMonthKey(m, 1))}
                  aria-label="Bulan berikutnya"
                  className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-900 hover:text-teal-700 dark:hover:text-teal-400 transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
              className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border transition-colors ${
                theme === 'dark'
                  ? 'border-amber-800/70 bg-amber-950/40 text-amber-400 hover:bg-amber-900/50'
                  : 'border-indigo-200 bg-indigo-50/70 text-indigo-600 hover:bg-indigo-100'
              }`}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setIsNotifOpen(true)}
              aria-label="Buka pusat notifikasi"
              className="relative min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-900/50 transition-colors"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadNotifCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={handleOpenAddModal}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Catat Transaksi
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-24 lg:py-7 space-y-5">
          {/* Mobile Section Heading + Month Switcher */}
          <div className="lg:hidden flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                {viewInfo.title}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {viewInfo.subtitle}
              </p>
            </div>

            {activeTab !== 'ewallets' &&
              !(activeTab === 'settings' && settingsSection !== 'whatsapp') && (
              <div className="flex items-center gap-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-1">
                <button
                  type="button"
                  onClick={() => setSelectedMonth((m) => shiftMonthKey(m, -1))}
                  aria-label="Bulan sebelumnya"
                  className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-2 text-xs font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                  {formatMonthLabelID(selectedMonth)}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedMonth((m) => shiftMonthKey(m, 1))}
                  aria-label="Bulan berikutnya"
                  className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Family Member, Shared Wallet & Category Filter Workspace Bar on Dashboard */}
          {activeTab === 'dashboard' && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 sm:px-4 sm:py-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl overflow-x-auto">
                  <button
                    type="button"
                    onClick={() => setWorkspaceMember('all')}
                    className={`min-h-[34px] px-3 py-1 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
                      workspaceMember === 'all'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Semua Anggota
                  </button>
                  {members.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setWorkspaceMember(m.id)}
                      className={`min-h-[34px] px-3 py-1 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
                        workspaceMember === m.id
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {m.roleLabel}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
                    {(
                      [
                        { value: 'all', label: 'Semua Dompet' },
                        { value: 'bersama', label: 'Kas Bersama' },
                        { value: 'pribadi', label: 'Pribadi' },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.value}
                        type="button"
                        onClick={() => setWorkspaceScope(item.value)}
                        className={`min-h-[34px] px-3 py-1 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
                          workspaceScope === item.value
                            ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-400 shadow-sm'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>

                  <select
                    value={workspaceCategory}
                    onChange={(e) => setWorkspaceCategory(e.target.value as CategoryId | 'all')}
                    aria-label="Filter kategori di dashboard"
                    className="min-h-[38px] px-3 py-1.5 text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 rounded-xl border border-transparent focus:border-teal-600 focus:outline-none"
                  >
                    <option value="all">Semua Kategori</option>
                    {CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'dashboard' && (
            <DashboardView
              selectedMonth={selectedMonth}
              transactions={transactions}
              budgets={budgets}
              bills={bills}
              members={members}
              ewallets={ewallets}
              activeMemberFilter={workspaceMember}
              activeScopeFilter={workspaceScope}
              activeCategoryFilter={workspaceCategory}
              onAddClick={handleOpenAddModal}
              onOpenWhatsApp={() => setIsWhatsAppOpen(true)}
              onEditTransaction={handleOpenEditModal}
              onOpenHistoryWithCategory={handleOpenHistoryWithCategory}
              onNavigateTab={handleSelectNav}
            />
          )}

          {activeTab === 'history' && (
            <TransactionsView
              key={`${historyFilterNonce}-${selectedMonth}`}
              transactions={transactions}
              members={members}
              availableMonths={availableMonths}
              initialCategoryFilter={historyInitialCategory}
              initialMemberFilter={historyInitialMember}
              initialScopeFilter={historyInitialScope}
              selectedMonth={selectedMonth}
              onAddClick={handleOpenAddModal}
              onOpenWhatsApp={() => setIsWhatsAppOpen(true)}
              onEditTransaction={handleOpenEditModal}
              onDeleteTransaction={handleDeleteTransaction}
            />
          )}

          {activeTab === 'ewallets' && (
            <EWalletsView
              ewallets={ewallets}
              members={members}
              onSaveEWallet={handleSaveEWallet}
              onDeleteEWallet={handleDeleteEWallet}
              onTopUpEWallet={handleTopUpEWallet}
              onSpendFromEWallet={handleSpendFromEWallet}
            />
          )}

          {activeTab === 'bills' && (
            <BillsView
              selectedMonth={selectedMonth}
              bills={bills}
              members={members}
              onSaveBill={handleSaveBill}
              onDeleteBill={handleDeleteBill}
              onPayBill={handlePayBill}
              onUnpayBill={handleUnpayBill}
            />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsView
              selectedMonth={selectedMonth}
              transactions={transactions}
              members={members}
              onOpenHistoryWithCategory={handleOpenHistoryWithCategory}
            />
          )}

          {activeTab === 'budgets' && (
            <BudgetsView
              selectedMonth={selectedMonth}
              transactions={transactions}
              budgets={budgets}
              onUpdateBudget={handleUpdateBudget}
              onApplyDefaultBudgets={(defaults) => {
                setBudgets(defaults);
                notify('success', 'Contoh batas anggaran keluarga diterapkan.');
              }}
            />
          )}

          {activeTab === 'family' && (
            <FamilyView
              selectedMonth={selectedMonth}
              members={members}
              transactions={transactions}
              onUpdateMember={handleUpdateMember}
              onFilterMemberHistory={handleFilterMemberHistory}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              activeSection={settingsSection}
              onSelectSection={setSettingsSection}
              accounts={accounts}
              activeAccountId={activeAccountId}
              onSwitchAccount={handleSwitchAccount}
              onLockToLoginScreen={() => {
                setLoginTargetId(activeAccountId);
                setIsLocked(true);
              }}
              onUpdateAccount={handleUpdateAccount}
              transactions={transactions}
              budgets={budgets}
              members={members}
              bills={bills}
              ewallets={ewallets}
              googleUser={googleUser}
              needsGoogleAuth={needsGoogleAuth}
              isGoogleSigningIn={isGoogleSigningIn}
              sheetsConfig={sheetsConfig}
              onGoogleSignIn={handleGoogleSignIn}
              onGoogleSignOut={handleGoogleSignOut}
              onRequireGoogleReauth={() => {
                setGoogleUser(null);
                setNeedsGoogleAuth(true);
              }}
              onUpdateSheetsConfig={setSheetsConfig}
              onImportData={handleImportData}
              onResetSampleData={handleResetSampleData}
              onClearAllData={handleClearAllData}
              selectedMonth={selectedMonth}
              waConfig={waConfig}
              waInboxItems={waInboxItems}
              isSyncingWa={isSyncingWa}
              onUpdateWaConfig={setWaConfig}
              onSyncWaNow={() => syncWhatsAppInbox(false)}
              onSaveWaInboxItem={handleSaveWhatsAppInboxItem}
              onDismissWaInboxItem={handleDismissWhatsAppInboxItem}
              onOpenBulkWaModal={() => {
                setWaModalInitialText('');
                setIsWhatsAppOpen(true);
              }}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation Bar (64px height) */}
      <nav
        aria-label="Navigasi Bawah"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 items-center px-1"
      >
        <button
          type="button"
          onClick={() => handleSelectNav('dashboard')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            activeTab === 'dashboard'
              ? NAV_FEATURE_STYLES.dashboard.bottomActiveText
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          {renderNavIcon('dashboard', activeTab === 'dashboard', 'bottom')}
          <span>Ringkasan</span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectNav('ewallets')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            activeTab === 'ewallets'
              ? NAV_FEATURE_STYLES.ewallets.bottomActiveText
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          {renderNavIcon('ewallets', activeTab === 'ewallets', 'bottom')}
          <span>E-Wallet</span>
        </button>

        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={handleOpenAddModal}
            aria-label="Catat Transaksi Cepat"
            className="w-12 h-12 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white flex items-center justify-center shadow-sm active:scale-95 transition-transform"
          >
            <Plus className="w-6 h-6" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => handleSelectNav('history')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            activeTab === 'history'
              ? NAV_FEATURE_STYLES.history.bottomActiveText
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          {renderNavIcon('history', activeTab === 'history', 'bottom')}
          <span>Riwayat</span>
        </button>

        <button
          type="button"
          onClick={() => setIsMobileMoreOpen(true)}
          className={`relative h-full flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            ['bills', 'analytics', 'budgets', 'family', 'settings'].includes(activeTab)
              ? 'text-violet-700 dark:text-violet-300 font-semibold'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <LayoutGrid
            className={`w-5 h-5 transition-transform ${
              ['bills', 'analytics', 'budgets', 'family', 'settings'].includes(activeTab)
                ? 'text-violet-600 dark:text-violet-400 scale-110'
                : 'text-violet-600/80 dark:text-violet-400/80'
            }`}
          />
          <span>Menu</span>
          {urgentBillCount + waInboxItems.length > 0 && (
            <span className="absolute top-1.5 right-3 min-w-[15px] h-[15px] px-1 rounded-full bg-rose-600 text-white text-[9px] font-bold flex items-center justify-center">
              {urgentBillCount + waInboxItems.length}
            </span>
          )}
        </button>
      </nav>

      {/* Mobile More Menu Bottom Sheet */}
      {isMobileMoreOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex items-end bg-slate-900/55 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsMobileMoreOpen(false);
          }}
        >
          <div className="w-full bg-white dark:bg-slate-900 rounded-t-3xl border-t border-slate-200 dark:border-slate-800 p-5 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto" />
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Menu Lainnya
              </h2>
              <button
                type="button"
                onClick={() => setIsMobileMoreOpen(false)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {(
                [
                  { id: 'bills', label: 'Pengingat Tagihan' },
                  { id: 'analytics', label: 'Grafik Analitik' },
                  { id: 'budgets', label: 'Anggaran Bulanan' },
                  { id: 'family', label: 'Profil Keluarga' },
                ] as const
              ).map((item) => {
                const active = activeTab === item.id;
                const style = NAV_FEATURE_STYLES[item.id];
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectNav(item.id)}
                    className={`min-h-[54px] flex items-center gap-2.5 px-3 py-3 rounded-2xl border text-left text-xs font-semibold transition-colors ${
                      active ? style.activeTileCard : `${style.tileCard} text-slate-800 dark:text-slate-200`
                    }`}
                  >
                    {renderNavIcon(item.id, active, 'badge')}
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => handleSelectNav('settings')}
                className={`col-span-2 min-h-[58px] flex items-center justify-between gap-2.5 px-3.5 py-3 rounded-2xl border text-left transition-colors ${
                  activeTab === 'settings'
                    ? NAV_FEATURE_STYLES.settings.activeTileCard
                    : `${NAV_FEATURE_STYLES.settings.tileCard} text-slate-800 dark:text-slate-200`
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {renderNavIcon('settings', activeTab === 'settings', 'badge')}
                  <div className="min-w-0">
                    <p className="text-xs font-bold truncate">Pengaturan</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      Akun Login, Data & Cadangan, Sinkron WhatsApp
                    </p>
                  </div>
                </div>
                {waInboxItems.length > 0 && (
                  <span className="min-w-[20px] h-[20px] px-1.5 rounded-full bg-green-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                    {waInboxItems.length}
                  </span>
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setIsMobileMoreOpen(false);
                setIsWhatsAppOpen(true);
              }}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-2xl"
            >
              <MessageSquarePlus className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Input Transaksi dari WhatsApp
            </button>
          </div>
        </div>
      )}

      {/* Quick Transaction Add/Edit Modal */}
      <TransactionModal
        isOpen={isModalOpen}
        editingTransaction={editingTx}
        members={members}
        ewallets={ewallets}
        defaultMemberId={
          workspaceMember === 'all' ? activeAccount.memberId : workspaceMember
        }
        defaultScope={workspaceScope === 'all' ? 'bersama' : workspaceScope}
        prefillEWallet={prefillEWallet}
        onClose={() => {
          setIsModalOpen(false);
          setEditingTx(null);
          setPrefillEWallet(null);
        }}
        onSave={handleSaveTransaction}
        onSwitchToWhatsApp={() => setIsWhatsAppOpen(true)}
      />

      {/* WhatsApp Smart Input Modal */}
      <WhatsAppModal
        isOpen={isWhatsAppOpen}
        members={members}
        phoneBindings={waConfig.phoneBindings}
        processedFingerprints={waConfig.processedFingerprints}
        initialText={waModalInitialText}
        onClose={() => {
          setIsWhatsAppOpen(false);
          setWaModalInitialText('');
        }}
        onSaveDrafts={handleSaveWhatsAppDrafts}
      />

      {/* Notification Center Drawer */}
      <NotificationCenter
        isOpen={isNotifOpen}
        notifications={notifications}
        readIds={readNotifications}
        browserPermission={browserPermission}
        onClose={() => setIsNotifOpen(false)}
        onMarkAllRead={handleMarkAllRead}
        onSelectNotification={handleSelectNotification}
        onRequestBrowserNotifications={handleRequestBrowserNotifications}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed top-4 right-4 left-4 sm:left-auto sm:w-80 z-50 flex items-center justify-between gap-3 px-4 py-3 rounded-xl border shadow-lg text-xs font-medium ${
            toast.tone === 'error'
              ? 'bg-rose-50 dark:bg-rose-950 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
              : toast.tone === 'info'
                ? 'bg-slate-900 dark:bg-slate-800 border-slate-800 dark:border-slate-700 text-white'
                : 'bg-emerald-50 dark:bg-emerald-950 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span className="truncate">{toast.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Tutup notifikasi"
            className="shrink-0 opacity-70 hover:opacity-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
