import { useState } from 'react';
import {
  CheckCircle2,
  KeyRound,
  Lock,
  LogIn,
  ShieldCheck,
  Smartphone,
  UserCheck,
} from 'lucide-react';
import type { AccountId, UserAccount } from '../types/finance';
import { generateSaltHex, hashPinWithSalt, verifyPinWithSalt } from '../utils/auth';

interface LoginScreenProps {
  accounts: UserAccount[];
  initialAccountId: AccountId;
  onLoginSuccess: (accountId: AccountId) => void;
  onUpdateAccount: (accountId: AccountId, patch: Partial<UserAccount>) => void;
}

export function LoginScreen({
  accounts,
  initialAccountId,
  onLoginSuccess,
  onUpdateAccount,
}: LoginScreenProps) {
  const [selectedId, setSelectedId] = useState<AccountId>(initialAccountId);
  const [pinInput, setPinInput] = useState('');
  const [newPinInput, setNewPinInput] = useState('');
  const [setupMode, setSetupMode] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  const selectedAccount = accounts.find((a) => a.id === selectedId) ?? accounts[0];
  const hasPin = Boolean(selectedAccount?.pinHash && selectedAccount?.pinSalt);

  const handleSelectAccount = (id: AccountId) => {
    setSelectedId(id);
    setPinInput('');
    setNewPinInput('');
    setSetupMode(false);
    setErrorMsg('');
  };

  const handleSubmitLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAccount) return;
    setErrorMsg('');

    if (hasPin) {
      if (!pinInput.trim()) {
        setErrorMsg('Masukkan PIN atau kata sandi akun Anda.');
        return;
      }
      setIsBusy(true);
      try {
        const valid = await verifyPinWithSalt(
          pinInput.trim(),
          selectedAccount.pinSalt,
          selectedAccount.pinHash,
        );
        if (!valid) {
          setErrorMsg('PIN yang dimasukkan tidak cocok. Coba lagi.');
          return;
        }
        onLoginSuccess(selectedAccount.id);
      } finally {
        setIsBusy(false);
      }
    } else if (setupMode) {
      if (newPinInput.trim().length < 4) {
        setErrorMsg('PIN minimal 4 karakter.');
        return;
      }
      setIsBusy(true);
      try {
        const salt = generateSaltHex();
        const hash = await hashPinWithSalt(newPinInput.trim(), salt);
        onUpdateAccount(selectedAccount.id, { pinSalt: salt, pinHash: hash });
        onLoginSuccess(selectedAccount.id);
      } finally {
        setIsBusy(false);
      }
    } else {
      onLoginSuccess(selectedAccount.id);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
        <div className="text-center space-y-1.5">
          <div className="w-12 h-12 rounded-2xl bg-teal-700 text-white flex items-center justify-center mx-auto mb-3">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold tracking-tight">
            Masuk ke Kas<span className="text-teal-700 dark:text-teal-400">Keluarga</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Pilih salah satu dari 2 akun pengelola keuangan keluarga
          </p>
        </div>

        {/* 2 Account Cards */}
        <div className="grid grid-cols-2 gap-3">
          {accounts.map((acc) => {
            const active = acc.id === selectedId;
            const accHasPin = Boolean(acc.pinHash);
            return (
              <button
                key={acc.id}
                type="button"
                onClick={() => handleSelectAccount(acc.id)}
                className={`p-3.5 rounded-2xl border text-left transition-colors space-y-2 ${
                  active
                    ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/50'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white"
                    style={{ backgroundColor: acc.color }}
                  >
                    {acc.displayName.slice(0, 2).toUpperCase()}
                  </span>
                  {accHasPin ? (
                    <Lock className="w-3.5 h-3.5 text-slate-400" />
                  ) : (
                    <UserCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  )}
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                    {acc.displayName}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    @{acc.username} · {acc.roleTitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Login Form */}
        <form onSubmit={handleSubmitLogin} className="space-y-4">
          {hasPin ? (
            <div>
              <label
                htmlFor="login-pin"
                className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5"
              >
                PIN / Kata Sandi ({selectedAccount.displayName})
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-pin"
                  type="password"
                  autoFocus
                  placeholder="Masukkan PIN akun..."
                  value={pinInput}
                  onChange={(e) => {
                    setPinInput(e.target.value);
                    setErrorMsg('');
                  }}
                  className="w-full min-h-[46px] pl-10 pr-4 py-2 text-sm bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-teal-600"
                />
              </div>
            </div>
          ) : setupMode ? (
            <div>
              <label
                htmlFor="setup-pin"
                className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Buat PIN Baru untuk {selectedAccount.displayName} (min. 4 karakter)
              </label>
              <input
                id="setup-pin"
                type="password"
                autoFocus
                placeholder="Contoh: 4-6 digit angka"
                value={newPinInput}
                onChange={(e) => {
                  setNewPinInput(e.target.value);
                  setErrorMsg('');
                }}
                className="w-full min-h-[46px] px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-teal-600"
              />
            </div>
          ) : (
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 space-y-2">
              <p className="flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-100">
                <CheckCircle2 className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                Akun ini belum dikunci PIN
              </p>
              <p>
                Anda bisa langsung masuk atau membuat PIN keamanan pribadi terlebih dahulu.
              </p>
              <button
                type="button"
                onClick={() => setSetupMode(true)}
                className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline"
              >
                + Buat PIN untuk akun ini
              </button>
            </div>
          )}

          {errorMsg && (
            <p
              role="alert"
              className="text-xs font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 rounded-xl px-3 py-2"
            >
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={isBusy}
            className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl transition-colors disabled:opacity-50"
          >
            <LogIn className="w-4 h-4" />
            {setupMode
              ? 'Simpan PIN & Masuk'
              : `Masuk sebagai ${selectedAccount.displayName}`}
          </button>

          {setupMode && (
            <button
              type="button"
              onClick={() => setSetupMode(false)}
              className="w-full text-xs font-medium text-slate-500 dark:text-slate-400 hover:underline"
            >
              Batal buat PIN, masuk langsung
            </button>
          )}
        </form>

        <p className="text-[11px] text-center text-slate-400 dark:text-slate-500 flex items-center justify-center gap-1.5">
          <Smartphone className="w-3.5 h-3.5" />
          Data tersimpan aman di penyimpanan lokal perangkat
        </p>
      </div>
    </div>
  );
}
