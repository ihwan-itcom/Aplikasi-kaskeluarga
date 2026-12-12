import { useEffect, useState } from 'react';
import { MessageSquarePlus, X } from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
  QUICK_AMOUNTS,
} from '../constants/finance';
import type {
  CategoryId,
  EWalletAccount,
  FamilyMember,
  MemberId,
  PaymentMethod,
  Transaction,
  TransactionType,
  WalletScope,
} from '../types/finance';
import {
  formatCompactIDR,
  formatIDR,
  formatNumberInput,
  getTodayDateString,
  parseFormattedAmount,
} from '../utils/format';
import { CategoryIcon } from './CategoryIcon';

interface TransactionModalProps {
  isOpen: boolean;
  editingTransaction: Transaction | null;
  members: FamilyMember[];
  ewallets: EWalletAccount[];
  defaultMemberId: MemberId;
  defaultScope: WalletScope;
  prefillEWallet?: EWalletAccount | null;
  onClose: () => void;
  onSave: (payload: Omit<Transaction, 'id' | 'createdAt'>, existingId?: string) => void;
  onSwitchToWhatsApp?: () => void;
}

export function TransactionModal({
  isOpen,
  editingTransaction,
  members,
  ewallets,
  defaultMemberId,
  defaultScope,
  prefillEWallet,
  onClose,
  onSave,
  onSwitchToWhatsApp,
}: TransactionModalProps) {
  const [type, setType] = useState<TransactionType>('expense');
  const [amountInput, setAmountInput] = useState('');
  const [date, setDate] = useState(getTodayDateString());
  const [category, setCategory] = useState<CategoryId>('makan');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('QRIS');
  const [memberId, setMemberId] = useState<MemberId>(defaultMemberId);
  const [scope, setScope] = useState<WalletScope>(defaultScope);
  const [ewalletId, setEwalletId] = useState<string>('');
  const [note, setNote] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;

    if (editingTransaction) {
      setType(editingTransaction.type);
      setAmountInput(formatNumberInput(String(editingTransaction.amount)));
      setDate(editingTransaction.date);
      setCategory(editingTransaction.category);
      setPaymentMethod(editingTransaction.paymentMethod);
      setMemberId(editingTransaction.memberId ?? 'suami');
      setScope(editingTransaction.scope ?? 'bersama');
      setEwalletId(editingTransaction.ewalletId ?? '');
      setNote(editingTransaction.note);
      setErrorMsg('');
    } else if (prefillEWallet) {
      setType('expense');
      setAmountInput('');
      setDate(getTodayDateString());
      setCategory('makan');
      setPaymentMethod('E-Wallet');
      setMemberId(prefillEWallet.ownerId);
      setScope(prefillEWallet.scope);
      setEwalletId(prefillEWallet.id);
      setNote(`Pembayaran via ${prefillEWallet.label}`);
      setErrorMsg('');
    } else {
      setType('expense');
      setAmountInput('');
      setDate(getTodayDateString());
      setCategory('makan');
      setPaymentMethod('QRIS');
      setMemberId(defaultMemberId);
      setScope(defaultScope);
      setEwalletId('');
      setNote('');
      setErrorMsg('');
    }
  }, [isOpen, editingTransaction, defaultMemberId, defaultScope, prefillEWallet]);

  if (!isOpen) return null;

  const activeCategories = type === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
  const showEwalletSelect =
    ewallets.length > 0 && (paymentMethod === 'E-Wallet' || paymentMethod === 'QRIS');

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    const list = nextType === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
    if (!list.some((c) => c.id === category)) {
      setCategory(list[0].id);
    }
  };

  const handleQuickAmount = (val: number) => {
    const current = parseFormattedAmount(amountInput);
    const next = current > 0 ? current + val : val;
    setAmountInput(formatNumberInput(String(next)));
    setErrorMsg('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = parseFormattedAmount(amountInput);
    if (numericAmount <= 0) {
      setErrorMsg('Masukkan nominal transaksi lebih dari Rp 0.');
      return;
    }
    if (!date) {
      setErrorMsg('Pilih tanggal transaksi.');
      return;
    }

    onSave(
      {
        type,
        amount: numericAmount,
        date,
        category,
        paymentMethod,
        memberId,
        scope,
        ewalletId: showEwalletSelect && ewalletId ? ewalletId : undefined,
        note: note.trim(),
        source: editingTransaction?.source ?? (prefillEWallet ? 'ewallet' : 'manual'),
      },
      editingTransaction?.id,
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-lg bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="sm:hidden w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-3 shrink-0" />

        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <h2 id="tx-modal-title" className="text-base font-bold text-slate-900 dark:text-slate-100">
            {editingTransaction ? 'Edit Transaksi' : 'Catat Transaksi Cepat'}
          </h2>
          <div className="flex items-center gap-1.5">
            {!editingTransaction && onSwitchToWhatsApp && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSwitchToWhatsApp();
                }}
                className="min-h-[36px] inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 rounded-lg transition-colors"
              >
                <MessageSquarePlus className="w-3.5 h-3.5" />
                Input WA
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup formulir transaksi"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-5 py-4 space-y-5">
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => handleTypeChange('expense')}
              className={`min-h-[42px] rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
                type === 'expense'
                  ? 'bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Pengeluaran
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange('income')}
              className={`min-h-[42px] rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
                type === 'income'
                  ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Pemasukan
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Anggota Keluarga
              </span>
              <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
                {members.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMemberId(m.id)}
                    className={`min-h-[36px] px-2 py-1 text-xs font-semibold rounded-lg truncate transition-colors ${
                      memberId === m.id
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {m.roleLabel}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Pengelolaan Dompet
              </span>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
                <button
                  type="button"
                  onClick={() => setScope('bersama')}
                  className={`min-h-[36px] px-2 py-1 text-xs font-semibold rounded-lg transition-colors ${
                    scope === 'bersama'
                      ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-400 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Bersama
                </button>
                <button
                  type="button"
                  onClick={() => setScope('pribadi')}
                  className={`min-h-[36px] px-2 py-1 text-xs font-semibold rounded-lg transition-colors ${
                    scope === 'pribadi'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Pribadi
                </button>
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="tx-amount" className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Nominal (IDR)
            </label>
            <div className="relative flex items-center">
              <span className="absolute left-3.5 text-base font-semibold text-slate-400 select-none">
                Rp
              </span>
              <input
                id="tx-amount"
                type="text"
                inputMode="numeric"
                autoFocus
                placeholder="0"
                value={amountInput}
                onChange={(e) => {
                  setAmountInput(formatNumberInput(e.target.value));
                  setErrorMsg('');
                }}
                className="w-full min-h-[48px] pl-11 pr-4 py-2.5 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
              />
            </div>

            <div className="flex flex-wrap gap-1.5 mt-2">
              {QUICK_AMOUNTS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => handleQuickAmount(amt)}
                  className="min-h-[34px] px-2.5 py-1 text-xs font-medium font-mono tabular-nums text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap"
                >
                  +{formatCompactIDR(amt).replace('Rp ', '')}
                </button>
              ))}
              {amountInput && (
                <button
                  type="button"
                  onClick={() => setAmountInput('')}
                  className="min-h-[34px] px-2.5 py-1 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
              Kategori
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {activeCategories.map((cat) => {
                const selected = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className={`min-h-[44px] flex items-center gap-2 px-3 py-2 rounded-xl border text-left text-xs font-medium transition-colors ${
                      selected
                        ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/60 text-teal-900 dark:text-teal-200 font-semibold'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span
                      className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: selected ? cat.color : '#64748B22',
                        color: selected ? '#FFFFFF' : '#64748B',
                      }}
                    >
                      <CategoryIcon categoryId={cat.id} className="w-3.5 h-3.5" />
                    </span>
                    <span className="truncate">{cat.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="tx-date" className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Tanggal
              </label>
              <input
                id="tx-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-teal-600"
              />
            </div>

            <div>
              <label htmlFor="tx-method" className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Metode Bayar
              </label>
              <select
                id="tx-method"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full min-h-[44px] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-teal-600"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {showEwalletSelect && (
            <div>
              <label htmlFor="tx-ewallet" className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Hubungkan Saldo E-Wallet (opsional)
              </label>
              <select
                id="tx-ewallet"
                value={ewalletId}
                onChange={(e) => setEwalletId(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-teal-600"
              >
                <option value="">Jangan potong saldo E-Wallet</option>
                {ewallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.label} ({formatIDR(w.balance)})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label htmlFor="tx-note" className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Catatan (opsional)
            </label>
            <input
              id="tx-note"
              type="text"
              maxLength={120}
              placeholder="Contoh: Belanja sayur, bayar listrik, atau uang saku"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-teal-600"
            />
          </div>

          {errorMsg && (
            <p role="alert" className="text-xs font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 rounded-lg px-3 py-2">
              {errorMsg}
            </p>
          )}

          <div className="flex items-center gap-3 pt-2 pb-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[46px] px-4 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              className="flex-[1.5] min-h-[46px] px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl transition-colors"
            >
              {editingTransaction ? 'Simpan Perubahan' : 'Simpan Transaksi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
