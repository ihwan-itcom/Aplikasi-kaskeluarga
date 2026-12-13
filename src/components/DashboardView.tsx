import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  BellRing,
  CalendarClock,
  CheckCircle2,
  MessageCircle,
  MessageSquarePlus,
  Pencil,
  PieChart,
  PiggyBank,
  Plus,
  Receipt,
  ShieldAlert,
  Smartphone,
  Wallet,
} from 'lucide-react';
import { CATEGORY_MAP, EXPENSE_CATEGORIES } from '../constants/finance';
import type {
  ActiveTab,
  BillReminder,
  BudgetMap,
  CategoryId,
  EWalletAccount,
  FamilyMember,
  MemberId,
  SettingsSection,
  Transaction,
  WalletScope,
} from '../types/finance';
import {
  daysDiffFromToday,
  formatDateID,
  formatIDR,
  formatMonthLabelID,
  getBillEffectiveDueDate,
  getMonthKey,
  isBillPaidForMonth,
} from '../utils/format';
import { CategoryChart, type CategoryBreakdownItem } from './CategoryChart';
import { CategoryIcon } from './CategoryIcon';

interface DashboardViewProps {
  selectedMonth: string;
  transactions: Transaction[];
  budgets: BudgetMap;
  bills: BillReminder[];
  members: FamilyMember[];
  ewallets: EWalletAccount[];
  activeMemberFilter: MemberId | 'all';
  activeScopeFilter: WalletScope | 'all';
  activeCategoryFilter: CategoryId | 'all';
  onAddClick: () => void;
  onOpenWhatsApp: () => void;
  onEditTransaction: (tx: Transaction) => void;
  onOpenHistoryWithCategory: (categoryId: CategoryId) => void;
  onNavigateTab: (tab: ActiveTab, section?: SettingsSection) => void;
}

