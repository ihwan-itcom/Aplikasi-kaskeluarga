import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  FileUp,
  MessageSquarePlus,
  Sparkles,
  X,
} from 'lucide-react';
import { CATEGORIES, PAYMENT_METHODS } from '../constants/finance';
import type {
  CategoryId,
  FamilyMember,
  MemberId,
  PaymentMethod,
  Transaction,
  TransactionType,
  WalletScope,
  WhatsAppPhoneBindings,
} from '../types/finance';
import {
  formatIDR,
  parseWhatsAppMessages,
  type ParsedWhatsAppDraft,
} from '../utils/format';

interface WhatsAppModalProps {
  isOpen: boolean;
  members: FamilyMember[];
  phoneBindings?: Partial<WhatsAppPhoneBindings>;
  processedFingerprints?: string[];
  initialText?: string;
  onClose: () => void;
  onSaveDrafts: (
    items: Omit<Transaction, 'id' | 'createdAt'>[],
    fingerprints: string[],
  ) => void;
}

const SAMPLE_WA_CHAT = `[12/12/2026, 09:15] Istri: Belanja sayur dan lauk dapur 145rb QRIS
[12/12/2026, 12:30] Suami: Isi bensin Pertamax 150.000 e-wallet pribadi
[12/12/2026, 15:00] Anak: Beli buku sekolah 85rb tunai
Gaji bonus lembur masuk 1.2jt transfer bank`;

