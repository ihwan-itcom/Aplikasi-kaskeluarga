import type { User } from 'firebase/auth';
import { Database, MessageCircle, ShieldCheck } from 'lucide-react';
import type {
  AccountId,
  BillReminder,
  BudgetMap,
  EWalletAccount,
  FamilyMember,
  GoogleSheetsConfig,
  SettingsSection,
  Transaction,
  UserAccount,
  WhatsAppInboxItem,
  WhatsAppSyncConfig,
} from '../types/finance';
import { AccountLoginView } from './AccountLoginView';
import { BackupView } from './BackupView';
import { WhatsAppSyncView } from './WhatsAppSyncView';

interface SettingsViewProps {
  activeSection: SettingsSection;
  onSelectSection: (section: SettingsSection) => void;
  // Account & Android
  accounts: UserAccount[];
  activeAccountId: AccountId;
  onSwitchAccount: (accountId: AccountId) => void;
  onLockToLoginScreen: () => void;
  onUpdateAccount: (accountId: AccountId, patch: Partial<UserAccount>) => void;
  // Backup & Cloud
  transactions: Transaction[];
  budgets: BudgetMap;
  members: FamilyMember[];
  bills: BillReminder[];
  ewallets: EWalletAccount[];
  googleUser: User | null;
  needsGoogleAuth: boolean;
  isGoogleSigningIn: boolean;
  sheetsConfig: GoogleSheetsConfig | null;
  onGoogleSignIn: () => Promise<void>;
  onGoogleSignOut: () => Promise<void>;
  onRequireGoogleReauth: () => void;
  onUpdateSheetsConfig: (config: GoogleSheetsConfig | null) => void;
  onImportData: (
    importedTransactions: Transaction[],
    importedBudgets: BudgetMap | undefined,
    importedMembers: FamilyMember[] | undefined,
    importedBills: BillReminder[] | undefined,
    importedEWallets: EWalletAccount[] | undefined,
    mode: 'merge' | 'replace',
  ) => void;
  onResetSampleData: () => void;
  onClearAllData: () => void;
  // WhatsApp Sync
  selectedMonth: string;
  waConfig: WhatsAppSyncConfig;
  waInboxItems: WhatsAppInboxItem[];
  isSyncingWa: boolean;
  onUpdateWaConfig: (
    updater:
      | WhatsAppSyncConfig
      | ((prev: WhatsAppSyncConfig) => WhatsAppSyncConfig),
  ) => void;
  onSyncWaNow: () => Promise<void>;
  onSaveWaInboxItem: (
    inboxId: string,
    tx: Omit<Transaction, 'id' | 'createdAt'>,
    fingerprint: string,
  ) => Promise<void>;
  onDismissWaInboxItem: (inboxId: string) => Promise<void>;
  onOpenBulkWaModal: () => void;
  // Shared
  onNotify: (tone: 'success' | 'error' | 'info', message: string) => void;
}

