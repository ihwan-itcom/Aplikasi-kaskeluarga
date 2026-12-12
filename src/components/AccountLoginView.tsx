import { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  KeyRound,
  Lock,
  LogOut,
  Pencil,
  ShieldCheck,
  Smartphone,
  Terminal,
  UserCheck,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { AccountId, UserAccount } from '../types/finance';
import { generateSaltHex, hashPinWithSalt } from '../utils/auth';

interface AccountLoginViewProps {
  accounts: UserAccount[];
  activeAccountId: AccountId;
  onSwitchAccount: (accountId: AccountId) => void;
  onLockToLoginScreen: () => void;
  onUpdateAccount: (accountId: AccountId, patch: Partial<UserAccount>) => void;
  onNotify: (tone: 'success' | 'error' | 'info', message: string) => void;
}

const APK_BUILD_STEPS = `npm install
npm run build
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
npx cap sync android
cd android && ./gradlew assembleDebug`;

export function AccountLoginView({
  accounts,
  activeAccountId,
  onSwitchAccount,
  onLockToLoginScreen,
  onUpdateAccount,
  onNotify,
}: AccountLoginViewProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [editingAccountId, setEditingAccountId] = useState<AccountId | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [usernameInput, setUsernameInput] = useState('');
  const [pinAccountId, setPinAccountId] = useState<AccountId | null>(null);
  const [newPin, setNewPin] = useState('');
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [copiedApkCmd, setCopiedApkCmd] = useState(false);

  const activeAccount = accounts.find((a) => a.id === activeAccountId) ?? accounts[0];

  const startEditAccount = (acc: UserAccount) => {
    setEditingAccountId(acc.id);
    setNameInput(acc.displayName);
    setUsernameInput(acc.username);
  };

  const saveEditAccount = (accId: AccountId) => {
    const cleanName = nameInput.trim();
    const cleanUser = usernameInput.trim().toLowerCase().replace(/\s+/g, '');
    if (!cleanName || !cleanUser) return;
    onUpdateAccount(accId, {
      displayName: cleanName,
      username: cleanUser,
    });
    setEditingAccountId(null);
    onNotify('success', 'Profil akun login diperbarui.');
  };

  const handleSavePin = async (accId: AccountId) => {
    if (newPin.trim().length < 4) {
      onNotify('error', 'PIN minimal 4 karakter atau angka.');
      return;
    }
    const salt = generateSaltHex();
    const hash = await hashPinWithSalt(newPin.trim(), salt);
    onUpdateAccount(accId, { pinSalt: salt, pinHash: hash });
    setPinAccountId(null);
    setNewPin('');
    onNotify('success', 'PIN keamanan akun berhasil diaktifkan.');
  };

  const handleRemovePin = (accId: AccountId) => {
    onUpdateAccount(accId, { pinSalt: null, pinHash: null });
    onNotify('info', 'Kunci PIN akun dinonaktifkan.');
  };

  const handleCopyApkCommands = async () => {
    try {
      await navigator.clipboard.writeText(APK_BUILD_STEPS);
      setCopiedApkCmd(true);
      onNotify('success', 'Perintah build APK Android disalin.');
      window.setTimeout(() => setCopiedApkCmd(false), 2500);
    } catch {
      onNotify('error', 'Gagal menyalin ke clipboard.');
    }
  };

  const handleInstallAndroidPWA = async () => {
    const ok = await install();
    if (ok) {
      onNotify('success', 'KasKeluarga berhasil dipasang ke layar utama perangkat!');
    }
  };

  return (
    <div className="space-y-6">
      {/* Active Session Card */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div
              className="w-12 h-12 rounded-2xl flex items-center justify-center text-sm font-bold text-white shrink-0"
              style={{ backgroundColor: activeAccount.color }}
            >
              {activeAccount.displayName.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <span className="text-xs font-medium text-teal-700 dark:text-teal-400">
                Sedang Masuk
              </span>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {activeAccount.displayName}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                @{activeAccount.username} · {activeAccount.roleTitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onLockToLoginScreen}
            className="min-h-[42px] self-start sm:self-auto inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/60 border border-rose-200 dark:border-rose-800 rounded-xl transition-colors whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            Keluar / Layar Login
          </button>
        </div>
      </section>

      {/* 2 Login Accounts Management */}
      <section className="space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Manajemen 2 Akun Login Keluarga
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Ganti akun aktif antara Suami dan Istri, ubah nama akun, atau pasang PIN keamanan.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {accounts.map((acc) => {
            const isActive = acc.id === activeAccountId;
            const hasPin = Boolean(acc.pinHash && acc.pinSalt);
            const isEditing = editingAccountId === acc.id;
            const isSettingPin = pinAccountId === acc.id;

            return (
              <div
                key={acc.id}
                className={`bg-white dark:bg-slate-900 border rounded-2xl p-5 flex flex-col justify-between gap-4 ${
                  isActive
                    ? 'border-teal-500 dark:border-teal-600'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0"
                        style={{ backgroundColor: acc.color }}
                      >
                        {acc.displayName.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                          {acc.displayName}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          @{acc.username} · {acc.roleTitle}
                        </p>
                      </div>
                    </div>

                    {!isEditing && (
                      <button
                        type="button"
                        onClick={() => startEditAccount(acc)}
                        aria-label={`Edit akun ${acc.displayName}`}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {isEditing && (
                    <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                          Nama Tampilan Akun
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
                          Username Login
                        </label>
                        <input
                          type="text"
                          value={usernameInput}
                          onChange={(e) => setUsernameInput(e.target.value)}
                          className="w-full min-h-[40px] px-3 py-1.5 text-sm bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => saveEditAccount(acc.id)}
                          className="flex-1 min-h-[38px] inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-white bg-teal-700 rounded-xl"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Simpan
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingAccountId(null)}
                          className="min-h-[38px] px-3 text-xs text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-xl"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}

                  {isSettingPin && (
                    <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                        PIN / Kata Sandi Baru (min. 4 karakter)
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="password"
                          autoFocus
                          placeholder="Masukkan PIN baru..."
                          value={newPin}
                          onChange={(e) => setNewPin(e.target.value)}
                          className="flex-1 min-h-[40px] px-3 py-1.5 text-sm bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl"
                        />
                        <button
                          type="button"
                          onClick={() => handleSavePin(acc.id)}
                          className="min-h-[40px] px-3 text-xs font-semibold text-white bg-teal-700 rounded-xl"
                        >
                          Simpan
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPinAccountId(null);
                            setNewPin('');
                          }}
                          className="min-h-[40px] px-2.5 text-xs text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-xl"
                        >
                          Batal
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="mt-4 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      {hasPin ? (
                        <>
                          <Lock className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                          <span className="text-teal-700 dark:text-teal-400 font-semibold">
                            PIN Keamanan Aktif
                          </span>
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>Tanpa PIN</span>
                        </>
                      )}
                    </span>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setPinAccountId(acc.id);
                          setNewPin('');
                        }}
                        className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-200 hover:underline"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        {hasPin ? 'Ubah PIN' : 'Pasang PIN'}
                      </button>
                      {hasPin && (
                        <button
                          type="button"
                          onClick={() => handleRemovePin(acc.id)}
                          className="font-medium text-rose-700 dark:text-rose-400 hover:underline"
                        >
                          Hapus
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                  {isActive ? (
                    <span className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 rounded-xl">
                      <UserCheck className="w-4 h-4" />
                      Akun Aktif Saat Ini
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onSwitchAccount(acc.id)}
                      className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 dark:hover:bg-slate-600 rounded-xl transition-colors"
                    >
                      Beralih ke {acc.displayName}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Android App (PWA Direct Install + Capacitor APK Packaging) */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Aplikasi Android (PWA &amp; Build APK)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-2xl leading-relaxed">
                KasKeluarga sudah dilengkapi manifest PWA dan service worker offline sehingga bisa
                langsung diinstal di HP Android lewat Chrome seperti aplikasi native. Untuk paket
                file <strong>.apk</strong>, konfigurasi Capacitor (<code>capacitor.config.json</code>)
                sudah siap dikompilasi dengan Android Studio.
              </p>
            </div>
          </div>

          <div className="shrink-0">
            {isInstalled ? (
              <span className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 rounded-xl">
                <Check className="w-4 h-4" />
                Terpasang di Perangkat
              </span>
            ) : isInstallable ? (
              <button
                type="button"
                onClick={handleInstallAndroidPWA}
                className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl transition-colors whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                Install Aplikasi Android
              </button>
            ) : isIOS ? (
              <button
                type="button"
                onClick={() => setShowIOSGuide((s) => !s)}
                className="min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 rounded-xl"
              >
                Cara Install di iPhone
              </button>
            ) : (
              <span className="inline-block text-xs text-slate-500 dark:text-slate-400">
                Buka di Chrome HP untuk tombol Install otomatis
              </span>
            )}
          </div>
        </div>

        {showIOSGuide && (
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 space-y-1">
            <p className="font-semibold text-slate-900 dark:text-slate-100">
              Pasang di iPhone / iPad (Safari):
            </p>
            <p>1. Ketuk tombol Bagikan (Share) di bar bawah Safari.</p>
            <p>2. Pilih &ldquo;Tambahkan ke Layar Utama&rdquo; (Add to Home Screen).</p>
          </div>
        )}

        {/* Capacitor APK Build Commands */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
              <Terminal className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              <span>Cara Kompilasi File .APK (Capacitor + Android Studio)</span>
            </div>
            <button
              type="button"
              onClick={handleCopyApkCommands}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/60 hover:bg-teal-100 dark:hover:bg-teal-900/60 rounded-lg transition-colors"
            >
              {copiedApkCmd ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedApkCmd ? 'Disalin' : 'Salin Perintah'}
            </button>
          </div>

          <pre className="p-3.5 rounded-xl bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed">
            {APK_BUILD_STEPS}
          </pre>

          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Hasil file APK debug akan tersimpan di{' '}
            <code>android/app/build/outputs/apk/debug/app-debug.apk</code> setelah dijalankan di
            komputer yang memiliki Java JDK &amp; Android SDK.
          </p>
        </div>
      </section>
    </div>
  );
}