export function WhatsAppModal({
  isOpen,
  members,
  phoneBindings,
  processedFingerprints = [],
  initialText = '',
  onClose,
  onSaveDrafts,
}: WhatsAppModalProps) {
  const [rawText, setRawText] = useState('');
  const [drafts, setDrafts] = useState<ParsedWhatsAppDraft[]>([]);
  const [copiedHint, setCopiedHint] = useState(false);
  const [skippedDuplicateCount, setSkippedDuplicateCount] = useState(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setRawText(initialText);
    } else {
      setRawText('');
      setDrafts([]);
      setCopiedHint(false);
      setSkippedDuplicateCount(0);
    }
  }, [isOpen, initialText]);

  useEffect(() => {
    if (!rawText.trim()) {
      setDrafts([]);
      setSkippedDuplicateCount(0);
      return;
    }
    const parsed = parseWhatsAppMessages(rawText, members, { phoneBindings });
    const known = new Set(processedFingerprints);
    let skipped = 0;
    const mapped = parsed.map((d) => {
      const alreadySynced = known.has(d.fingerprint);
      if (alreadySynced) skipped += 1;
      return alreadySynced ? { ...d, selected: false } : d;
    });
    setSkippedDuplicateCount(skipped);
    setDrafts(mapped);
  }, [rawText, members, phoneBindings, processedFingerprints]);

  if (!isOpen) return null;

  const selectedCount = drafts.filter((d) => d.selected).length;

  const updateDraft = (id: string, patch: Partial<ParsedWhatsAppDraft>) => {
    setDrafts((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  };

  const handleCopyTemplate = async () => {
    const template =
      'Format cepat: [Anggota] [Keterangan] [Nominal] [Metode]\nContoh: Istri belanja dapur 120rb QRIS';
    try {
      await navigator.clipboard.writeText(template);
      setCopiedHint(true);
      window.setTimeout(() => setCopiedHint(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleImportTxt = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const content = await file.text();
      setRawText(content);
    } finally {
      e.target.value = '';
    }
  };

  const handleSave = () => {
    const chosenDrafts = drafts.filter((d) => d.selected && d.amount > 0);
    if (chosenDrafts.length === 0) return;
    const chosen = chosenDrafts.map((d) => ({
      type: d.type,
      amount: d.amount,
      date: d.date,
      category: d.category,
      paymentMethod: d.paymentMethod,
      memberId: d.memberId,
      scope: d.scope,
      note: d.note,
      source: 'whatsapp' as const,
    }));
    const fingerprints = chosenDrafts.map((d) => d.fingerprint);
    onSaveDrafts(chosen, fingerprints);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wa-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-2xl bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="sm:hidden w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-3 shrink-0" />

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
              <MessageSquarePlus className="w-4 h-4" />
            </div>
            <div>
              <h2
                id="wa-modal-title"
                className="text-base font-bold text-slate-900 dark:text-slate-100"
              >
                Input Transaksi dari WhatsApp
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tempel pesan atau unggah file Ekspor Chat WhatsApp (.txt) untuk dicatat otomatis
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela input WhatsApp"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto px-5 py-4 space-y-4">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="wa-textarea"
                className="text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Tempel pesan WhatsApp atau unggah file `.txt`
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".txt,text/plain"
                  onChange={handleImportTxt}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                >
                  <FileUp className="w-3.5 h-3.5" />
                  Unggah Chat (.txt)
                </button>
                <button
                  type="button"
                  onClick={() => setRawText(SAMPLE_WA_CHAT)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Isi Contoh Chat
                </button>
                <button
                  type="button"
                  onClick={handleCopyTemplate}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                >
                  {copiedHint ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copiedHint ? 'Disalin' : 'Salin Format'}
                </button>
              </div>
            </div>

            <textarea
              id="wa-textarea"
              rows={4}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={`Contoh:\nIstri belanja sayur 85rb QRIS\nSuami bayar listrik 450.000 transfer bank\n[12/12/2026, 14:20] Anak: Beli buku 60rb tunai`}
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-teal-600"
            />
          </div>

          {skippedDuplicateCount > 0 && (
            <div className="p-3 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 text-xs text-sky-800 dark:text-sky-200">
              {skippedDuplicateCount} pesan yang sudah pernah disinkronkan otomatis tidak dicentang untuk mencegah duplikasi.
            </div>
          )}

          {/* Parsed Drafts */}
          {rawText.trim() && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Hasil Deteksi Otomatis ({drafts.length} transaksi terbaca)
                </span>
                {drafts.length > 0 && (
                  <span className="text-slate-500 dark:text-slate-400">
                    Anda dapat menyesuaikan rincian sebelum menyimpan
                  </span>
                )}
              </div>

              {drafts.length === 0 ? (
                <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200">
                  Nominal belum terdeteksi. Pastikan pesan mencantumkan angka nominal seperti{' '}
                  <strong>50rb</strong>, <strong>150.000</strong>, atau <strong>1.5jt</strong>.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {drafts.map((draft) => {
                    const catList = CATEGORIES.filter((c) => c.type === draft.type);
                    return (
                      <div
                        key={draft.id}
                        className={`p-3.5 rounded-xl border transition-colors space-y-2.5 ${
                          draft.selected
                            ? 'bg-white dark:bg-slate-800/80 border-slate-200 dark:border-slate-700'
                            : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 opacity-55'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <label className="flex items-start gap-2.5 cursor-pointer min-w-0 flex-1">
                            <input
                              type="checkbox"
                              checked={draft.selected}
                              onChange={(e) =>
                                updateDraft(draft.id, { selected: e.target.checked })
                              }
                              className="mt-1 w-4 h-4 rounded accent-teal-700"
                            />
                            <div className="min-w-0 flex-1">
                              <input
                                type="text"
                                value={draft.note}
                                onChange={(e) =>
                                  updateDraft(draft.id, { note: e.target.value })
                                }
                                className="w-full text-sm font-semibold text-slate-900 dark:text-slate-100 bg-transparent border-b border-transparent focus:border-teal-600 focus:outline-none"
                              />
                              <p className="text-[11px] text-slate-400 dark:text-slate-500 truncate mt-0.5">
                                Asli: {draft.rawLine}
                              </p>
                            </div>
                          </label>

                          <span
                            className={`text-sm font-bold font-mono tabular-nums shrink-0 ${
                              draft.type === 'income'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {draft.type === 'income' ? '+' : '-'}
                            {formatIDR(draft.amount)}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                          <select
                            value={draft.type}
                            onChange={(e) => {
                              const nextType = e.target.value as TransactionType;
                              const firstCat = CATEGORIES.find((c) => c.type === nextType)!.id;
                              updateDraft(draft.id, {
                                type: nextType,
                                category: firstCat,
                              });
                            }}
                            className="min-h-[34px] px-2 py-1 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200"
                          >
                            <option value="expense">Keluar</option>
                            <option value="income">Masuk</option>
                          </select>

                          <select
                            value={draft.category}
                            onChange={(e) =>
                              updateDraft(draft.id, { category: e.target.value as CategoryId })
                            }
                            className="min-h-[34px] px-2 py-1 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200"
                          >
                            {catList.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.label}
                              </option>
                            ))}
                          </select>

                          <select
                            value={draft.memberId}
                            onChange={(e) =>
                              updateDraft(draft.id, { memberId: e.target.value as MemberId })
                            }
                            className="min-h-[34px] px-2 py-1 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200"
                          >
                            {members.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.name}
                              </option>
                            ))}
                          </select>

                          <select
                            value={draft.scope}
                            onChange={(e) =>
                              updateDraft(draft.id, { scope: e.target.value as WalletScope })
                            }
                            className="min-h-[34px] px-2 py-1 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200"
                          >
                            <option value="bersama">Bersama</option>
                            <option value="pribadi">Pribadi</option>
                          </select>

                          <select
                            value={draft.paymentMethod}
                            onChange={(e) =>
                              updateDraft(draft.id, {
                                paymentMethod: e.target.value as PaymentMethod,
                              })
                            }
                            className="col-span-2 sm:col-span-1 min-h-[34px] px-2 py-1 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200"
                          >
                            {PAYMENT_METHODS.map((pm) => (
                              <option key={pm} value={pm}>
                                {pm}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 rounded-xl"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={selectedCount === 0}
            onClick={handleSave}
            className="min-h-[44px] px-5 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 disabled:pointer-events-none rounded-xl transition-colors"
          >
            Simpan {selectedCount > 0 ? `${selectedCount} Transaksi` : 'Transaksi'}
          </button>
        </div>
      </div>
    </div>
  );
}
