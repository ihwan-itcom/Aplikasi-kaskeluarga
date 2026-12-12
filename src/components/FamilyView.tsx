import { useState } from 'react';
import { ArrowRight, Check, Pencil, Users, Wallet, X } from 'lucide-react';
import type { FamilyMember, MemberId, Transaction, WalletScope } from '../types/finance';
import {
  formatIDR,
  formatMonthLabelID,
  formatNumberInput,
  getMonthKey,
  parseFormattedAmount,
} from '../utils/format';

interface FamilyViewProps {
  selectedMonth: string;
  members: FamilyMember[];
  transactions: Transaction[];
  onUpdateMember: (memberId: MemberId, updates: Partial<FamilyMember>) => void;
  onFilterMemberHistory: (memberId: MemberId | 'all', scope: WalletScope | 'all') => void;
}

export function FamilyView({
  selectedMonth,
  members,
  transactions,
  onUpdateMember,
  onFilterMemberHistory,
}: FamilyViewProps) {
  const [editingMemberId, setEditingMemberId] = useState<MemberId | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [targetInput, setTargetInput] = useState('');

  const monthTransactions = transactions.filter(
    (tx) => getMonthKey(tx.date) === selectedMonth,
  );

  // Keuangan Bersama vs Pribadi
  const sharedIncome = monthTransactions
    .filter((tx) => tx.scope === 'bersama' && tx.type === 'income')
    .reduce((sum, tx) => sum + tx.amount, 0);
  const sharedExpense = monthTransactions
    .filter((tx) => tx.scope === 'bersama' && tx.type === 'expense')
    .reduce((sum, tx) => sum + tx.amount, 0);
  const sharedNetAllTime = transactions
    .filter((tx) => tx.scope === 'bersama')
    .reduce((sum, tx) => (tx.type === 'income' ? sum + tx.amount : sum - tx.amount), 0);

  const personalIncome = monthTransactions
    .filter((tx) => tx.scope === 'pribadi' && tx.type === 'income')
    .reduce((sum, tx) => sum + tx.amount, 0);
  const personalExpense = monthTransactions
    .filter((tx) => tx.scope === 'pribadi' && tx.type === 'expense')
    .reduce((sum, tx) => sum + tx.amount, 0);
  const personalNetAllTime = transactions
    .filter((tx) => tx.scope === 'pribadi')
    .reduce((sum, tx) => (tx.type === 'income' ? sum + tx.amount : sum - tx.amount), 0);

  const startEdit = (member: FamilyMember) => {
    setEditingMemberId(member.id);
    setNameInput(member.name);
    setTargetInput(
      member.monthlyTargetContribution > 0
        ? formatNumberInput(String(member.monthlyTargetContribution))
        : '',
    );
  };

  const saveEdit = (memberId: MemberId) => {
    const cleanName = nameInput.trim();
    if (!cleanName) return;
    onUpdateMember(memberId, {
      name: cleanName,
      monthlyTargetContribution: parseFormattedAmount(targetInput),
    });
    setEditingMemberId(null);
  };

  const monthLabel = formatMonthLabelID(selectedMonth);

  return (
    <div className="space-y-6">
      {/* Shared vs Personal Finance Overview */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950/70 text-teal-700 dark:text-teal-300 flex items-center justify-center">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Kas Keuangan Bersama
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Dana rumah tangga gabungan Suami, Istri & Anak
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onFilterMemberHistory('all', 'bersama')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap"
              >
                Lihat transaksi
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400">Saldo Kas Bersama</span>
                <p className="mt-1 text-base sm:text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {formatIDR(sharedNetAllTime)}
                </p>
              </div>
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400">Masuk ({monthLabel})</span>
                <p className="mt-1 text-base sm:text-lg font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                  {formatIDR(sharedIncome)}
                </p>
              </div>
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400">Keluar ({monthLabel})</span>
                <p className="mt-1 text-base sm:text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {formatIDR(sharedExpense)}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-950/70 text-sky-700 dark:text-sky-300 flex items-center justify-center">
                  <Wallet className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Dompet Pribadi Anggota
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Pengeluaran & pemasukan pribadi masing-masing anggota
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onFilterMemberHistory('all', 'pribadi')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap"
              >
                Lihat transaksi
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400">Saldo Pribadi</span>
                <p className="mt-1 text-base sm:text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {formatIDR(personalNetAllTime)}
                </p>
              </div>
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400">Masuk ({monthLabel})</span>
                <p className="mt-1 text-base sm:text-lg font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                  {formatIDR(personalIncome)}
                </p>
              </div>
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400">Keluar ({monthLabel})</span>
                <p className="mt-1 text-base sm:text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {formatIDR(personalExpense)}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3 Family Member Profiles */}
      <section className="space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Profil 3 Anggota Keluarga
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Atur nama panggilan serta target kontribusi bulanan ke kas bersama untuk Suami, Istri,
            dan Anak.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {members.map((member) => {
            const memberTx = monthTransactions.filter((tx) => tx.memberId === member.id);
            const memberIncome = memberTx
              .filter((tx) => tx.type === 'income')
              .reduce((sum, tx) => sum + tx.amount, 0);
            const memberExpense = memberTx
              .filter((tx) => tx.type === 'expense')
              .reduce((sum, tx) => sum + tx.amount, 0);
            const sharedContribution = memberTx
              .filter((tx) => tx.type === 'income' && tx.scope === 'bersama')
              .reduce((sum, tx) => sum + tx.amount, 0);

            const target = member.monthlyTargetContribution;
            const contributionRatio = target > 0 ? Math.min(100, (sharedContribution / target) * 100) : 0;
            const isEditing = editingMemberId === member.id;

            return (
              <div
                key={member.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-11 h-11 rounded-full flex items-center justify-center text-sm font-bold text-white shrink-0"
                        style={{ backgroundColor: member.color }}
                      >
                        {member.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                          {member.name}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Peran: {member.roleLabel} · {memberTx.length} transaksi
                        </p>
                      </div>
                    </div>

                    {!isEditing && (
                      <button
                        type="button"
                        onClick={() => startEdit(member)}
                        aria-label={`Ubah profil ${member.name}`}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {isEditing ? (
                    <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                          Nama Tampilan
                        </label>
                        <input
                          type="text"
                          value={nameInput}
                          onChange={(e) => setNameInput(e.target.value)}
                          className="w-full min-h-[40px] px-3 py-1.5 text-sm bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                          Target Setoran Kas Bersama / Bulan (Rp)
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          placeholder="0"
                          value={targetInput}
                          onChange={(e) => setTargetInput(formatNumberInput(e.target.value))}
                          className="w-full min-h-[40px] px-3 py-1.5 text-sm font-mono tabular-nums bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl"
                        />
                      </div>
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => saveEdit(member.id)}
                          className="flex-1 min-h-[38px] inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Simpan
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingMemberId(null)}
                          className="min-h-[38px] px-3 inline-flex items-center justify-center text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-xl"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-5 space-y-3">
                      <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                        <div>
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            Pemasukan
                          </span>
                          <p className="mt-0.5 text-sm font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                            {formatIDR(memberIncome)}
                          </p>
                        </div>
                        <div>
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            Pengeluaran
                          </span>
                          <p className="mt-0.5 text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                            {formatIDR(memberExpense)}
                          </p>
                        </div>
                      </div>

                      {target > 0 && (
                        <div className="pt-2">
                          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                            <span>Setoran kas bersama</span>
                            <span className="font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-200">
                              {contributionRatio.toFixed(0)}%
                            </span>
                          </div>
                          <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-200"
                              style={{
                                width: `${contributionRatio}%`,
                                backgroundColor: member.color,
                              }}
                            />
                          </div>
                          <div className="mt-1 flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            <span>{formatIDR(sharedContribution)}</span>
                            <span>Target {formatIDR(target)}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {!isEditing && (
                  <button
                    type="button"
                    onClick={() => onFilterMemberHistory(member.id, 'all')}
                    className="mt-5 w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors"
                  >
                    Lihat Riwayat {member.roleLabel}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