export function SettingsView({
  activeSection,
  onSelectSection,
  accounts,
  activeAccountId,
  onSwitchAccount,
  onLockToLoginScreen,
  onUpdateAccount,
  transactions,
  budgets,
  members,
  bills,
  ewallets,
  googleUser,
  needsGoogleAuth,
  isGoogleSigningIn,
  sheetsConfig,
  onGoogleSignIn,
  onGoogleSignOut,
  onRequireGoogleReauth,
  onUpdateSheetsConfig,
  onImportData,
  onResetSampleData,
  onClearAllData,
  selectedMonth,
  waConfig,
  waInboxItems,
  isSyncingWa,
  onUpdateWaConfig,
  onSyncWaNow,
  onSaveWaInboxItem,
  onDismissWaInboxItem,
  onOpenBulkWaModal,
  onNotify,
}: SettingsViewProps) {
  const activeAccount =
    accounts.find((a) => a.id === activeAccountId) ?? accounts[0];

  const sections: {
    id: SettingsSection;
    label: string;
    subtitle: string;
    icon: typeof ShieldCheck;
    iconBox: string;
    activeIconBox: string;
    activeCard: string;
    badge?: string;
  }[] = [
    {
      id: 'account',
      label: 'Akun Login & Android',
      subtitle: `${activeAccount?.displayName ?? 'Akun Aktif'} · PIN & APK`,
      icon: ShieldCheck,
      iconBox: 'bg-cyan-50 dark:bg-cyan-950/70 text-cyan-600 dark:text-cyan-400',
      activeIconBox: 'bg-cyan-600 text-white',
      activeCard:
        'border-cyan-600 bg-cyan-50/70 dark:bg-cyan-950/50 text-cyan-950 dark:text-cyan-100',
    },
    {
      id: 'backup',
      label: 'Data & Cadangan',
      subtitle: googleUser
        ? 'Terhubung Drive & Sheets'
        : 'Drive, Sheets, CSV & JSON',
      icon: Database,
      iconBox:
        'bg-orange-50 dark:bg-orange-950/70 text-orange-600 dark:text-orange-400',
      activeIconBox: 'bg-orange-600 text-white',
      activeCard:
        'border-orange-600 bg-orange-50/70 dark:bg-orange-950/50 text-orange-950 dark:text-orange-100',
    },
    {
      id: 'whatsapp',
      label: 'Sinkron WhatsApp',
      subtitle: 'Webhook, Share HP & Laporan WA',
      icon: MessageCircle,
      iconBox:
        'bg-green-50 dark:bg-green-950/70 text-green-600 dark:text-green-400',
      activeIconBox: 'bg-green-600 text-white',
      activeCard:
        'border-green-600 bg-green-50/70 dark:bg-green-950/50 text-green-950 dark:text-green-100',
      badge: waInboxItems.length > 0 ? String(waInboxItems.length) : undefined,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Sub-Menu Pengaturan Selector */}
      <nav
        aria-label="Submenu Pengaturan"
        className="grid grid-cols-1 sm:grid-cols-3 gap-3"
      >
        {sections.map((sec) => {
          const Icon = sec.icon;
          const active = activeSection === sec.id;
          return (
            <button
              key={sec.id}
              type="button"
              onClick={() => onSelectSection(sec.id)}
              aria-current={active ? 'page' : undefined}
              className={`flex items-center justify-between gap-3 p-3.5 rounded-2xl border text-left transition-colors ${
                active
                  ? sec.activeCard
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-800 dark:text-slate-200'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                    active ? sec.activeIconBox : sec.iconBox
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold truncate">{sec.label}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {sec.subtitle}
                  </p>
                </div>
              </div>
              {sec.badge && (
                <span className="min-w-[22px] h-[22px] px-1.5 rounded-full bg-green-600 text-white text-[11px] font-bold font-mono flex items-center justify-center shrink-0">
                  {sec.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Active Sub-Menu Content */}
      {activeSection === 'account' && (
        <AccountLoginView
          accounts={accounts}
          activeAccountId={activeAccountId}
          onSwitchAccount={onSwitchAccount}
          onLockToLoginScreen={onLockToLoginScreen}
          onUpdateAccount={onUpdateAccount}
          onNotify={onNotify}
        />
      )}

      {activeSection === 'backup' && (
        <BackupView
          transactions={transactions}
          budgets={budgets}
          members={members}
          bills={bills}
          ewallets={ewallets}
          googleUser={googleUser}
          needsGoogleAuth={needsGoogleAuth}
          isGoogleSigningIn={isGoogleSigningIn}
          sheetsConfig={sheetsConfig}
          onGoogleSignIn={onGoogleSignIn}
          onGoogleSignOut={onGoogleSignOut}
          onRequireGoogleReauth={onRequireGoogleReauth}
          onUpdateSheetsConfig={onUpdateSheetsConfig}
          onImportData={onImportData}
          onResetSampleData={onResetSampleData}
          onClearAllData={onClearAllData}
          onNotify={onNotify}
        />
      )}

      {activeSection === 'whatsapp' && (
        <WhatsAppSyncView
          selectedMonth={selectedMonth}
          members={members}
          transactions={transactions}
          budgets={budgets}
          bills={bills}
          ewallets={ewallets}
          sheetsConfig={sheetsConfig}
          waConfig={waConfig}
          inboxItems={waInboxItems}
          isSyncing={isSyncingWa}
          onUpdateWaConfig={onUpdateWaConfig}
          onSyncNow={onSyncWaNow}
          onSaveInboxItem={onSaveWaInboxItem}
          onDismissInboxItem={onDismissWaInboxItem}
          onOpenBulkModal={onOpenBulkWaModal}
          onNotify={onNotify}
        />
      )}
    </div>
  );
}
