import { useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Database,
  Download,
  FileSpreadsheet,
  FileUp,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type {
  BillReminder,
  BudgetMap,
  EWalletAccount,
  FamilyMember,
  GoogleSheetsConfig,
  Transaction,
} from '../types/finance';
import {
  exportFullBackupJSON,
  exportTransactionsToCSV,
  getTodayDateString,
  importFullBackupJSON,
  importTransactionsFromCSV,
  triggerFileDownload,
} from '../utils/format';
import { CloudBackupPanel } from './CloudBackupPanel';

interface BackupViewProps {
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
  onNotify: (tone: 'success' | 'error' | 'info', message: string) => void;
}

export function BackupView({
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
  onNotify,
}: BackupViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [confirmAction, setConfirmAction] = useState<'reset' | 'clear' | null>(null);

  const activeBudgetCount = Object.values(budgets).filter((v) => (v ?? 0) > 0).length;

  const handleExportCSV = () => {
    if (transactions.length === 0) {
      onNotify('info', 'Belum ada transaksi untuk diekspor ke CSV.');
      return;
    }
    const csv = exportTransactionsToCSV(transactions, members);
    triggerFileDownload(
      csv,
      `kaskeluarga-transaksi-${getTodayDateString()}.csv`,
      'text/csv;charset=utf-8;',
    );
    onNotify('success', `Berhasil mengekspor ${transactions.length} transaksi ke CSV.`);
  };

  const handleExportJSON = () => {
    const json = exportFullBackupJSON(transactions, budgets, members, bills, ewallets);
    triggerFileDownload(
      json,
      `kaskeluarga-cadangan-${getTodayDateString()}.json`,
      'application/json;charset=utf-8;',
    );
    onNotify('success', 'Cadangan lengkap JSON berhasil diunduh.');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const content = await file.text();
      const lower = file.name.toLowerCase();

      if (lower.endsWith('.json')) {
        const result = importFullBackupJSON(content);
        onImportData(
          result.transactions,
          result.budgets,
          result.members,
          result.bills,
          result.ewallets,
          importMode,
        );
        onNotify(
          'success',
          `Berhasil mengimpor ${result.transactions.length} transaksi dari JSON.`,
        );
      } else if (lower.endsWith('.csv')) {
        const importedTx = importTransactionsFromCSV(content);
        onImportData(importedTx, undefined, undefined, undefined, undefined, importMode);
        onNotify(
          'success',
          `Berhasil mengimpor ${importedTx.length} transaksi dari CSV.`,
        );
      } else {
        onNotify('error', 'Format file tidak didukung. Pilih file .csv atau .json.');
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Gagal membaca file impor.';
      onNotify('error', message);
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <CloudBackupPanel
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
        onNotify={onNotify}
      />

      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/70 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Penyimpanan Lokal Perangkat
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-2xl leading-relaxed">
              Seluruh transaksi, profil 3 anggota keluarga, pengingat tagihan, pengaturan anggaran,
              serta mode tampilan tersimpan otomatis di penyimpanan lokal browser (localStorage).
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums">
              <span>
                Transaksi: <strong className="text-slate-900 dark:text-slate-100">{transactions.length}</strong>
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
              <span>
                Tagihan: <strong className="text-slate-900 dark:text-slate-100">{bills.length}</strong>
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
              <span>
                Anggaran aktif: <strong className="text-slate-900 dark:text-slate-100">{activeBudgetCount}</strong>
              </span>
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Ekspor Data</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              Unduh laporan transaksi untuk Excel / Sheets (CSV) atau cadangan lengkap mencakup
              profil keluarga, tagihan, dan anggaran (JSON).
            </p>
          </div>

          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handleExportCSV}
              className="min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 rounded-xl transition-colors"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Ekspor CSV
            </button>

            <button
              type="button"
              onClick={handleExportJSON}
              className="min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl transition-colors"
            >
              <Download className="w-4 h-4" />
              Cadangan JSON
            </button>
          </div>
        </section>

        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Impor Data CSV / JSON
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              Pulihkan cadangan dari perangkat lain atau unggah daftar transaksi format CSV / JSON.
            </p>

            <div className="mt-4 grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
              <button
                type="button"
                onClick={() => setImportMode('merge')}
                className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                  importMode === 'merge'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Gabungkan Data
              </button>
              <button
                type="button"
                onClick={() => setImportMode('replace')}
                className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                  importMode === 'replace'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Ganti Semua Data
              </button>
            </div>
          </div>

          <div className="mt-4">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.json,text/csv,application/json"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-sky-800 dark:text-sky-200 bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 hover:bg-sky-100 dark:hover:bg-sky-900/60 rounded-xl transition-colors"
            >
              <FileUp className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              Pilih File CSV atau JSON
            </button>
          </div>
        </section>
      </div>

      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
          Pengaturan Data Awal
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Muat ulang data contoh atau kosongkan catatan agar dapat memulai dari nol.
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          {confirmAction === 'reset' ? (
            <div className="flex flex-wrap items-center gap-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                Ganti data saat ini dengan contoh awal?
              </span>
              <button
                type="button"
                onClick={() => {
                  onResetSampleData();
                  setConfirmAction(null);
                }}
                className="min-h-[34px] px-3 py-1 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
              >
                Ya, Muat Ulang
              </button>
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="min-h-[34px] px-3 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg"
              >
                Batal
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmAction('reset')}
              className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 hover:bg-amber-100 dark:hover:bg-amber-900/60 rounded-xl transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              Muat Data Contoh
            </button>
          )}

          {confirmAction === 'clear' ? (
            <div className="flex flex-wrap items-center gap-2 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 rounded-xl px-3.5 py-2">
              <span className="text-xs font-medium text-rose-800 dark:text-rose-200">
                Hapus permanen semua transaksi, tagihan, dan anggaran?
              </span>
              <button
                type="button"
                onClick={() => {
                  onClearAllData();
                  setConfirmAction(null);
                }}
                className="min-h-[34px] px-3 py-1 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg"
              >
                Ya, Kosongkan
              </button>
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="min-h-[34px] px-3 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-rose-100 dark:hover:bg-rose-900/50 rounded-lg"
              >
                Batal
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmAction('clear')}
              className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/60 rounded-xl transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Kosongkan Semua Data
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
