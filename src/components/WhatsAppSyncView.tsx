import { useEffect, useMemo, useState } from 'react';
import {
  BellRing,
  Check,
  CheckCircle2,
  Copy,
  FileUp,
  KeyRound,
  MessageCircle,
  MessageSquarePlus,
  RefreshCw,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  UserCheck,
  Webhook,
} from 'lucide-react';
import { CATEGORIES, generateWhatsAppSyncToken } from '../constants/finance';
import {
  checkWhatsAppSyncHealth,
  getWebhookUrl,
  sendWhatsAppWebhookTest,
  buildWhatsAppSendUrl,
} from '../services/whatsappSync';
import type {
  BillReminder,
  BudgetMap,
  EWalletAccount,
  FamilyMember,
  GoogleSheetsConfig,
  MemberId,
  Transaction,
  WhatsAppInboxItem,
  WhatsAppProviderPreset,
  WhatsAppSyncConfig,
  WhatsAppWebhookReplyMode,
} from '../types/finance';
import {
  buildWhatsAppBillsReport,
  buildWhatsAppEWalletReport,
  buildWhatsAppMonthlyReport,
  cleanWhatsAppJid,
  formatIDR,
  parseWhatsAppMessages,
} from '../utils/format';

interface WhatsAppSyncViewProps {
  selectedMonth: string;
  members: FamilyMember[];
  transactions: Transaction[];
  budgets: BudgetMap;
  bills: BillReminder[];
  ewallets: EWalletAccount[];
  sheetsConfig: GoogleSheetsConfig | null;
  waConfig: WhatsAppSyncConfig;
  inboxItems: WhatsAppInboxItem[];
  isSyncing: boolean;
  onUpdateWaConfig: (
    updater:
      | WhatsAppSyncConfig
      | ((prev: WhatsAppSyncConfig) => WhatsAppSyncConfig),
  ) => void;
  onSyncNow: () => Promise<void>;
  onSaveInboxItem: (
    inboxId: string,
    tx: Omit<Transaction, 'id' | 'createdAt'>,
    fingerprint: string,
  ) => Promise<void>;
  onDismissInboxItem: (inboxId: string) => Promise<void>;
  onOpenBulkModal: () => void;
  onNotify: (tone: 'success' | 'error' | 'info', message: string) => void;
}

