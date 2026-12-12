import { useMemo, useState } from 'react';
import { MessageSquarePlus, Pencil, Plus, RotateCcw, Search, Trash2 } from 'lucide-react';
import { CATEGORIES, CATEGORY_MAP } from '../constants/finance';
import type {
  CategoryId,
  FamilyMember,
  MemberId,
  Transaction,
  TransactionType,
  WalletScope,
} from '../types/finance';
import { formatDateID, formatIDR, formatMonthLabelID, getMonthKey } from '../utils/format';
import { CategoryIcon } from './CategoryIcon';

interface TransactionsViewProps {
  transactions: Transaction[];
  members: FamilyMember[];
  availableMonths: string[];
  initialCategoryFilter: CategoryId | 'all';
  initialMemberFilter: MemberId | 'all';
  initialScopeFilter: WalletScope | 'all';
  selectedMonth: string;
  onAddClick: () => void;
  onOpenWhatsApp: () => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (id: string) => void;
}

export function TransactionsView({
  transactions,
  members,
  availableMonths,
  initialCategoryFilter,
  initialMemberFilter,
  initialScopeFilter,
  selectedMonth,
  onAddClick,
  onOpenWhatsApp,
  onEditTransaction,
  onDeleteTransaction,
}: TransactionsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [monthFilter, setMonthFilter] = useState<string>(selectedMonth);
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [categoryFilter, setCategoryFilter] = useState<CategoryId | 'all'>(initialCategoryFilter);
  const [memberFilter, setMemberFilter] = useState<MemberId | 'all'>(initialMemberFilter);
  const [scopeFilter, setScopeFilter] = useState<WalletScope | 'all'>(initialScopeFilter);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const memberMap = members.reduce<Record<string, FamilyMember>>((acc, m) => {
    acc[m.id] = m;
    return acc;
  }, {});

  const visibleCategories = useMemo(() => {
    if (typeFilter === 'all') return CATEGORIES;
    return CATEGORIES.filter((c) => c.type === typeFilter);
  }, [typeFilter]);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return [...transactions]
      .filter((tx) => {
        if (monthFilter !== 'all' && getMonthKey(tx.date) !== monthFilter) {
          return false;
        }
        if (typeFilter !== 'all' && tx.type !== typeFilter) {
          return false;
        }
        if (categoryFilter !== 'all' && tx.category !== categoryFilter) {
          return false;
        }
        if (memberFilter !== 'all' && tx.memberId !== memberFilter) {
          return false;
        }
        if (scopeFilter !== 'all' && tx.scope !== scopeFilter) {
          return false;
        }
        if (q) {
          const catLabel = CATEGORY_MAP[tx.category]?.label.toLowerCase() ?? '';
          const memberLabel = memberMap[tx.memberId]?.name.toLowerCase() ?? '';
          const noteMatch = tx.note.toLowerCase().includes(q);
          const methodMatch = tx.paymentMethod.toLowerCase().includes(q);
          const catMatch = catLabel.includes(q);
          const memberMatch = memberLabel.includes(q);
          if (!noteMatch && !methodMatch && !catMatch && !memberMatch) return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  }, [
    transactions,
    monthFilter,
    typeFilter,
    categoryFilter,
    memberFilter,
    scopeFilter,
    searchQuery,
    memberMap,
  ]);

  const filteredIncome = filteredTransactions
    .filter((tx) => tx.type === 'income')
    .reduce((sum, tx) => sum + tx.amount, 0);

  const filteredExpense = filteredTransactions
    .filter((tx) => tx.type === 'expense')
    .reduce((sum, tx) => sum + tx.amount, 0);

  const hasActiveFilters =
    searchQuery !== '' ||
    monthFilter !== 'all' ||
    typeFilter !== 'all' ||
    categoryFilter !== 'all' ||
    memberFilter !== 'all' ||
    scopeFilter !== 'all';

  const handleResetFilters = () => {
    setSearchQuery('');
    setMonthFilter('all');
    setTypeFilter('all');
    setCategoryFilter('all');
    setMemberFilter('all');
    setScopeFilter('all');
  };

  return (
    <div className="space-y-5">
      {/* Filter Controls Card */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari catatan, kategori, anggota, atau metode bayar..."
              aria-label="Cari transaksi"
              className="w-full min-h-[44px] pl-10 pr-4 py-2 text-sm text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-teal-600"
            />
          </div>

          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl shrink-0">
            {(
              [
                { value: 'all', label: 'Semua' },
                { value: 'expense', label: 'Keluar' },
                { value: 'income', label: 'Masuk' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  setTypeFilter(opt.value);
                  if (
                    categoryFilter !== 'all' &&
                    opt.value !== 'all' &&
                    CATEGORY_MAP[categoryFilter]?.type !== opt.value
                  ) {
                    setCategoryFilter('all');
                  }
                }}
                className={`min-h-[36px] px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  typeFilter === opt.value
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Secondary Filter Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <select
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            aria-label="Filter bulan"
            className="min-h-[42px] px-3 py-2 text-sm text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-teal-600"
          >
            <option value="all">Semua Bulan</option>
            {availableMonths.map((m) => (
              <option key={m} value={m}>
                {formatMonthLabelID(m)}
              </option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as CategoryId | 'all')}
            aria-label="Filter kategori"
            className="min-h-[42px] px-3 py-2 text-sm text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-teal-600"
          >
            <option value="all">Semua Kategori</option>
            {visibleCategories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.label}
              </option>
            ))}
          </select>

          <select
            value={memberFilter}
            onChange={(e) => setMemberFilter(e.target.value as MemberId | 'all')}
            aria-label="Filter anggota keluarga"
            className="min-h-[42px] px-3 py-2 text-sm text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-teal-600"
          >
            <option value="all">Semua Anggota</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>

          <select
            value={scopeFilter}
            onChange={(e) => setScopeFilter(e.target.value as WalletScope | 'all')}
            aria-label="Filter jenis dompet"
            className="min-h-[42px] px-3 py-2 text-sm text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-teal-600"
          >
            <option value="all">Bersama &amp; Pribadi</option>
            <option value="bersama">Keuangan Bersama</option>
            <option value="pribadi">Dompet Pribadi</option>
          </select>
        </div>

        {/* Interactive Quick Category Filter Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0 mr-1">
            Filter Kategori:
          </span>
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`min-h-[32px] px-3 py-1 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
              categoryFilter === 'all'
                ? 'bg-teal-700 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            Semua
          </button>
          {visibleCategories.map((cat) => {
            const active = categoryFilter === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(active ? 'all' : cat.id)}
                className={`min-h-[32px] inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 border transition-colors ${
                  active
                    ? 'text-white border-transparent'
                    : 'bg-white dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
                style={active ? { backgroundColor: cat.color } : undefined}
              >
                <span
                  className="w-5 h-5 rounded-md flex items-center justify-center shrink-0"
                  style={
                    active
                      ? { backgroundColor: 'rgba(255,255,255,0.2)', color: '#FFFFFF' }
                      : { backgroundColor: `${cat.color}1A`, color: cat.color }
                  }
                >
                  <CategoryIcon categoryId={cat.id} className="w-3 h-3" />
                </span>
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Action & Summary Strip */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-4">
            <span className="font-medium">
              <strong className="text-slate-900 dark:text-slate-100 font-mono tabular-nums">
                {filteredTransactions.length}
              </strong>{' '}
              transaksi
            </span>
            <span className="font-mono tabular-nums">
              Masuk:{' '}
              <strong className="text-emerald-700 dark:text-emerald-400">
                {formatIDR(filteredIncome)}
              </strong>
            </span>
            <span className="font-mono tabular-nums">
              Keluar:{' '}
              <strong className="text-slate-900 dark:text-slate-100">
                {formatIDR(filteredExpense)}
              </strong>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900/60 rounded-xl transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                Reset
              </button>
            )}
            <button
              type="button"
              onClick={onOpenWhatsApp}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-xl whitespace-nowrap"
            >
              <MessageSquarePlus className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              Input WA
            </button>
            <button
              type="button"
              onClick={onAddClick}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Catat
            </button>
          </div>
        </div>
      </section>

      {/* Transactions List / Table */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        {filteredTransactions.length === 0 ? (
          <div className="py-14 px-6 text-center">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              Tidak ada transaksi yang sesuai filter
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4">
              Coba ubah kata kunci pencarian, bulan, anggota, atau kategori yang dipilih.
            </p>
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors"
              >
                Tampilkan Semua Transaksi
              </button>
            ) : (
              <button
                type="button"
                onClick={onAddClick}
                className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl transition-colors"
              >
                Catat Transaksi Pertama
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-5">Tanggal</th>
                    <th className="py-3 px-4">Keterangan</th>
                    <th className="py-3 px-4">Kategori</th>
                    <th className="py-3 px-4">Anggota &amp; Dompet</th>
                    <th className="py-3 px-4">Metode</th>
                    <th className="py-3 px-4 text-right">Nominal</th>
                    <th className="py-3 px-5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {filteredTransactions.map((tx) => {
                    const cat = CATEGORY_MAP[tx.category];
                    const member = memberMap[tx.memberId];
                    const isIncome = tx.type === 'income';
                    const isConfirming = confirmDeleteId === tx.id;

                    return (
                      <tr
                        key={tx.id}
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-3 px-5 text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums whitespace-nowrap">
                          {formatDateID(tx.date)}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100 max-w-[230px] truncate">
                          {tx.note || cat?.label || 'Tanpa catatan'}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          <span className="inline-flex items-center gap-2">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: cat?.color ?? '#64748B' }}
                              aria-hidden="true"
                            />
                            {cat?.label}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {member?.roleLabel ?? 'Suami'} ·{' '}
                          {tx.scope === 'pribadi' ? 'Pribadi' : 'Bersama'}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {tx.paymentMethod}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-semibold font-mono tabular-nums whitespace-nowrap ${
                            isIncome
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {isIncome ? '+' : '-'}
                          {formatIDR(tx.amount)}
                        </td>
                        <td className="py-3 px-5 text-right whitespace-nowrap">
                          {isConfirming ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteTransaction(tx.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="px-2.5 py-1 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition-colors"
                              >
                                Hapus
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => onEditTransaction(tx)}
                                aria-label={`Edit transaksi ${tx.note || cat?.label}`}
                                className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg text-sky-600 dark:text-sky-400 bg-sky-50/70 dark:bg-sky-950/40 hover:bg-sky-100 dark:hover:bg-sky-900/60 transition-colors"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(tx.id)}
                                aria-label={`Hapus transaksi ${tx.note || cat?.label}`}
                                className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg text-rose-600 dark:text-rose-400 bg-rose-50/70 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/60 transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Touch Rows */}
            <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
              {filteredTransactions.map((tx) => {
                const cat = CATEGORY_MAP[tx.category];
                const member = memberMap[tx.memberId];
                const isIncome = tx.type === 'income';
                const isConfirming = confirmDeleteId === tx.id;

                return (
                  <div key={tx.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 mt-0.5"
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
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {cat?.label} · {member?.roleLabel ?? 'Suami'} (
                            {tx.scope === 'pribadi' ? 'Pribadi' : 'Bersama'}) · {tx.paymentMethod} ·{' '}
                            {formatDateID(tx.date)}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`text-sm font-bold font-mono tabular-nums shrink-0 ${
                          isIncome
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {isIncome ? '+' : '-'}
                        {formatIDR(tx.amount)}
                      </span>
                    </div>

                    <div className="flex items-center justify-end gap-2">
                      {isConfirming ? (
                        <>
                          <span className="text-xs text-slate-500 dark:text-slate-400 mr-auto">
                            Hapus data ini?
                          </span>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-[38px] px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-lg"
                          >
                            Batal
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteTransaction(tx.id);
                              setConfirmDeleteId(null);
                            }}
                            className="min-h-[38px] px-3 py-1.5 text-xs font-semibold text-white bg-rose-600 rounded-lg"
                          >
                            Ya, Hapus
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => onEditTransaction(tx)}
                            className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900/60 rounded-lg transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(tx.id)}
                            className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 rounded-lg"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Hapus
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