export function DashboardView({
  selectedMonth,
  transactions,
  budgets,
  bills,
  members,
  ewallets,
  activeMemberFilter,
  activeScopeFilter,
  activeCategoryFilter,
  onAddClick,
  onOpenWhatsApp,
  onEditTransaction,
  onOpenHistoryWithCategory,
  onNavigateTab,
}: DashboardViewProps) {
  const memberMap = members.reduce<Record<string, FamilyMember>>((acc, m) => {
    acc[m.id] = m;
    return acc;
  }, {});

  // Apply active member / scope / category filter cleanly
  const scopedTransactions = transactions.filter((tx) => {
    if (activeMemberFilter !== 'all' && tx.memberId !== activeMemberFilter) return false;
    if (activeScopeFilter !== 'all' && tx.scope !== activeScopeFilter) return false;
    if (activeCategoryFilter !== 'all' && tx.category !== activeCategoryFilter) return false;
    return true;
  });

  const totalBalance = scopedTransactions.reduce(
    (sum, tx) => (tx.type === 'income' ? sum + tx.amount : sum - tx.amount),
    0,
  );

  const totalEWalletBalance = ewallets
    .filter((w) => {
      if (activeMemberFilter !== 'all' && w.ownerId !== activeMemberFilter) return false;
      if (activeScopeFilter !== 'all' && w.scope !== activeScopeFilter) return false;
      return true;
    })
    .reduce((sum, w) => sum + w.balance, 0);

  const monthTransactions = scopedTransactions.filter(
    (tx) => getMonthKey(tx.date) === selectedMonth,
  );

  const monthlyIncome = monthTransactions
    .filter((tx) => tx.type === 'income')
    .reduce((sum, tx) => sum + tx.amount, 0);

  const monthlyExpense = monthTransactions
    .filter((tx) => tx.type === 'expense')
    .reduce((sum, tx) => sum + tx.amount, 0);

  const expenseByCategory = monthTransactions
    .filter((tx) => tx.type === 'expense')
    .reduce<Partial<Record<CategoryId, number>>>((acc, tx) => {
      acc[tx.category] = (acc[tx.category] ?? 0) + tx.amount;
      return acc;
    }, {});

  const totalBudget = Object.values(budgets).reduce<number>(
    (sum, val) => sum + (val ?? 0),
    0,
  );
  const remainingAllExpense = totalBudget - monthlyExpense;

  const categoryBreakdown: CategoryBreakdownItem[] = EXPENSE_CATEGORIES.map((cat) => {
    const total = expenseByCategory[cat.id] ?? 0;
    return {
      category: cat,
      total,
      percentage: monthlyExpense > 0 ? (total / monthlyExpense) * 100 : 0,
    };
  })
    .filter((item) => item.total > 0)
    .sort((a, b) => b.total - a.total);

  const budgetStatuses = EXPENSE_CATEGORIES.filter((cat) => (budgets[cat.id] ?? 0) > 0)
    .map((cat) => {
      const limit = budgets[cat.id] ?? 0;
      const spent = expenseByCategory[cat.id] ?? 0;
      const ratio = limit > 0 ? (spent / limit) * 100 : 0;
      return {
        category: cat,
        limit,
        spent,
        ratio,
      };
    })
    .sort((a, b) => b.ratio - a.ratio);

  const warningBudgets = budgetStatuses.filter((b) => b.ratio >= 80);

  // Upcoming unpaid bills
  const upcomingBills = bills
    .filter((b) => {
      if (activeMemberFilter !== 'all' && b.memberId !== activeMemberFilter) return false;
      if (activeScopeFilter !== 'all' && b.scope !== activeScopeFilter) return false;
      return !isBillPaidForMonth(b, selectedMonth);
    })
    .map((b) => {
      const effectiveDue = getBillEffectiveDueDate(b, selectedMonth);
      return {
        bill: b,
        effectiveDue,
        daysLeft: daysDiffFromToday(effectiveDue),
      };
    })
    .sort((a, b) => a.effectiveDue.localeCompare(b.effectiveDue))
    .slice(0, 3);

  const recentTransactions = [...monthTransactions]
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
    .slice(0, 5);

  const monthLabel = formatMonthLabelID(selectedMonth);

  return (
    <div className="space-y-6">
      {/* 4-Column Summary KPI Strip */}
      <section aria-label="Ringkasan Keuangan" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
              <span className="w-7 h-7 rounded-lg bg-teal-50 dark:bg-teal-950/70 text-teal-600 dark:text-teal-400 flex items-center justify-center">
                <Wallet className="w-4 h-4" />
              </span>
              Total Saldo
            </span>
            <span className="text-[11px] font-medium text-teal-700 dark:text-teal-400">Akumulasi</span>
          </div>
          <p
            className={`mt-3 text-2xl font-bold font-mono tabular-nums tracking-tight ${
              totalBalance >= 0
                ? 'text-slate-900 dark:text-slate-100'
                : 'text-rose-700 dark:text-rose-400'
            }`}
          >
            {formatIDR(totalBalance)}
          </p>
          <div className="mt-2 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="truncate">
              {activeCategoryFilter !== 'all'
                ? `Filter: ${CATEGORY_MAP[activeCategoryFilter]?.label}`
                : activeScopeFilter === 'bersama'
                  ? 'Saldo kas bersama'
                  : activeScopeFilter === 'pribadi'
                    ? 'Saldo dompet pribadi'
                    : `E-Wallet: ${formatIDR(totalEWalletBalance)}`}
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab('ewallets')}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-semibold hover:bg-indigo-100 dark:hover:bg-indigo-900/60 shrink-0 transition-colors"
            >
              <Smartphone className="w-3 h-3" />
              E-Wallet
            </button>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
              <span className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <ArrowDownLeft className="w-4 h-4" />
              </span>
              Pemasukan
            </span>
            <span className="text-emerald-700 dark:text-emerald-400 text-[11px] font-semibold">
              Masuk
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold font-mono tabular-nums tracking-tight text-emerald-700 dark:text-emerald-400">
            {formatIDR(monthlyIncome)}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{monthLabel}</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
              <span className="w-7 h-7 rounded-lg bg-rose-50 dark:bg-rose-950/70 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                <ArrowUpRight className="w-4 h-4" />
              </span>
              Pengeluaran
            </span>
            <span className="text-rose-700 dark:text-rose-400 text-[11px] font-semibold">
              Keluar
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold font-mono tabular-nums tracking-tight text-slate-900 dark:text-slate-100">
            {formatIDR(monthlyExpense)}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {monthlyIncome > 0
              ? `${Math.round((monthlyExpense / monthlyIncome) * 100)}% dari pemasukan`
              : monthLabel}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
              <span className="w-7 h-7 rounded-lg bg-violet-50 dark:bg-violet-950/70 text-violet-600 dark:text-violet-400 flex items-center justify-center">
                <PiggyBank className="w-4 h-4" />
              </span>
              Sisa Anggaran
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab('budgets')}
              className="text-xs font-semibold text-violet-700 dark:text-violet-400 hover:underline"
            >
              Atur batas
            </button>
          </div>
          <p
            className={`mt-3 text-2xl font-bold font-mono tabular-nums tracking-tight ${
              totalBudget === 0
                ? 'text-slate-400 dark:text-slate-500'
                : remainingAllExpense >= 0
                  ? 'text-teal-700 dark:text-teal-400'
                  : 'text-rose-700 dark:text-rose-400'
            }`}
          >
            {totalBudget === 0 ? 'Rp 0' : formatIDR(remainingAllExpense)}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {totalBudget > 0
              ? `Dari total batas ${formatIDR(totalBudget)}`
              : 'Belum ada anggaran yang diatur'}
          </p>
        </div>
      </section>

      {/* Main Content Grid: Chart & Budget + Bills */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-xl bg-violet-50 dark:bg-violet-950/70 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0">
                <PieChart className="w-4.5 h-4.5" />
              </span>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Grafik Kategori Pengeluaran
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Klik kategori untuk lihat riwayat · {monthLabel}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('analytics')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-violet-50 dark:bg-violet-950/60 text-xs font-semibold text-violet-700 dark:text-violet-300 hover:bg-violet-100 dark:hover:bg-violet-900/60 transition-colors whitespace-nowrap"
            >
              Analitik lengkap
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <CategoryChart
            items={categoryBreakdown}
            totalExpense={monthlyExpense}
            onSelectCategory={onOpenHistoryWithCategory}
          />
        </section>

        {/* Budget Health & Bill Reminders Preview */}
        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5">
          {/* Pantauan Anggaran */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <PiggyBank className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Pantauan Anggaran
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {warningBudgets.length > 0
                      ? `${warningBudgets.length} kategori perlu perhatian`
                      : 'Semua kategori dalam batas aman'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('budgets')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition-colors whitespace-nowrap"
              >
                Kelola
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {budgetStatuses.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
                Belum ada batas anggaran bulanan yang diatur.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {budgetStatuses.slice(0, 3).map(({ category, limit, spent, ratio }) => {
                  const isOver = ratio >= 100;
                  const isNear = ratio >= 80 && ratio < 100;
                  const barColor = isOver
                    ? 'bg-rose-600'
                    : isNear
                      ? 'bg-amber-500'
                      : 'bg-teal-600';

                  return (
                    <div key={category.id} className="py-2.5 first:pt-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
                          {category.label}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-semibold shrink-0 ${
                            isOver
                              ? 'text-rose-700 dark:text-rose-400'
                              : isNear
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {isOver ? (
                            <ShieldAlert className="w-3.5 h-3.5" />
                          ) : isNear ? (
                            <AlertTriangle className="w-3.5 h-3.5" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {isOver
                              ? 'Melewati Batas'
                              : isNear
                                ? 'Mendekati Batas'
                                : 'Aman'}
                          </span>
                        </span>
                      </div>

                      <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-200 ${barColor}`}
                          style={{ width: `${Math.min(100, ratio)}%` }}
                        />
                      </div>

                      <div className="mt-1 flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        <span>{formatIDR(spent)}</span>
                        <span>Batas {formatIDR(limit)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Tagihan Mendatang */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-lg bg-amber-50 dark:bg-amber-950/70 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                  <BellRing className="w-3.5 h-3.5" />
                </span>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Pengingat Tagihan Terdekat
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('bills')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/60 transition-colors"
              >
                Semua tagihan
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {upcomingBills.length === 0 ? (
              <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                Semua tagihan bulan ini sudah lunas.
              </p>
            ) : (
              <div className="space-y-2.5">
                {upcomingBills.map(({ bill, effectiveDue, daysLeft }) => {
                  const isOverdue = daysLeft < 0;
                  return (
                    <div
                      key={bill.id}
                      className="flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                          {bill.title}
                        </p>
                        <p
                          className={`inline-flex items-center gap-1 mt-0.5 ${
                            isOverdue
                              ? 'text-rose-700 dark:text-rose-400 font-semibold'
                              : daysLeft <= bill.reminderDaysBefore
                                ? 'text-amber-700 dark:text-amber-400 font-semibold'
                                : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          <CalendarClock className="w-3 h-3" />
                          {isOverdue
                            ? `Terlambat ${Math.abs(daysLeft)} hari`
                            : daysLeft === 0
                              ? 'Jatuh tempo hari ini'
                              : `Tempo ${formatDateID(effectiveDue)}`}
                        </p>
                      </div>
                      <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100 shrink-0">
                        {formatIDR(bill.amount)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Recent Transactions */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-950/70 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
              <Receipt className="w-4.5 h-4.5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Transaksi Terbaru
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Aktivitas tercatat pada {monthLabel}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigateTab('history')}
              className="px-2.5 py-1.5 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-xs font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900/60 transition-colors whitespace-nowrap"
            >
              Semua riwayat
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('settings', 'whatsapp')}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-2 text-xs font-semibold text-green-800 dark:text-green-200 bg-green-50 dark:bg-green-950/60 border border-green-200 dark:border-green-800 hover:bg-green-100 dark:hover:bg-green-900/60 rounded-xl transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-3.5 h-3.5 text-green-600 dark:text-green-400" />
              Sinkron WA
            </button>
            <button
              type="button"
              onClick={onOpenWhatsApp}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-2 text-xs font-semibold text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 rounded-xl transition-colors whitespace-nowrap"
            >
              <MessageSquarePlus className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              Input WA
            </button>
            <button
              type="button"
              onClick={onAddClick}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Cepat
            </button>
          </div>
        </div>

        {recentTransactions.length === 0 ? (
          <div className="py-10 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Belum ada transaksi pada {monthLabel}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4">
              Catat pemasukan atau pengeluaran secara manual atau tempel dari pesan WhatsApp.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onOpenWhatsApp}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-xl"
              >
                <MessageSquarePlus className="w-4 h-4" />
                Input dari WhatsApp
              </button>
              <button
                type="button"
                onClick={onAddClick}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl"
              >
                <Plus className="w-4 h-4" />
                Catat Transaksi
              </button>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {recentTransactions.map((tx) => {
              const cat = CATEGORY_MAP[tx.category];
              const member = memberMap[tx.memberId];
              const isIncome = tx.type === 'income';
              return (
                <div
                  key={tx.id}
                  className="py-3 flex items-center justify-between gap-3 group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: `${cat?.color ?? '#64748B'}18`,
                        color: cat?.color ?? '#475569',
                      }}
                    >
                      <CategoryIcon categoryId={tx.category} className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {tx.note || cat?.label || 'Transaksi'}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {cat?.label} · {member?.roleLabel ?? 'Suami'} (
                        {tx.scope === 'pribadi' ? 'Pribadi' : 'Bersama'}) · {tx.paymentMethod} ·{' '}
                        {formatDateID(tx.date)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-sm font-semibold font-mono tabular-nums ${
                        isIncome
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {isIncome ? '+' : '-'}
                      {formatIDR(tx.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onEditTransaction(tx)}
                      aria-label={`Edit transaksi ${tx.note || cat?.label}`}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-sky-600 dark:text-sky-400 bg-sky-50/70 dark:bg-sky-950/40 hover:bg-sky-100 dark:hover:bg-sky-900/60 transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
