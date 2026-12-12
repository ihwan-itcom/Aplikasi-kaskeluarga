import { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Pencil,
  Plus,
  Smartphone,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { EWALLET_PROVIDERS } from '../constants/finance';
import type {
  EWalletAccount,
  EWalletProvider,
  FamilyMember,
  MemberId,
  WalletScope,
} from '../types/finance';
import {
  formatIDR,
  formatNumberInput,
  parseFormattedAmount,
} from '../utils/format';

interface EWalletsViewProps {
  ewallets: EWalletAccount[];
  members: FamilyMember[];
  onSaveEWallet: (
    payload: Omit<EWalletAccount, 'id' | 'updatedAt'>,
    existingId?: string,
  ) => void;
  onDeleteEWallet: (id: string) => void;
  onTopUpEWallet: (wallet: EWalletAccount, amount: number, recordTransaction: boolean) => void;
  onSpendFromEWallet: (wallet: EWalletAccount) => void;
}

export function EWalletsView({
  ewallets,
  members,
  onSaveEWallet,
  onDeleteEWallet,
  onTopUpEWallet,
  onSpendFromEWallet,
}: EWalletsViewProps) {
  const [ownerFilter, setOwnerFilter] = useState<MemberId | 'all'>('all');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState<EWalletAccount | null>(null);
  const [topUpTarget, setTopUpTarget] = useState<EWalletAccount | null>(null);
  const [topUpInput, setTopUpInput] = useState('');
  const [topUpRecordTx, setTopUpRecordTx] = useState(true);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Form states
  const [provider, setProvider] = useState<EWalletProvider>('GoPay');
  const [label, setLabel] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [balanceInput, setBalanceInput] = useState('');
  const [ownerId, setOwnerId] = useState<MemberId>('suami');
  const [scope, setScope] = useState<WalletScope>('bersama');
  const [formError, setFormError] = useState('');

  const memberMap = members.reduce<Record<string, FamilyMember>>((acc, m) => {
    acc[m.id] = m;
    return acc;
  }, {});

  const filteredWallets = ewallets.filter(
    (w) => ownerFilter === 'all' || w.ownerId === ownerFilter,
  );

  const totalBalance = filteredWallets.reduce((sum, w) => sum + w.balance, 0);
  const sharedBalance = filteredWallets
    .filter((w) => w.scope === 'bersama')
    .reduce((sum, w) => sum + w.balance, 0);
  const personalBalance = filteredWallets
    .filter((w) => w.scope === 'pribadi')
    .reduce((sum, w) => sum + w.balance, 0);

  const openAddForm = () => {
    setEditingWallet(null);
    setProvider('GoPay');
    setLabel('');
    setAccountNumber('');
    setBalanceInput('');
    setOwnerId('suami');
    setScope('bersama');
    setFormError('');
    setIsFormOpen(true);
  };

  const openEditForm = (wallet: EWalletAccount) => {
    setEditingWallet(wallet);
    setProvider(wallet.provider);
    setLabel(wallet.label);
    setAccountNumber(wallet.accountNumber);
    setBalanceInput(formatNumberInput(String(wallet.balance)));
    setOwnerId(wallet.ownerId);
    setScope(wallet.scope);
    setFormError('');
    setIsFormOpen(true);
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanLabel = label.trim() || `${provider} ${memberMap[ownerId]?.roleLabel ?? ''}`.trim();
    const balance = parseFormattedAmount(balanceInput);
    const providerColor =
      EWALLET_PROVIDERS.find((p) => p.id === provider)?.color ?? '#0F766E';

    onSaveEWallet(
      {
        provider,
        label: cleanLabel,
        accountNumber: accountNumber.trim(),
        balance,
        ownerId,
        scope,
        color: providerColor,
      },
      editingWallet?.id,
    );
    setIsFormOpen(false);
  };

  const handleConfirmTopUp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!topUpTarget) return;
    const amt = parseFormattedAmount(topUpInput);
    if (amt <= 0) return;
    onTopUpEWallet(topUpTarget, amt, topUpRecordTx);
    setTopUpTarget(null);
    setTopUpInput('');
  };

  return (
    <div className="space-y-6">
      {/* E-Wallet Summary Header */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Dompet Digital &amp; E-Wallet Keluarga
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Pantau saldo GoPay, OVO, DANA, ShopeePay, dan LinkAja secara terpusat.
            </p>
          </div>

          <button
            type="button"
            onClick={openAddForm}
            className="min-h-[40px] self-start sm:self-auto inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Tambah E-Wallet
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-5 pt-5 border-t border-slate-100 dark:border-slate-800">
          <div>
            <span className="text-xs text-slate-500 dark:text-slate-400">Total Saldo E-Wallet</span>
            <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {formatIDR(totalBalance)}
            </p>
          </div>
          <div>
            <span className="text-xs text-slate-500 dark:text-slate-400">E-Wallet Bersama</span>
            <p className="mt-1 text-xl font-bold font-mono tabular-nums text-teal-700 dark:text-teal-400">
              {formatIDR(sharedBalance)}
            </p>
          </div>
          <div>
            <span className="text-xs text-slate-500 dark:text-slate-400">E-Wallet Pribadi</span>
            <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {formatIDR(personalBalance)}
            </p>
          </div>
        </div>

        {/* Owner Filter Bar */}
        <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 mr-1">
            Pemilik:
          </span>
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => setOwnerFilter('all')}
              className={`min-h-[34px] px-3 py-1 text-xs font-semibold rounded-lg transition-colors ${
                ownerFilter === 'all'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Semua ({ewallets.length})
            </button>
            {members.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setOwnerFilter(m.id)}
                className={`min-h-[34px] px-3 py-1 text-xs font-semibold rounded-lg transition-colors ${
                  ownerFilter === m.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {m.roleLabel}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* E-Wallet Cards Grid */}
      {filteredWallets.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl py-12 px-6 text-center">
          <Wallet className="w-8 h-8 text-slate-400 mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            Belum ada akun E-Wallet pada filter ini
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4">
            Tambahkan akun GoPay, OVO, DANA, atau ShopeePay keluarga agar mudah dipantau.
          </p>
          <button
            type="button"
            onClick={openAddForm}
            className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl"
          >
            Tambah E-Wallet
          </button>
        </div>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredWallets.map((wallet) => {
            const owner = memberMap[wallet.ownerId];
            const isConfirming = confirmDeleteId === wallet.id;

            return (
              <div
                key={wallet.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-xs font-bold text-white shrink-0"
                      style={{ backgroundColor: wallet.color }}
                    >
                      <Smartphone className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                        {wallet.label}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                        {wallet.provider} · {owner?.name ?? 'Suami'} ·{' '}
                        {wallet.scope === 'bersama' ? 'Bersama' : 'Pribadi'}
                      </p>
                      {wallet.accountNumber && (
                        <p className="text-[11px] font-mono text-slate-400 dark:text-slate-500 mt-0.5">
                          {wallet.accountNumber}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {isConfirming ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteEWallet(wallet.id);
                            setConfirmDeleteId(null);
                          }}
                          className="min-h-[32px] px-2.5 py-1 text-xs font-semibold text-white bg-rose-600 rounded-lg"
                        >
                          Hapus
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[32px] px-2 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-lg"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditForm(wallet)}
                          aria-label={`Edit ${wallet.label}`}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-sky-600 dark:text-sky-400 bg-sky-50/70 dark:bg-sky-950/40 hover:bg-sky-100 dark:hover:bg-sky-900/60 transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(wallet.id)}
                          aria-label={`Hapus ${wallet.label}`}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-rose-600 dark:text-rose-400 bg-rose-50/70 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/60 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div>
                  <span className="text-xs text-slate-500 dark:text-slate-400">Saldo Tersedia</span>
                  <p className="mt-0.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {formatIDR(wallet.balance)}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setTopUpTarget(wallet);
                      setTopUpInput('');
                      setTopUpRecordTx(true);
                    }}
                    className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 rounded-xl transition-colors"
                  >
                    <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    Top Up Saldo
                  </button>
                  <button
                    type="button"
                    onClick={() => onSpendFromEWallet(wallet)}
                    className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-indigo-800 dark:text-indigo-200 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 rounded-xl transition-colors"
                  >
                    <ArrowUpRight className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                    Bayar / Keluar
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Add / Edit E-Wallet Modal */}
      {isFormOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsFormOpen(false);
          }}
        >
          <div className="w-full sm:max-w-md bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {editingWallet ? 'Edit Akun E-Wallet' : 'Tambah E-Wallet Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Penyedia E-Wallet
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {EWALLET_PROVIDERS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setProvider(p.id)}
                      className={`min-h-[40px] px-2.5 py-1.5 text-xs font-semibold rounded-xl border transition-colors ${
                        provider === p.id
                          ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/60 text-teal-900 dark:text-teal-200'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {p.id}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Nama Tampilan Dompet
                </label>
                <input
                  type="text"
                  placeholder={`Misal: ${provider} Keluarga`}
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Saldo Saat Ini (Rp)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="0"
                    value={balanceInput}
                    onChange={(e) => setBalanceInput(formatNumberInput(e.target.value))}
                    className="w-full min-h-[42px] px-3.5 py-2 text-sm font-bold font-mono tabular-nums bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    No. HP / ID (opsional)
                  </label>
                  <input
                    type="text"
                    placeholder="0812..."
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value)}
                    className="w-full min-h-[42px] px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Pemilik
                  </label>
                  <select
                    value={ownerId}
                    onChange={(e) => setOwnerId(e.target.value as MemberId)}
                    className="w-full min-h-[42px] px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl"
                  >
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Dompet
                  </label>
                  <select
                    value={scope}
                    onChange={(e) => setScope(e.target.value as WalletScope)}
                    className="w-full min-h-[42px] px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl"
                  >
                    <option value="bersama">Keuangan Bersama</option>
                    <option value="pribadi">Pribadi</option>
                  </select>
                </div>
              </div>

              {formError && (
                <p className="text-xs text-rose-700 dark:text-rose-300">{formError}</p>
              )}

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="flex-1 min-h-[44px] px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 rounded-xl"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-[1.5] min-h-[44px] px-4 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl"
                >
                  Simpan E-Wallet
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Top Up Modal */}
      {topUpTarget && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setTopUpTarget(null);
          }}
        >
          <div className="w-full sm:max-w-sm bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Top Up {topUpTarget.label}
              </h3>
              <button
                type="button"
                onClick={() => setTopUpTarget(null)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmTopUp} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Nominal Top Up (Rp)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoFocus
                  placeholder="100.000"
                  value={topUpInput}
                  onChange={(e) => setTopUpInput(formatNumberInput(e.target.value))}
                  className="w-full min-h-[46px] px-3.5 py-2 text-lg font-bold font-mono tabular-nums bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl"
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {[50000, 100000, 250000, 500000].map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setTopUpInput(formatNumberInput(String(val)))}
                      className="min-h-[32px] px-2.5 py-1 text-xs font-mono tabular-nums bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-lg"
                    >
                      {formatIDR(val)}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={topUpRecordTx}
                  onChange={(e) => setTopUpRecordTx(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-teal-700"
                />
                <span>Catat juga sebagai transaksi pemasukan / isi saldo di riwayat</span>
              </label>

              <div className="flex items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setTopUpTarget(null)}
                  className="flex-1 min-h-[44px] px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 rounded-xl"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-[1.4] min-h-[44px] px-4 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl"
                >
                  Tambah Saldo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
