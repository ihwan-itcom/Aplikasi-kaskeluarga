import { useState } from 'react';
import { AlertTriangle, Check, CheckCircle2, Pencil, RotateCcw, ShieldAlert, X } from 'lucide-react';
import { DEFAULT_BUDGETS, EXPENSE_CATEGORIES } from '../constants/finance';
import type { BudgetMap, CategoryId, Transaction } from '../types/finance';
import {
  formatIDR,
  formatMonthLabelID,
  formatNumberInput,
  getMonthKey,
  parseFormattedAmount,
} from '../utils/format';
import { CategoryIcon } from './CategoryIcon';

interface BudgetsViewProps {
  selectedMonth: string;
  transactions: Transaction[];
  budgets: BudgetMap;
  onUpdateBudget: (categoryId: CategoryId, limit: number) => void;
  onApplyDefaultBudgets: (defaults: BudgetMap) => void;
}

export function BudgetsView({
  selectedMonth,
  transactions,
  budgets,
  onUpdateBudget,
  onApplyDefaultBudgets,
}: BudgetsViewProps) {
  const [editingCat, setEditingCat] = useState<CategoryId | null>(null);
  const [limitInput, setLimitInput] = useState('');

  const monthExpenses = transactions.filter(
    (tx) => tx.type === 'expense' && getMonthKey(tx.date) === selectedMonth,
  );

  const spentByCat = monthExpenses.reduce<Partial<Record<CategoryId, number>>>((acc, tx) => {
    acc[tx.category] = (acc[tx.category] ?? 0) + tx.amount;
    return acc;
  }, {});

  const totalBudget = EXPENSE_CATEGORIES.reduce(
    (sum, cat) => sum + (budgets[cat.id] ?? 0),
    0,
  );
  const totalSpentAll = monthExpenses.reduce((sum, tx) => sum + tx.amount, 0);
  const overallRemaining = totalBudget - totalSpentAll;
  const overallRatio = totalBudget > 0 ? (totalSpentAll / totalBudget) * 100 : 0;

  let overCount = 0;
  let nearCount = 0;
  let safeCount = 0;

  EXPENSE_CATEGORIES.forEach((cat) => {
    const limit = budgets[cat.id] ?? 0;
    if (limit <= 0) return;
    const spent = spentByCat[cat.id] ?? 0;
    const ratio = (spent / limit) * 100;
    if (ratio >= 100) overCount += 1;
    else if (ratio >= 80) nearCount += 1;
    else safeCount += 1;
  });

  const startEditing = (categoryId: CategoryId) => {
    const current = budgets[categoryId] ?? 0;
    setEditingCat(categoryId);
    setLimitInput(current > 0 ? formatNumberInput(String(current)) : '');
  };

  const saveEdit = (categoryId: CategoryId) => {
    const parsed = parseFormattedAmount(limitInput);
    onUpdateBudget(categoryId, parsed);
    setEditingCat(null);
    setLimitInput('');
  };

  const monthLabel = formatMonthLabelID(selectedMonth);

  return (
    <div className="space-y-6">
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Ringkasan Anggaran {monthLabel}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Peringatan aktif otomatis saat pemakaian kategori mencapai 80% atau melewati 100%.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onApplyDefaultBudgets(DEFAULT_BUDGETS)}
            className="inline-flex items-center gap-1.5 self-start sm:self-auto min-h-[38px] px-3.5 py-2 text-xs font-semibold text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 rounded-xl transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            Gunakan Contoh Batas
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-5 pt-5 border-t border-slate-100 dark:border-slate-800">
          <div>
            <span className="text-xs text-slate-500 dark:text-slate-400">Total Batas Anggaran</span>
            <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {formatIDR(totalBudget)}
            </p>
          </div>
          <div>
            <span className="text-xs text-slate-500 dark:text-slate-400">Total Terpakai</span>
            <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {formatIDR(totalSpentAll)}
            </p>
          </div>
          <div>
            <span className="text-xs text-slate-500 dark:text-slate-400">Sisa Anggaran</span>
            <p
              className={`mt-1 text-xl font-bold font-mono tabular-nums ${
                overallRemaining >= 0
                  ? 'text-teal-700 dark:text-teal-400'
                  : 'text-rose-700 dark:text-rose-400'
              }`}
            >
              {formatIDR(overallRemaining)}
            </p>
          </div>
        </div>

        {totalBudget > 0 && (
          <div className="mt-4">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1.5">
              <span>
                {safeCount} Aman · {nearCount} Mendekati Batas · {overCount} Melewati Batas
              </span>
              <span className="font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-200">
                {overallRatio.toFixed(0)}% terpakai
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-200 ${
                  overallRatio >= 100
                    ? 'bg-rose-600'
                    : overallRatio >= 80
                      ? 'bg-amber-500'
                      : 'bg-teal-600'
                }`}
                style={{ width: `${Math.min(100, overallRatio)}%` }}
              />
            </div>
          </div>
        )}
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {EXPENSE_CATEGORIES.map((cat) => {
          const limit = budgets[cat.id] ?? 0;
          const spent = spentByCat[cat.id] ?? 0;
          const ratio = limit > 0 ? (spent / limit) * 100 : 0;
          const remaining = limit - spent;
          const isEditing = editingCat === cat.id;

          const isOver = limit > 0 && ratio >= 100;
          const isNear = limit > 0 && ratio >= 80 && ratio < 100;

          return (
            <div
              key={cat.id}
              className={`bg-white dark:bg-slate-900 border rounded-2xl p-5 flex flex-col justify-between transition-colors ${
                isOver
                  ? 'border-rose-300 dark:border-rose-800'
                  : isNear
                    ? 'border-amber-300 dark:border-amber-800'
                    : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: `${cat.color}18`,
                        color: cat.color,
                      }}
                    >
                      <CategoryIcon categoryId={cat.id} className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                        {cat.label}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {cat.description}
                      </p>
                    </div>
                  </div>

                  {!isEditing && (
                    <button
                      type="button"
                      onClick={() => startEditing(cat.id)}
                      className="min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors shrink-0"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      {limit > 0 ? 'Ubah' : 'Atur'}
                    </button>
                  )}
                </div>

                {isEditing ? (
                  <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                    <label
                      htmlFor={`budget-input-${cat.id}`}
                      className="block text-xs font-semibold text-slate-600 dark:text-slate-300"
                    >
                      Batas Anggaran Bulanan (Rp)
                    </label>
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
                          Rp
                        </span>
                        <input
                          id={`budget-input-${cat.id}`}
                          type="text"
                          inputMode="numeric"
                          autoFocus
                          placeholder="0 (tanpa batas)"
                          value={limitInput}
                          onChange={(e) => setLimitInput(formatNumberInput(e.target.value))}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              saveEdit(cat.id);
                            } else if (e.key === 'Escape') {
                              setEditingCat(null);
                            }
                          }}
                          className="w-full min-h-[42px] pl-9 pr-3 py-2 text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-teal-600"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => saveEdit(cat.id)}
                        aria-label="Simpan batas anggaran"
                        className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-teal-700 hover:bg-teal-800 text-white transition-colors"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingCat(null)}
                        aria-label="Batal ubah batas anggaran"
                        className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    {limit > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateBudget(cat.id, 0);
                          setEditingCat(null);
                        }}
                        className="text-xs font-medium text-rose-700 dark:text-rose-400 hover:underline"
                      >
                        Hapus batas anggaran kategori ini
                      </button>
                    )}
                  </div>
                ) : limit > 0 ? (
                  <div className="mt-4">
                    <div className="flex items-center justify-between gap-2 text-xs mb-2">
                      <span
                        className={`inline-flex items-center gap-1.5 font-semibold ${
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
                        {isOver
                          ? `Melewati Batas (${ratio.toFixed(0)}%)`
                          : isNear
                            ? `Mendekati Batas (${ratio.toFixed(0)}%)`
                            : `Aman (${ratio.toFixed(0)}%)`}
                      </span>
                      <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {remaining >= 0
                          ? `Sisa ${formatIDR(remaining)}`
                          : `Lebih ${formatIDR(Math.abs(remaining))}`}
                      </span>
                    </div>

                    <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-200 ${
                          isOver
                            ? 'bg-rose-600'
                            : isNear
                              ? 'bg-amber-500'
                              : 'bg-teal-600'
                        }`}
                        style={{ width: `${Math.min(100, ratio)}%` }}
                      />
                    </div>

                    <div className="mt-2 flex items-center justify-between text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      <span>Terpakai: {formatIDR(spent)}</span>
                      <span>Batas: {formatIDR(limit)}</span>
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>Belum ada batas anggaran</span>
                    <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200">
                      Terpakai {formatIDR(spent)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