export function WhatsAppSyncView({
  selectedMonth,
  members,
  transactions,
  budgets,
  bills,
  ewallets,
  sheetsConfig,
  waConfig,
  inboxItems,
  isSyncing,
  onUpdateWaConfig,
  onSyncNow,
  onSaveInboxItem,
  onDismissInboxItem,
  onOpenBulkModal,
  onNotify,
}: WhatsAppSyncViewProps) {
  const [serverOnline, setServerOnline] = useState<boolean | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [testMessage, setTestMessage] = useState(
    'Belanja sayur & buah segar 85rb QRIS',
  );
  const [testSenderMember, setTestSenderMember] = useState<MemberId>('istri');
  const [isTestingWebhook, setIsTestingWebhook] = useState(false);

  const [reportTargetMode, setReportTargetMode] = useState<
    'reportTarget' | 'suami' | 'istri' | 'anak' | 'pick'
  >('reportTarget');

  useEffect(() => {
    void checkWhatsAppSyncHealth().then(setServerOnline);
  }, []);

  const replyMode: WhatsAppWebhookReplyMode = waConfig.replyMode ?? 'text';

  const webhookUrl = useMemo(
    () => getWebhookUrl(waConfig.syncToken, replyMode),
    [waConfig.syncToken, replyMode],
  );

  const handleCopy = async (id: string, value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(id);
      onNotify('success', `${label} disalin ke clipboard.`);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      onNotify('error', 'Gagal menyalin teks ke clipboard.');
    }
  };

  const handleRegenerateToken = () => {
    const nextToken = generateWhatsAppSyncToken();
    onUpdateWaConfig((prev) => ({
      ...prev,
      syncToken: nextToken,
    }));
    onNotify(
      'info',
      'Token sinkronisasi WhatsApp baru dibuat. Perbarui URL webhook di perangkat Anda.',
    );
  };

  const handlePhoneChange = (
    field: keyof WhatsAppSyncConfig['phoneBindings'],
    value: string,
  ) => {
    onUpdateWaConfig((prev) => ({
      ...prev,
      phoneBindings: {
        ...prev.phoneBindings,
        [field]: value,
      },
    }));
  };

  const handleRunWebhookTest = async () => {
    if (!testMessage.trim()) return;
    setIsTestingWebhook(true);
    try {
      const boundPhone =
        waConfig.phoneBindings[testSenderMember] ||
        (testSenderMember === 'istri'
          ? '6281300000002'
          : testSenderMember === 'anak'
            ? '6281300000003'
            : '6281200000001');
      const memberName =
        members.find((m) => m.id === testSenderMember)?.name ?? testSenderMember;

      const res = await sendWhatsAppWebhookTest(waConfig.syncToken, {
        senderPhone: boundPhone,
        senderName: memberName,
        message: testMessage.trim(),
        provider: waConfig.providerPreset,
      });

      if (res.queued === 0) {
        onNotify(
          'info',
          res.message || 'Pesan tidak mengandung nominal transaksi yang valid.',
        );
        return;
      }

      await onSyncNow();
      setServerOnline(true);
      onNotify(
        'success',
        waConfig.autoSaveValid
          ? 'Uji coba webhook berhasil dan otomatis dicatat ke transaksi.'
          : 'Uji coba webhook berhasil! Pesan masuk ke Kotak Masuk Sinkronisasi.',
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Gagal mengirim uji coba webhook.';
      onNotify('error', msg);
    } finally {
      setIsTestingWebhook(false);
    }
  };

  const parsedInbox = useMemo(() => {
    return inboxItems.map((item) => {
      const drafts = parseWhatsAppMessages(item.text, members, {
        phoneBindings: waConfig.phoneBindings,
        senderPhone: item.senderPhone,
        senderName: item.senderName,
        defaultDate: item.receivedAt.slice(0, 10),
      });
      return {
        item,
        drafts,
      };
    });
  }, [inboxItems, members, waConfig.phoneBindings]);

  const targetPhoneForReport = useMemo(() => {
    if (reportTargetMode === 'pick') return '';
    if (reportTargetMode === 'reportTarget') {
      return (
        waConfig.phoneBindings.reportTargetPhone ||
        waConfig.phoneBindings.suami ||
        waConfig.phoneBindings.istri ||
        ''
      );
    }
    return waConfig.phoneBindings[reportTargetMode] || '';
  }, [reportTargetMode, waConfig.phoneBindings]);

  const monthlyReportText = useMemo(
    () => buildWhatsAppMonthlyReport(selectedMonth, transactions, budgets),
    [selectedMonth, transactions, budgets],
  );
  const billsReportText = useMemo(
    () => buildWhatsAppBillsReport(selectedMonth, bills),
    [selectedMonth, bills],
  );
  const ewalletReportText = useMemo(
    () => buildWhatsAppEWalletReport(ewallets),
    [ewallets],
  );

  const presetTabs: { id: WhatsAppProviderPreset; label: string }[] = [
    { id: 'android_macro', label: 'HP Android (Gratis)' },
    { id: 'autoresponder', label: 'AutoResponder / WhatsAuto' },
    { id: 'fonnte', label: 'Fonnte' },
    { id: 'wablas', label: 'Wablas' },
    { id: 'meta_cloud', label: 'Meta Cloud API' },
  ];

  return (
    <div className="space-y-6">
      {/* Status & Sync Control Card */}
      <section className="bg-white dark:bg-slate-900 border border-emerald-200/80 dark:border-emerald-900/60 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
              <MessageCircle className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Sinkronisasi Otomatis WhatsApp
                </h2>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                    serverOnline === false
                      ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300'
                      : 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300'
                  }`}
                >
                  <CheckCircle2 className="w-3 h-3" />
                  {serverOnline === false ? 'Mode Lokal' : 'Bridge Webhook Siap'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-2xl leading-relaxed">
                Hubungkan WhatsApp keluarga via Webhook langsung, fitur Bagikan (Share) Android,
                atau impor file chat <code>.txt</code>. Transaksi WhatsApp yang tersimpan juga
                otomatis masuk ke Google Sheets bila aktif.
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                <span>
                  Terakhir sinkron:{' '}
                  <strong className="text-slate-700 dark:text-slate-200">
                    {waConfig.lastSyncedAt
                      ? new Date(waConfig.lastSyncedAt).toLocaleString('id-ID')
                      : 'Belum pernah'}
                  </strong>
                </span>
                {sheetsConfig?.autoLogTransactions && (
                  <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                    · Terhubung otomatis ke Google Sheets
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => void onSyncNow()}
              disabled={isSyncing}
              className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 rounded-xl transition-colors"
            >
              <RefreshCw
                className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`}
              />
              {isSyncing ? 'Menyinkronkan...' : 'Sinkronkan Sekarang'}
            </button>

            <button
              type="button"
              onClick={onOpenBulkModal}
              className="min-h-[42px] inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-teal-800 dark:text-teal-200 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 hover:bg-teal-100 dark:hover:bg-teal-900/60 rounded-xl transition-colors"
            >
              <FileUp className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              Tempel / Unggah .txt
            </button>
          </div>
        </div>

        {/* Toggle Settings */}
        <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 cursor-pointer">
            <div>
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Auto-Sync Pesan Masuk (tiap 15 detik)
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Otomatis mengambil pesan baru dari webhook WhatsApp saat aplikasi terbuka.
              </p>
            </div>
            <input
              type="checkbox"
              checked={waConfig.autoPolling}
              onChange={(e) =>
                onUpdateWaConfig((prev) => ({
                  ...prev,
                  autoPolling: e.target.checked,
                }))
              }
              className="w-4 h-4 accent-emerald-600 shrink-0"
            />
          </label>

          <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 cursor-pointer">
            <div>
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Catat Otomatis Tanpa Konfirmasi
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Jika aktif, pesan WhatsApp bernominal valid langsung masuk ke Daftar Transaksi.
              </p>
            </div>
            <input
              type="checkbox"
              checked={waConfig.autoSaveValid}
              onChange={(e) =>
                onUpdateWaConfig((prev) => ({
                  ...prev,
                  autoSaveValid: e.target.checked,
                }))
              }
              className="w-4 h-4 accent-emerald-600 shrink-0"
            />
          </label>
        </div>
      </section>

      {/* Incoming WhatsApp Queue */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-950/70 text-sky-600 dark:text-sky-400 flex items-center justify-center">
              <MessageSquarePlus className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Kotak Masuk Sinkronisasi WhatsApp ({inboxItems.length})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Pesan yang diterima dari webhook menunggu konfirmasi Anda sebelum disimpan.
              </p>
            </div>
          </div>
        </div>

        {parsedInbox.length === 0 ? (
          <div className="p-5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-dashed border-slate-200 dark:border-slate-700 text-center space-y-1.5">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Belum ada pesan WhatsApp yang mengantre di kotak masuk
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-lg mx-auto">
              Gunakan fitur <strong>Uji Coba Koneksi Webhook</strong> di bawah atau kirim chat
              ke webhook terhubung untuk melihat sinkronisasi langsung berjalan.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {parsedInbox.map(({ item, drafts }) => {
              const primaryDraft = drafts[0] ?? null;
              const cleanPhone = cleanWhatsAppJid(item.senderPhone);

              return (
                <div
                  key={item.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-bold text-slate-900 dark:text-slate-100">
                        {item.senderName || cleanPhone || 'WhatsApp'}
                      </span>
                      {cleanPhone && (
                        <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          ({cleanPhone})
                        </span>
                      )}
                      <span className="text-[11px] text-slate-400">
                        ·{' '}
                        {new Date(item.receivedAt).toLocaleTimeString('id-ID', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="text-sm text-slate-800 dark:text-slate-200 font-medium break-words whitespace-pre-line">
                      “{item.text}”
                    </p>
                    {drafts.length > 0 ? (
                      <div className="space-y-1">
                        {drafts.map((d) => {
                          const catLabel =
                            CATEGORIES.find((c) => c.id === d.category)?.label ??
                            d.category;
                          const memberName =
                            members.find((m) => m.id === d.memberId)?.name ??
                            d.memberId;
                          return (
                            <div
                              key={d.id}
                              className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300"
                            >
                              <span
                                className={`font-bold font-mono ${
                                  d.type === 'income'
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-rose-700 dark:text-rose-400'
                                }`}
                              >
                                {d.type === 'income' ? '+' : '-'}
                                {formatIDR(d.amount)}
                              </span>
                              <span>· {catLabel}</span>
                              <span>· {memberName}</span>
                              <span>· {d.paymentMethod}</span>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-[11px] text-amber-700 dark:text-amber-300">
                        Nominal transaksi tidak ditemukan pada pesan ini.
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {primaryDraft && (
                      <button
                        type="button"
                        onClick={async () => {
                          for (const d of drafts) {
                            await onSaveInboxItem(
                              item.id,
                              {
                                type: d.type,
                                amount: d.amount,
                                date: d.date,
                                category: d.category,
                                paymentMethod: d.paymentMethod,
                                memberId: d.memberId,
                                scope: d.scope,
                                note: d.note,
                                source: 'whatsapp',
                              },
                              d.fingerprint,
                            );
                          }
                        }}
                        className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-colors"
                      >
                        <Check className="w-3.5 h-3.5" />
                        {drafts.length > 1
                          ? `Catat ${drafts.length} Item`
                          : 'Catat ke Kas'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void onDismissInboxItem(item.id)}
                      aria-label="Hapus pesan dari kotak masuk"
                      className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/60 rounded-xl transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Family WhatsApp Number Bindings */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/70 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <UserCheck className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Nomor WhatsApp Anggota Keluarga
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Pesan dari nomor terdaftar otomatis terhubung ke profil Suami, Istri, atau Anak.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {members.map((member) => {
              const key = member.id;
              return (
                <div key={member.id}>
                  <label
                    htmlFor={`wa-phone-${member.id}`}
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    WhatsApp {member.name}
                  </label>
                  <input
                    id={`wa-phone-${member.id}`}
                    type="tel"
                    value={waConfig.phoneBindings[key]}
                    onChange={(e) => handlePhoneChange(key, e.target.value)}
                    placeholder="Contoh: 081234567890 atau 6281234567890"
                    className="w-full min-h-[40px] px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-600"
                  />
                </div>
              );
            })}

            <div>
              <label
                htmlFor="wa-phone-report"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                Nomor Tujuan Utama Kirim Laporan WA
              </label>
              <input
                id="wa-phone-report"
                type="tel"
                value={waConfig.phoneBindings.reportTargetPhone}
                onChange={(e) =>
                  handlePhoneChange('reportTargetPhone', e.target.value)
                }
                placeholder="Kosongkan untuk memilih penerima saat mengirim"
                className="w-full min-h-[40px] px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-600"
              />
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-cyan-50/70 dark:bg-cyan-950/35 border border-cyan-200/80 dark:border-cyan-900/60 flex items-start gap-2.5">
            <Smartphone className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0 mt-0.5" />
            <div className="text-xs text-cyan-900 dark:text-cyan-200 leading-relaxed">
              <strong>Bagikan Langsung dari HP Android (PWA):</strong> Setelah menginstal
              KasKeluarga di HP, pilih pesan chat di WhatsApp → ketuk <strong>Bagikan</strong> →
              pilih <strong>KasKeluarga</strong> untuk langsung menyinkronkan transaksi tanpa
              salin-tempel manual.
            </div>
          </div>
        </section>

        {/* Webhook Connection & Real-Time Test */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                <Webhook className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Endpoint Webhook Sinkronisasi
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Tempel URL Webhook ini di gateway WA atau aplikasi automasi HP Anda.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleRegenerateToken}
              className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 hover:bg-amber-100 rounded-lg transition-colors shrink-0"
            >
              <KeyRound className="w-3 h-3" />
              Reset Token
            </button>
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={webhookUrl}
                aria-label="URL Webhook WhatsApp"
                className="flex-1 min-w-0 min-h-[38px] px-3 py-1.5 text-xs font-mono bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-200"
              />
              <button
                type="button"
                onClick={() => void handleCopy('webhook', webhookUrl, 'URL Webhook')}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 rounded-xl shrink-0"
              >
                {copiedKey === 'webhook' ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                Salin
              </button>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70">
              <div className="min-w-0">
                <label
                  htmlFor="wa-reply-mode"
                  className="block text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  Mode Balasan Bot WhatsApp
                </label>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Mencegah bot membalas kode JSON mentah atau membalas laporan keluar.
                </p>
              </div>
              <select
                id="wa-reply-mode"
                value={replyMode}
                onChange={(e) =>
                  onUpdateWaConfig((prev) => ({
                    ...prev,
                    replyMode: e.target.value as WhatsAppWebhookReplyMode,
                  }))
                }
                className="min-h-[36px] px-2.5 py-1.5 text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-200 shrink-0"
              >
                <option value="text">Balasan Teks Rapi (Disarankan)</option>
                <option value="silent">Senyap (Tanpa Balasan Chat)</option>
                <option value="autoresponder">Format AutoResponder WA</option>
                <option value="json">JSON Mentah (API / Developer)</option>
              </select>
            </div>
          </div>

          {/* Provider Guide Tabs */}
          <div>
            <div className="flex flex-wrap gap-1.5 mb-2.5">
              {presetTabs.map((tab) => {
                const active = waConfig.providerPreset === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      const nextReplyMode: WhatsAppWebhookReplyMode =
                        tab.id === 'autoresponder'
                          ? 'autoresponder'
                          : replyMode === 'autoresponder'
                            ? 'text'
                            : replyMode;
                      onUpdateWaConfig((prev) => ({
                        ...prev,
                        providerPreset: tab.id,
                        replyMode: nextReplyMode,
                      }));
                    }}
                    className={`min-h-[32px] px-2.5 py-1 text-[11px] font-semibold rounded-lg border transition-colors ${
                      active
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 space-y-1.5 leading-relaxed">
              {waConfig.providerPreset === 'android_macro' && (
                <>
                  <p className="font-semibold text-slate-900 dark:text-slate-100">
                    Cara Gratis via HP Android (MacroDroid / Tasker):
                  </p>
                  <p>
                    1. Buat trigger <em>Notification Received</em> dari aplikasi <strong>WhatsApp</strong>.
                  </p>
                  <p>
                    2. Tambahkan aksi <strong>HTTP Request (POST)</strong> ke URL Webhook di atas
                    dengan Body JSON:
                  </p>
                  <pre className="p-2 rounded-lg bg-slate-900 text-emerald-300 text-[11px] overflow-x-auto">
                    {`{"sender":"{not_title}","message":"{not_text}","provider":"android"}`}
                  </pre>
                </>
              )}
              {waConfig.providerPreset === 'autoresponder' && (
                <>
                  <p className="font-semibold text-slate-900 dark:text-slate-100">
                    Cara Hubungkan dengan AutoResponder for WA / WhatsAuto:
                  </p>
                  <p>
                    1. Buat aturan untuk pesan masuk (contoh pola <code>*</code>) dan pilih{' '}
                    <strong>Connect to Web Server / Webhook</strong>.
                  </p>
                  <p>
                    2. Pastikan Mode Balasan di atas disetel ke{' '}
                    <strong>Format AutoResponder WA</strong> (atau <strong>Senyap</strong> untuk WhatsAuto tanpa balasan), lalu salin URL Webhook.
                  </p>
                  <p>
                    3. Pesan laporan keluar KasKeluarga &amp; chat biasa tanpa nominal otomatis diabaikan agar tidak memicu balasan berulang.
                  </p>
                </>
              )}
              {waConfig.providerPreset === 'fonnte' && (
                <>
                  <p className="font-semibold text-slate-900 dark:text-slate-100">
                    Cara Hubungkan dengan Fonnte:
                  </p>
                  <p>1. Masuk ke Dashboard Fonnte → pilih perangkat WhatsApp Anda → Edit.</p>
                  <p>
                    2. Tempel URL Webhook di atas pada kolom <strong>Webhook URL</strong>, lalu simpan.
                  </p>
                  <p>
                    3. Jika memakai bot autoreply yang meneruskan isi respons HTTP, pilih Mode Balasan{' '}
                    <strong>Balasan Teks Rapi</strong> atau <strong>Senyap</strong>.
                  </p>
                </>
              )}
              {waConfig.providerPreset === 'wablas' && (
                <>
                  <p className="font-semibold text-slate-900 dark:text-slate-100">
                    Cara Hubungkan dengan Wablas:
                  </p>
                  <p>1. Buka Device Settings di panel Wablas Anda.</p>
                  <p>
                    2. Tempel URL Webhook di atas pada bagian <strong>Incoming Message Webhook</strong>.
                  </p>
                </>
              )}
              {waConfig.providerPreset === 'meta_cloud' && (
                <>
                  <p className="font-semibold text-slate-900 dark:text-slate-100">
                    Cara Hubungkan dengan WhatsApp Business Cloud API (Meta):
                  </p>
                  <p>
                    1. Masukkan Callback URL di atas pada menu{' '}
                    <strong>WhatsApp → Configuration</strong> di Meta for Developers.
                  </p>
                  <p>
                    2. Atur variabel server <code>WHATSAPP_VERIFY_TOKEN</code> (dan opsional{' '}
                    <code>WHATSAPP_APP_SECRET</code>) di pengaturan Secrets / Vercel Environment Variables.
                  </p>
                </>
              )}
            </div>
          </div>

          {/* Live Round-trip Webhook Tester */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
            <p className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              Uji Coba Kirim Pesan Webhook Langsung
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select
                value={testSenderMember}
                onChange={(e) => setTestSenderMember(e.target.value as MemberId)}
                aria-label="Pilih pengirim uji coba"
                className="min-h-[38px] px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
              >
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    Dari: {m.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={testMessage}
                onChange={(e) => setTestMessage(e.target.value)}
                placeholder="Contoh: Belanja sayur 85rb QRIS"
                className="sm:col-span-2 min-h-[38px] px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
              />
            </div>
            <button
              type="button"
              onClick={() => void handleRunWebhookTest()}
              disabled={isTestingWebhook || !testMessage.trim()}
              className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-xl transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              {isTestingWebhook
                ? 'Mengirim ke Webhook...'
                : 'Kirim Uji Coba ke Webhook & Sinkronkan'}
            </button>
          </div>
        </section>
      </div>

      {/* Outbound Reports: KasKeluarga -> WhatsApp */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Send className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Kirim Laporan & Pengingat ke WhatsApp
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Bagikan ringkasan kas, tagihan jatuh tempo, atau saldo e-wallet langsung ke WhatsApp keluarga atau grup.
              </p>
            </div>
          </div>

          <select
            value={reportTargetMode}
            onChange={(e) =>
              setReportTargetMode(
                e.target.value as 'reportTarget' | 'suami' | 'istri' | 'anak' | 'pick',
              )
            }
            aria-label="Tujuan pengiriman laporan WhatsApp"
            className="min-h-[38px] px-3 py-1.5 text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-200"
          >
            <option value="reportTarget">
              Tujuan Utama ({waConfig.phoneBindings.reportTargetPhone || 'Pilih di WA'})
            </option>
            <option value="suami">
              Kirim ke Suami ({waConfig.phoneBindings.suami || 'Belum diisi'})
            </option>
            <option value="istri">
              Kirim ke Istri ({waConfig.phoneBindings.istri || 'Belum diisi'})
            </option>
            <option value="anak">
              Kirim ke Anak ({waConfig.phoneBindings.anak || 'Belum diisi'})
            </option>
            <option value="pick">Pilih Kontak / Grup di WhatsApp</option>
          </select>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              id: 'monthly',
              title: 'Laporan Bulan Ini',
              badge: 'Ringkasan Kas',
              icon: <ShieldCheck className="w-4 h-4 text-teal-600 dark:text-teal-400" />,
              text: monthlyReportText,
            },
            {
              id: 'bills',
              title: 'Pengingat Tagihan',
              badge: `${bills.length} Tagihan`,
              icon: <BellRing className="w-4 h-4 text-amber-600 dark:text-amber-400" />,
              text: billsReportText,
            },
            {
              id: 'ewallets',
              title: 'Saldo E-Wallet',
              badge: `${ewallets.length} Akun`,
              icon: <Smartphone className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />,
              text: ewalletReportText,
            },
          ].map((card) => (
            <div
              key={card.id}
              className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {card.icon}
                    <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {card.title}
                    </h4>
                  </div>
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {card.badge}
                  </span>
                </div>
                <pre className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 text-[11px] text-slate-700 dark:text-slate-300 whitespace-pre-wrap font-sans max-h-36 overflow-y-auto">
                  {card.text}
                </pre>
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={buildWhatsAppSendUrl(targetPhoneForReport, card.text)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-colors"
                >
                  <Send className="w-3.5 h-3.5" />
                  Kirim ke WA
                </a>
                <button
                  type="button"
                  onClick={() => void handleCopy(card.id, card.text, card.title)}
                  aria-label={`Salin teks ${card.title}`}
                  className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
                >
                  {copiedKey === card.id ? (
                    <Check className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
