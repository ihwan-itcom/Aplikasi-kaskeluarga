import { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  Check,
  Cloud,
  CloudUpload,
  ExternalLink,
  FileSpreadsheet,
  FolderSync,
  LogOut,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  getGoogleAccessToken,
  invalidateGoogleAccessToken,
} from '../services/googleAuth';
import {
  createKasKeluargaSpreadsheet,
  deleteDriveBackup,
  downloadDriveBackup,
  extractSpreadsheetId,
  fetchSpreadsheetMetadata,
  GoogleWorkspaceError,
  listDriveBackups,
  listUserSpreadsheets,
  safeGoogleHttpsUrl,
  syncFullReportToSpreadsheet,
  uploadDriveBackup,
} from '../services/googleWorkspace';
import type {
  BillReminder,
  BudgetMap,
  DriveBackupFile,
  EWalletAccount,
  FamilyMember,
  GoogleSheetsConfig,
  SpreadsheetOption,
  Transaction,
} from '../types/finance';
import {
  exportFullBackupJSON,
  getTodayDateString,
  importFullBackupJSON,
} from '../utils/format';
import { GoogleSignInButton } from './GoogleSignInButton';

interface CloudBackupPanelProps {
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
  onNotify: (tone: 'success' | 'error' | 'info', message: string) => void;
}

type PendingConfirmAction =
  | { kind: 'overwrite_drive'; file: DriveBackupFile }
  | { kind: 'restore_drive'; file: DriveBackupFile; mode: 'merge' | 'replace' }
  | { kind: 'delete_drive'; file: DriveBackupFile }
  | { kind: 'sync_sheets'; spreadsheetId: string; spreadsheetTitle: string };

