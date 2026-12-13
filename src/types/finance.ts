export type TransactionType = 'income' | 'expense';

export type PaymentMethod =
  | 'Tunai'
  | 'Transfer Bank'
  | 'QRIS'
  | 'E-Wallet'
  | 'Kartu Debit/Kredit';

export type CategoryId =
  | 'makan'
  | 'transportasi'
  | 'tagihan'
  | 'belanja'
  | 'kesehatan'
  | 'pendidikan'
  | 'hiburan'
  | 'tabungan'
  | 'lainnya_keluar'
  | 'gaji'
  | 'bonus'
  | 'usaha'
  | 'investasi'
  | 'lainnya_masuk';

export type MemberId = 'suami' | 'istri' | 'anak';
export type WalletScope = 'bersama' | 'pribadi';
export type ThemeMode = 'light' | 'dark';

export type AccountId = 'akun_1' | 'akun_2';

export interface UserAccount {
  id: AccountId;
  memberId: 'suami' | 'istri';
  username: string;
  displayName: string;
  roleTitle: string;
  color: string;
  pinHash: string | null;
  pinSalt: string | null;
}

export type EWalletProvider = 'GoPay' | 'OVO' | 'DANA' | 'ShopeePay' | 'LinkAja' | 'Lainnya';

export interface EWalletAccount {
  id: string;
  provider: EWalletProvider;
  label: string;
  accountNumber: string;
  balance: number;
  ownerId: MemberId;
  scope: WalletScope;
  color: string;
  updatedAt: string;
}

export interface FamilyMember {
  id: MemberId;
  roleLabel: 'Suami' | 'Istri' | 'Anak';
  name: string;
  color: string;
  monthlyTargetContribution: number;
}

export interface CategoryMeta {
  id: CategoryId;
  label: string;
  type: TransactionType;
  color: string;
  description: string;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  date: string; // YYYY-MM-DD
  category: CategoryId;
  paymentMethod: PaymentMethod;
  note: string;
  memberId: MemberId;
  scope: WalletScope;
  ewalletId?: string;
  source?: 'manual' | 'whatsapp' | 'tagihan' | 'ewallet';
  createdAt: string;
}

export interface BillReminder {
  id: string;
  title: string;
  amount: number;
  dueDate: string; // YYYY-MM-DD
  recurrence: 'bulanan' | 'sekali';
  category: CategoryId;
  memberId: MemberId;
  scope: WalletScope;
  paidMonths: string[];
  reminderDaysBefore: number;
  notes: string;
}

export type BudgetMap = Partial<Record<CategoryId, number>>;

export interface FinanceBackupPayload {
  version: number;
  exportedAt: string;
  transactions: Transaction[];
  budgets: BudgetMap;
  members?: FamilyMember[];
  bills?: BillReminder[];
  ewallets?: EWalletAccount[];
}

export type SettingsSection = 'account' | 'backup' | 'whatsapp';

export type ActiveTab =
  | 'dashboard'
  | 'history'
  | 'ewallets'
  | 'bills'
  | 'analytics'
  | 'budgets'
  | 'family'
  | 'settings';

export interface AppNotificationItem {
  id: string;
  title: string;
  description: string;
  severity: 'danger' | 'warning' | 'info';
  targetTab: ActiveTab;
  createdAt: string;
}

export interface ToastNotice {
  id: string;
  tone: 'success' | 'error' | 'info';
  message: string;
}

export interface DriveBackupFile {
  id: string;
  name: string;
  modifiedTime: string;
  sizeBytes?: number;
  webViewLink?: string;
}

export interface SpreadsheetOption {
  id: string;
  name: string;
  modifiedTime?: string;
  webViewLink?: string;
}

export interface GoogleSheetsConfig {
  spreadsheetId: string;
  spreadsheetTitle: string;
  spreadsheetUrl: string;
  autoLogTransactions: boolean;
  lastSyncedAt?: string;
}

export type WhatsAppProviderPreset =
  | 'android_macro'
  | 'fonnte'
  | 'wablas'
  | 'autoresponder'
  | 'meta_cloud';

export type WhatsAppWebhookReplyMode = 'text' | 'silent' | 'autoresponder' | 'json';

export interface WhatsAppPhoneBindings {
  suami: string;
  istri: string;
  anak: string;
  reportTargetPhone: string;
}

export interface WhatsAppSyncConfig {
  syncToken: string;
  autoPolling: boolean;
  autoSaveValid: boolean;
  providerPreset: WhatsAppProviderPreset;
  replyMode?: WhatsAppWebhookReplyMode;
  phoneBindings: WhatsAppPhoneBindings;
  lastSyncedAt?: string;
  processedFingerprints: string[];
}

export interface WhatsAppInboxItem {
  id: string;
  senderPhone: string;
  senderName: string;
  text: string;
  receivedAt: string;
  provider: string;
}
