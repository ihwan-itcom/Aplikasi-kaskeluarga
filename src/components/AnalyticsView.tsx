import { useState } from 'react';
import { EXPENSE_CATEGORIES } from '../constants/finance';
import type { CategoryId, FamilyMember, Transaction } from '../types/finance';
import {
  formatCompactIDR,
  formatIDR,
  formatMonthLabelID,
  formatShortMonthLabelID,
  getMonthKey,
  shiftMonthKey,
} from '../utils/format';
import { CategoryChart, type CategoryBreakdownItem } from './CategoryChart';

interface AnalyticsViewProps {
  selectedMonth: string;
  transactions: Transaction[];
  members: FamilyMember[];
  onOpenHistoryWithCategory: (categoryId: CategoryId) => void;
}

export function AnalyticsView({
  selectedMonth,
  transactions,
  members,
  onOpenHistoryWithCategory,
}: AnalyticsViewProps) {
  const [hoveredMonth, setHoveredMonth] = useState<string | null>(null);

  // Build 6-month trend ending at selectedMonth
  const trendMonths = Array.from({ length: 6 }, (_, i) =>
    shiftMonthKey(selectedMonth, i - 5),
  ).map((mKey) => {
    const txs = transactions.filter((t) => getMonthKey(t.date) === mKey);
    const income = txs.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expense = txs.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    return {
      monthKey: mKey,
      label: formatShortMonthLabelID(mKey),
      fullLabel: formatMonthLabelID(mKey),
      income,
      expense,
      net: income - expense,
    };
  });

  const maxTrendVal = Math.max(
    1,
    ...trendMonths.flatMap((m) => [m.income, m.expense]),
  );

  // Selected month stats
  const monthTx = transactions.filter((t) => getMonthKey(t.date) === selectedMonth);
  const monthIncome = monthTx
    .filter((t) => t.type === 'income')
    .reduce((s, t) => s + t.amount, 0);
  const monthExpense = monthTx
    .filter((t) => t.type === 'expense')
    .reduce((s, t) => s + t.amount, 0);

  const savingsRate =
    monthIncome > 0 ? ((monthIncome - monthExpense) / monthIncome) * 100 : 0;

  const [y, m] = selectedMonth.split('-').map(Number);
  const daysInMonth = y && m ? new Date(y, m, 0).getDate() : 30;
  const dailyBurnRate = monthExpense / daysInMonth;

  // Expense by category
  const expenseByCat = monthTx
    .filter((t) => t.type === 'expense')
    .reduce<Partial<Record<CategoryId, number>>>((acc, tx) => {
      acc[tx.category] = (acc[tx.category] ?? 0) + tx.amount;
      return acc;
    }, {});

  const categoryBreakdown: CategoryBreakdownItem[] = EXPENSE_CATEGORIES.map((cat) => {
    const total = expenseByCat[cat.id] ?? 0;
    return {
      category: cat,
      total,
      percentage: monthExpense > 0 ? (total / monthExpense) * 100 : 0,
    };
  })
    .filter((item) => item.total > 0)
    .sort((a, b) => b.total - a.total);

  // Expense per member
  const memberExpenseBreakdown = members.map((member) => {
    const spent = monthTx
      .filter((t) => t.type === 'expense' && t.memberId === member.id)
      .reduce((s, t) => s + t.amount, 0);
    const sharedSpent = monthTx
      .filter((t) => t.type === 'expense' && t.memberId === member.id && t.scope === 'bersama')
      .reduce((s, t) => s + t.amount, 0);
    const personalSpent = spent - sharedSpent;
    return {
      member,
      spent,
      sharedSpent,
      personalSpent,
      percentage: monthExpense > 0 ? (spent / monthExpense) * 100 : 0,
    };
  });

  // Payment method distribution
  const methodTotals = monthTx
    .filter((t) => t.type === 'expense')
    .reduce<Record<string, number>>((acc, tx) => {
      acc[tx.paymentMethod] = (acc[tx.paymentMethod] ?? 0) + tx.amount;
      return acc;
    }, {});
  const methodEntries = Object.entries(methodTotals).sort((a, b) => b[1] - a[1]);

  const activeTrendPoint = hoveredMonth
    ? trendMonths.find((t) => t.monthKey === hoveredMonth) ?? trendMonths[trendMonths.length - 1]
    : trendMonths[trendMonths.length - 1];

  return (
    <div className="space-y-6">
      {/* Analytical KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Rasio Hemat / Tabungan
          </span>
          <p
            className={`mt-2 text-2xl font-bold font-mono tabular-nums ${
              savingsRate >= 20
                ? 'text-emerald-700 dark:text-emerald-400'
                : savingsRate >= 0
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-rose-700 dark:text-rose-400'
            }`}
          >
            {savingsRate.toFixed(1)}%
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Selisih bersih: {formatIDR(monthIncome - monthExpense)}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Rata-rata Pengeluaran / Hari
          </span>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {formatIDR(dailyBurnRate)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Dihitung dalam {daysInMonth} hari ({formatMonthLabelID(selectedMonth)})
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Metode Bayar Teratas
          </span>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100 truncate">
            {methodEntries[0]?.[0] ?? 'Belum ada'}
          </p>
          <p className="mt-1 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {methodEntries[0]
              ? `${formatIDR(methodEntries[0][1])} pada bulan ini`
              : 'Catat pengeluaran untuk melihat analitik'}
          </p>
        </div>
      </section>

      {/* 6-Month Cashflow Bar Chart */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Tren Arus Kas 6 Bulan Terakhir
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Perbandingan Pemasukan vs Pengeluaran · Sentuh atau arahkan kursor ke batang bulan
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs">
            <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
              <span className="w-3 h-3 rounded-sm bg-emerald-600" />
              Pemasukan
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
              <span className="w-3 h-3 rounded-sm bg-rose-500" />
              Pengeluaran
            </span>
          </div>
        </div>

        {/* Highlight Banner for Active / Hovered Month */}
        <div className="mb-5 px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="font-bold text-slate-900 dark:text-slate-100">
            {activeTrendPoint.fullLabel}
          </span>
          <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums">
            <span className="text-emerald-700 dark:text-emerald-400">
              Masuk: <strong>{formatIDR(activeTrendPoint.income)}</strong>
            </span>
            <span className="text-rose-700 dark:text-rose-400">
              Keluar: <strong>{formatIDR(activeTrendPoint.expense)}</strong>
            </span>
            <span className="text-slate-700 dark:text-slate-200">
              Selisih: <strong>{formatIDR(activeTrendPoint.net)}</strong>
            </span>
          </div>
        </div>

        {/* Interactive Grouped SVG Bar Chart */}
        <div className="grid grid-cols-6 gap-2 sm:gap-4 items-end h-52 pt-4 pb-1">
          {trendMonths.map((item) => {
            const incomePct = Math.max(item.income > 0 ? 6 : 0, (item.income / maxTrendVal) * 100);
            const expensePct = Math.max(
              item.expense > 0 ? 6 : 0,
              (item.expense / maxTrendVal) * 100,
            );
            const isSelected = item.monthKey === activeTrendPoint.monthKey;

            return (
              <button
                key={item.monthKey}
                type="button"
                onMouseEnter={() => setHoveredMonth(item.monthKey)}
                onClick={() => setHoveredMonth(item.monthKey)}
                className={`h-full flex flex-col justify-end items-center rounded-xl px-1.5 py-2 transition-colors ${
                  isSelected
                    ? 'bg-slate-100 dark:bg-slate-800'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                <div className="w-full flex-1 flex items-end justify-center gap-1 sm:gap-1.5">
                  <div className="w-3 sm:w-5 bg-slate-100 dark:bg-slate-800/50 rounded-t-md h-full flex items-end overflow-hidden">
                    <div
                      className="w-full bg-emerald-600 rounded-t-md transition-all duration-200"
                      style={{ height: `${incomePct}%` }}
                      title={`Pemasukan ${item.fullLabel}: ${formatIDR(item.income)}`}
                    />
                  </div>
                  <div className="w-3 sm:w-5 bg-slate-100 dark:bg-slate-800/50 rounded-t-md h-full flex items-end overflow-hidden">
                    <div
                      className="w-full bg-rose-500 rounded-t-md transition-all duration-200"
                      style={{ height: `${expensePct}%` }}
                      title={`Pengeluaran ${item.fullLabel}: ${formatIDR(item.expense)}`}
                    />
                  </div>
                </div>
                <span className="mt-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap">
                  {item.label}
                </span>
                <span className="hidden sm:block text-[10px] font-mono tabular-nums text-slate-400 dark:text-slate-500">
                  {formatCompactIDR(item.expense).replace('Rp ', '')}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Bottom Analytics Split: Category Chart & Family Member Spending */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6">
          <div className="mb-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Distribusi Kategori Pengeluaran
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {formatMonthLabelID(selectedMonth)}
            </p>
          </div>
          <CategoryChart
            items={categoryBreakdown}
            totalExpense={monthExpense}
            onSelectCategory={onOpenHistoryWithCategory}
          />
        </section>

        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Pengeluaran per Anggota Keluarga
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-5">
              Rincian belanja Bersama vs Pribadi pada {formatMonthLabelID(selectedMonth)}
            </p>

            <div className="space-y-4">
              {memberExpenseBreakdown.map((row) => (
                <div key={row.member.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: row.member.color }}
                      />
                      <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                        {row.member.name}
                      </span>
                    </div>
                    <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100 shrink-0">
                      {formatIDR(row.spent)}
                    </span>
                  </div>

                  <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-200"
                      style={{
                        width: `${Math.max(row.spent > 0 ? 3 : 0, row.percentage)}%`,
                        backgroundColor: row.member.color,
                      }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    <span>
                      Bersama: {formatIDR(row.sharedSpent)} · Pribadi: {formatIDR(row.personalSpent)}
                    </span>
                    <span>{row.percentage.toFixed(0)}%</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {methodEntries.length > 0 && (
            <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800">
              <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2.5">
                Metode Pembayaran Bulan Ini
              </h3>
              <div className="space-y-1.5">
                {methodEntries.map(([method, amount]) => (
                  <div
                    key={method}
                    className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300"
                  >
                    <span>{method}</span>
                    <span className="font-mono tabular-nums font-semibold">{formatIDR(amount)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