function formatFileSize(bytes?: number): string {
  if (!bytes || !Number.isFinite(bytes)) return '-';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatCloudTime(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(dt);
}

export function CloudBackupPanel({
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
  onNotify,
}: CloudBackupPanelProps) {
  const [driveFiles, setDriveFiles] = useState<DriveBackupFile[]>([]);
  const [sheetOptions, setSheetOptions] = useState<SpreadsheetOption[]>([]);
  const [isLoadingDrive, setIsLoadingDrive] = useState(false);
  const [isUploadingDrive, setIsUploadingDrive] = useState(false);
  const [isWorkingSheets, setIsWorkingSheets] = useState(false);
  const [manualSheetInput, setManualSheetInput] = useState('');
  const [restoreMode, setRestoreMode] = useState<'merge' | 'replace'>('merge');
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmAction | null>(null);
  const [isExecutingConfirm, setIsExecutingConfirm] = useState(false);

  const handleWorkspaceError = useCallback(
    (err: unknown, fallbackMsg: string) => {
      if (err instanceof GoogleWorkspaceError && err.status === 401) {
        invalidateGoogleAccessToken();
        onRequireGoogleReauth();
        onNotify('error', 'Sesi Google berakhir. Silakan Sign in with Google kembali.');
        return;
      }
      const msg = err instanceof Error ? err.message : fallbackMsg;
      onNotify('error', msg);
    },
    [onNotify, onRequireGoogleReauth],
  );

  const refreshGoogleResources = useCallback(async () => {
    const token = getGoogleAccessToken();
    if (!token) return;
    setIsLoadingDrive(true);
    try {
      const [files, sheets] = await Promise.all([
        listDriveBackups(token),
        listUserSpreadsheets(token),
      ]);
      setDriveFiles(files);
      setSheetOptions(sheets);
    } catch (err) {
      handleWorkspaceError(err, 'Gagal memuat daftar file Google Drive & Sheets.');
    } finally {
      setIsLoadingDrive(false);
    }
  }, [handleWorkspaceError]);

  useEffect(() => {
    if (!needsGoogleAuth && googleUser) {
      refreshGoogleResources();
    } else {
      setDriveFiles([]);
      setSheetOptions([]);
    }
  }, [needsGoogleAuth, googleUser, refreshGoogleResources]);

  const handleCreateNewDriveBackup = async () => {
    const token = getGoogleAccessToken();
    if (!token) {
      onRequireGoogleReauth();
      onNotify('info', 'Silakan masuk dengan Google terlebih dahulu.');
      return;
    }

    setIsUploadingDrive(true);
    try {
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, '0')}${String(
        now.getMinutes(),
      ).padStart(2, '0')}`;
      const fileName = `kaskeluarga-cadangan-${getTodayDateString()}-${hhmm}.json`;
      const json = exportFullBackupJSON(transactions, budgets, members, bills, ewallets);
      await uploadDriveBackup(token, json, fileName);
      onNotify('success', `Cadangan "${fileName}" berhasil diunggah ke Google Drive.`);
      await refreshGoogleResources();
    } catch (err) {
      handleWorkspaceError(err, 'Gagal mengunggah cadangan ke Google Drive.');
    } finally {
      setIsUploadingDrive(false);
    }
  };

  const handleCreateNewSpreadsheet = async () => {
    const token = getGoogleAccessToken();
    if (!token) {
      onRequireGoogleReauth();
      onNotify('info', 'Silakan masuk dengan Google terlebih dahulu.');
      return;
    }

    setIsWorkingSheets(true);
    try {
      const title = `Laporan Keuangan KasKeluarga (${getTodayDateString()})`;
      const created = await createKasKeluargaSpreadsheet(token, title);
      await syncFullReportToSpreadsheet(token, created.spreadsheetId, {
        transactions,
        budgets,
        members,
        bills,
        ewallets,
      });

      onUpdateSheetsConfig({
        spreadsheetId: created.spreadsheetId,
        spreadsheetTitle: created.title,
        spreadsheetUrl: created.spreadsheetUrl,
        autoLogTransactions: true,
        lastSyncedAt: new Date().toISOString(),
      });
      onNotify(
        'success',
        `Spreadsheet "${created.title}" berhasil dibuat & disinkronkan. Catat otomatis diaktifkan.`,
      );
      await refreshGoogleResources();
    } catch (err) {
      handleWorkspaceError(err, 'Gagal membuat Google Spreadsheet baru.');
    } finally {
      setIsWorkingSheets(false);
    }
  };

  const handleConnectSpreadsheet = async (rawIdOrUrl: string) => {
    const token = getGoogleAccessToken();
    if (!token) {
      onRequireGoogleReauth();
      onNotify('info', 'Silakan masuk dengan Google terlebih dahulu.');
      return;
    }
    const id = extractSpreadsheetId(rawIdOrUrl);
    if (!id) {
      onNotify('error', 'ID atau tautan Google Sheets tidak valid.');
      return;
    }

    setIsWorkingSheets(true);
    try {
      const meta = await fetchSpreadsheetMetadata(token, id);
      onUpdateSheetsConfig({
        spreadsheetId: meta.spreadsheetId,
        spreadsheetTitle: meta.title,
        spreadsheetUrl: meta.spreadsheetUrl,
        autoLogTransactions: sheetsConfig?.autoLogTransactions ?? false,
        lastSyncedAt: sheetsConfig?.lastSyncedAt,
      });
      setManualSheetInput('');
      onNotify('success', `Terhubung ke Google Sheets "${meta.title}".`);
    } catch (err) {
      handleWorkspaceError(err, 'Tidak dapat membuka Google Sheets tersebut.');
    } finally {
      setIsWorkingSheets(false);
    }
  };

  const executeConfirmedAction = async () => {
    if (!pendingConfirm) return;
    const token = getGoogleAccessToken();
    if (!token) {
      setPendingConfirm(null);
      onRequireGoogleReauth();
      onNotify('info', 'Sesi Google dibutuhkan. Silakan masuk ulang.');
      return;
    }

    setIsExecutingConfirm(true);
    try {
      if (pendingConfirm.kind === 'overwrite_drive') {
        const json = exportFullBackupJSON(transactions, budgets, members, bills, ewallets);
        await uploadDriveBackup(
          token,
          json,
          pendingConfirm.file.name,
          pendingConfirm.file.id,
        );
        onNotify(
          'success',
          `Cadangan "${pendingConfirm.file.name}" di Google Drive berhasil diperbarui.`,
        );
        await refreshGoogleResources();
      } else if (pendingConfirm.kind === 'restore_drive') {
        const content = await downloadDriveBackup(token, pendingConfirm.file.id);
        const parsed = importFullBackupJSON(content);
        onImportData(
          parsed.transactions,
          parsed.budgets,
          parsed.members,
          parsed.bills,
          parsed.ewallets,
          pendingConfirm.mode,
        );
        onNotify(
          'success',
          `Berhasil memulihkan ${parsed.transactions.length} transaksi dari "${pendingConfirm.file.name}".`,
        );
      } else if (pendingConfirm.kind === 'delete_drive') {
        await deleteDriveBackup(token, pendingConfirm.file.id);
        onNotify(
          'info',
          `File "${pendingConfirm.file.name}" dihapus dari Google Drive.`,
        );
        await refreshGoogleResources();
      } else if (pendingConfirm.kind === 'sync_sheets') {
        const res = await syncFullReportToSpreadsheet(
          token,
          pendingConfirm.spreadsheetId,
          {
            transactions,
            budgets,
            members,
            bills,
            ewallets,
          },
        );
        if (sheetsConfig) {
          onUpdateSheetsConfig({
            ...sheetsConfig,
            spreadsheetTitle: res.title,
            spreadsheetUrl: res.spreadsheetUrl,
            lastSyncedAt: new Date().toISOString(),
          });
        }
        onNotify(
          'success',
          `Laporan lengkap berhasil dicadangkan ke Google Sheets "${res.title}".`,
        );
      }
      setPendingConfirm(null);
    } catch (err) {
      handleWorkspaceError(err, 'Gagal menjalankan aksi Google Workspace.');
    } finally {
      setIsExecutingConfirm(false);
    }
  };

  const isConnected = !needsGoogleAuth && Boolean(googleUser);
  const safeSheetHref = safeGoogleHttpsUrl(sheetsConfig?.spreadsheetUrl);

  return (
    <section className="space-y-6">
      {/* Cloud Account Connection Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-sky-50 dark:bg-sky-950/70 text-sky-700 dark:text-sky-300 flex items-center justify-center shrink-0">
              <Cloud className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Cadangan Cloud Google Drive &amp; Laporan Google Sheets
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-2xl leading-relaxed">
                Simpan cadangan file JSON penuh di Google Drive dan catat laporan keuangan
                keluarga secara otomatis ke Google Sheets dengan izin akun Google Anda.
              </p>
              {isConnected && googleUser && (
                <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                    <Check className="w-3.5 h-3.5" />
                    Terhubung sebagai {googleUser.displayName || googleUser.email}
                  </span>
                  {googleUser.email && (
                    <span className="text-slate-500 dark:text-slate-400">
                      ({googleUser.email})
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="shrink-0 flex flex-wrap items-center gap-2">
            {isConnected ? (
              <>
                <button
                  type="button"
                  onClick={refreshGoogleResources}
                  disabled={isLoadingDrive}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${isLoadingDrive ? 'animate-spin' : ''}`}
                  />
                  Muat Ulang
                </button>
                <button
                  type="button"
                  onClick={onGoogleSignOut}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/60 rounded-xl transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Putuskan Google
                </button>
              </>
            ) : (
              <GoogleSignInButton
                onClick={onGoogleSignIn}
                disabled={isGoogleSigningIn}
                label={isGoogleSigningIn ? 'Menghubungkan...' : 'Sign in with Google'}
              />
            )}
          </div>
        </div>
      </div>

      {isConnected && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          {/* Google Drive Cloud Backup Card */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Backup Cloud Google Drive
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Tersimpan di folder <strong>KasKeluarga Backups</strong> pada Google Drive Anda.
                </p>
              </div>
              <button
                type="button"
                onClick={handleCreateNewDriveBackup}
                disabled={isUploadingDrive}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-xl transition-colors whitespace-nowrap"
              >
                <CloudUpload className="w-4 h-4" />
                {isUploadingDrive ? 'Mengunggah...' : 'Backup Baru ke Drive'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Mode Pulihkan:
              </span>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
                <button
                  type="button"
                  onClick={() => setRestoreMode('merge')}
                  className={`min-h-[32px] px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors ${
                    restoreMode === 'merge'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Gabungkan
                </button>
                <button
                  type="button"
                  onClick={() => setRestoreMode('replace')}
                  className={`min-h-[32px] px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors ${
                    restoreMode === 'replace'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Ganti Semua
                </button>
              </div>
            </div>

            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {isLoadingDrive && driveFiles.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
                  Memuat daftar cadangan dari Google Drive...
                </p>
              ) : driveFiles.length === 0 ? (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-dashed border-slate-200 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400 text-center">
                  Belum ada file cadangan KasKeluarga di Google Drive. Klik{' '}
                  <strong>Backup Baru ke Drive</strong> untuk membuat cadangan cloud pertama.
                </div>
              ) : (
                driveFiles.map((file) => (
                  <div
                    key={file.id}
                    className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                          {file.name}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                          {formatCloudTime(file.modifiedTime)} · {formatFileSize(file.sizeBytes)}
                        </p>
                      </div>
                      {file.webViewLink && (
                        <a
                          href={file.webViewLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Buka ${file.name} di Google Drive`}
                          className="min-h-[30px] min-w-[30px] flex items-center justify-center rounded-lg text-slate-500 hover:text-teal-700 dark:hover:text-teal-400 hover:bg-white dark:hover:bg-slate-800"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setPendingConfirm({
                            kind: 'restore_drive',
                            file,
                            mode: restoreMode,
                          })
                        }
                        className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 hover:bg-teal-100 dark:hover:bg-teal-900/60 rounded-lg transition-colors"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Pulihkan
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setPendingConfirm({ kind: 'overwrite_drive', file })
                        }
                        className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
                      >
                        <CloudUpload className="w-3.5 h-3.5" />
                        Timpa File Ini
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setPendingConfirm({ kind: 'delete_drive', file })
                        }
                        className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/60 rounded-lg transition-colors ml-auto"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Hapus
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Google Sheets Backup & Auto-Report Card */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Backup &amp; Catat Otomatis ke Google Sheets
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Sinkronkan 4 tab laporan (Transaksi, Ringkasan Bulanan, Anggaran, E-Wallet &amp; Tagihan).
                </p>
              </div>
              <button
                type="button"
                onClick={handleCreateNewSpreadsheet}
                disabled={isWorkingSheets}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-xl transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                {isWorkingSheets ? 'Menyiapkan...' : 'Buat Spreadsheet Baru'}
              </button>
            </div>

            {sheetsConfig ? (
              <div className="p-4 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                      Spreadsheet Aktif
                    </span>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                      {sheetsConfig.spreadsheetTitle}
                    </h4>
                    {sheetsConfig.lastSyncedAt && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Sinkron terakhir: {formatCloudTime(sheetsConfig.lastSyncedAt)}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {safeSheetHref && (
                      <a
                        href={safeSheetHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-emerald-800 dark:text-emerald-300 bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 rounded-lg hover:bg-emerald-50 dark:hover:bg-slate-800"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Buka Sheets
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => onUpdateSheetsConfig(null)}
                      className="min-h-[34px] px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 rounded-lg"
                    >
                      Ganti
                    </button>
                  </div>
                </div>

                {/* Auto-log toggle */}
                <label className="flex items-start gap-3 p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sheetsConfig.autoLogTransactions}
                    onChange={(e) =>
                      onUpdateSheetsConfig({
                        ...sheetsConfig,
                        autoLogTransactions: e.target.checked,
                      })
                    }
                    className="mt-0.5 w-4 h-4 rounded accent-teal-700"
                  />
                  <div>
                    <span className="block text-xs font-bold text-slate-900 dark:text-slate-100">
                      Catat Otomatis Laporan Transaksi Baru
                    </span>
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Setiap transaksi baru (form cepat, WhatsApp, tagihan lunas, top up e-wallet)
                      otomatis ditambahkan ke tab <strong>Transaksi</strong> selama sesi Google aktif.
                    </span>
                  </div>
                </label>

                <button
                  type="button"
                  onClick={() =>
                    setPendingConfirm({
                      kind: 'sync_sheets',
                      spreadsheetId: sheetsConfig.spreadsheetId,
                      spreadsheetTitle: sheetsConfig.spreadsheetTitle,
                    })
                  }
                  disabled={isWorkingSheets}
                  className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-xl transition-colors"
                >
                  <FolderSync className="w-4 h-4" />
                  Sinkronkan Semua Laporan ke Google Sheets Sekarang
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {sheetOptions.length > 0 && (
                  <div>
                    <label
                      htmlFor="existing-sheet-select"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      Pilih Spreadsheet dari Google Drive Anda
                    </label>
                    <select
                      id="existing-sheet-select"
                      defaultValue=""
                      onChange={(e) => {
                        if (e.target.value) {
                          handleConnectSpreadsheet(e.target.value);
                        }
                      }}
                      className="w-full min-h-[42px] px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl"
                    >
                      <option value="">-- Pilih Google Sheets yang ada --</option>
                      {sheetOptions.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="manual-sheet-input"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Atau tempel URL / ID Google Sheets
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="manual-sheet-input"
                      type="text"
                      value={manualSheetInput}
                      onChange={(e) => setManualSheetInput(e.target.value)}
                      placeholder="https://docs.google.com/spreadsheets/d/..."
                      className="flex-1 min-h-[42px] px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl"
                    />
                    <button
                      type="button"
                      disabled={!manualSheetInput.trim() || isWorkingSheets}
                      onClick={() => handleConnectSpreadsheet(manualSheetInput)}
                      className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 disabled:opacity-45 rounded-xl transition-colors whitespace-nowrap"
                    >
                      <FileSpreadsheet className="w-4 h-4" />
                      Hubungkan
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Explicit Confirmation Modal for Drive & Sheets Mutating/Destructive Actions */}
      {pendingConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cloud-confirm-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isExecutingConfirm) {
              setPendingConfirm(null);
            }
          }}
        >
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    pendingConfirm.kind === 'delete_drive'
                      ? 'bg-rose-50 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300'
                      : 'bg-amber-50 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300'
                  }`}
                >
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3
                    id="cloud-confirm-title"
                    className="text-base font-bold text-slate-900 dark:text-slate-100"
                  >
                    {pendingConfirm.kind === 'delete_drive' &&
                      'Hapus File dari Google Drive?'}
                    {pendingConfirm.kind === 'overwrite_drive' &&
                      'Timpa Cadangan di Google Drive?'}
                    {pendingConfirm.kind === 'restore_drive' &&
                      'Pulihkan Data dari Google Drive?'}
                    {pendingConfirm.kind === 'sync_sheets' &&
                      'Perbarui Isi Google Sheets?'}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                    {pendingConfirm.kind === 'delete_drive' &&
                      `File "${pendingConfirm.file.name}" akan dihapus permanen dari Google Drive Anda. Tindakan ini tidak dapat dibatalkan.`}
                    {pendingConfirm.kind === 'overwrite_drive' &&
                      `Isi file "${pendingConfirm.file.name}" di Google Drive akan ditimpa dengan data KasKeluarga terbaru saat ini (${transactions.length} transaksi, ${ewallets.length} e-wallet, dan ${bills.length} tagihan).`}
                    {pendingConfirm.kind === 'restore_drive' &&
                      (pendingConfirm.mode === 'replace'
                        ? `Seluruh data lokal perangkat akan diganti dengan isi file "${pendingConfirm.file.name}" dari Google Drive.`
                        : `Transaksi dan data dari "${pendingConfirm.file.name}" akan digabungkan ke catatan lokal saat ini.`)}
                    {pendingConfirm.kind === 'sync_sheets' &&
                      `Tab "Transaksi", "Ringkasan Bulanan", "Anggaran", dan "E-Wallet & Tagihan" di spreadsheet "${pendingConfirm.spreadsheetTitle}" akan diperbarui sesuai data terbaru (${transactions.length} transaksi).`}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={isExecutingConfirm}
                onClick={() => setPendingConfirm(null)}
                aria-label="Tutup dialog konfirmasi"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={isExecutingConfirm}
                onClick={() => setPendingConfirm(null)}
                className="min-h-[40px] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isExecutingConfirm}
                onClick={executeConfirmedAction}
                className={`min-h-[40px] px-4 py-2 text-xs font-semibold text-white rounded-xl transition-colors disabled:opacity-55 ${
                  pendingConfirm.kind === 'delete_drive'
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-teal-700 hover:bg-teal-800'
                }`}
              >
                {isExecutingConfirm
                  ? 'Memproses...'
                  : pendingConfirm.kind === 'delete_drive'
                    ? 'Ya, Hapus dari Drive'
                    : 'Ya, Lanjutkan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
