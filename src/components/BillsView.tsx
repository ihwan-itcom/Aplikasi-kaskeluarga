import { useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  CalendarClock,
  CheckCircle2,
  MessageSquareShare,
  Pencil,
  Plus,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { CATEGORY_MAP, EXPENSE_CATEGORIES } from '../constants/finance';
import type {
  BillReminder,
  CategoryId,
  FamilyMember,
  MemberId,
  WalletScope,
} from '../types/finance';
import {
  daysDiffFromToday,
  formatDateID,
  formatIDR,
  formatMonthLabelID,
  formatNumberInput,
  getBillEffectiveDueDate,
  getTodayDateString,
  isBillPaidForMonth,
  parseFormattedAmount,
} from '../utils/format';

interface BillsViewProps {
  selectedMonth: string;
  bills: BillReminder[];
  members: FamilyMember[];
  onSaveBill: (payload: Omit<BillReminder, 'id' | 'paidMonths'>, existingId?: string) => void;
  onDeleteBill: (billId: string) => void;
  onPayBill: (bill: BillReminder, targetMonth: string, alsoRecordTransaction: boolean) => void;
  onUnpayBill: (billId: string, targetMonth: string) => void;
}

export function BillsView({
  selectedMonth,
  bills,
  members,
  onSaveBill,
  onDeleteBill,
  onPayBill,
  onUnpayBill,
}: BillsViewProps) {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingBill, setEditingBill] = useState<BillReminder | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [dueDate, setDueDate] = useState(getTodayDateString());
  const [recurrence, setRecurrence] = useState<'bulanan' | 'sekali'>('bulanan');
  const [category, setCategory] = useState<CategoryId>('tagihan');
  const [memberId, setMemberId] = useState<MemberId>('suami');
  const [scope, setScope] = useState<WalletScope>('bersama');
  const [reminderDaysBefore, setReminderDaysBefore] = useState(5);
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  const memberMap = members.reduce<Record<string, FamilyMember>>((acc, m) => {
    acc[m.id] = m;
    return acc;
  }, {});

  const openNewForm = () => {
    setEditingBill(null);
    setTitle('');
    setAmountInput('');
    setDueDate(getTodayDateString());
    setRecurrence('bulanan');
    setCategory('tagihan');
    setMemberId('suami');
    setScope('bersama');
    setReminderDaysBefore(5);
    setNotes('');
    setFormError('');
    setIsFormOpen(true);
  };

  const openEditForm = (bill: BillReminder) => {
    setEditingBill(bill);
    setTitle(bill.title);
    setAmountInput(formatNumberInput(String(bill.amount)));
    setDueDate(bill.dueDate);
    setRecurrence(bill.recurrence);
    setCategory(bill.category);
    setMemberId(bill.memberId);
    setScope(bill.scope);
    setReminderDaysBefore(bill.reminderDaysBefore);
    setNotes(bill.notes);
    setFormError('');
    setIsFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFormattedAmount(amountInput);
    if (!title.trim()) {
      setFormError('Nama tagihan wajib diisi.');
      return;
    }
    if (amount <= 0) {
      setFormError('Nominal tagihan harus lebih dari Rp 0.');
      return;
    }
    onSaveBill(
      {
        title: title.trim(),
        amount,
        dueDate,
        recurrence,
        category,
        memberId,
        scope,
        reminderDaysBefore,
        notes: notes.trim(),
      },
      editingBill?.id,
    );
    setIsFormOpen(false);
  };

  const enrichedBills = bills
    .map((bill) => {
      const effectiveDue = getBillEffectiveDueDate(bill, selectedMonth);
      const paid = isBillPaidForMonth(bill, selectedMonth);
      const daysLeft = daysDiffFromToday(effectiveDue);
      return {
        bill,
        effectiveDue,
        paid,
        daysLeft,
      };
    })
    .sort((a, b) => {
      if (a.paid !== b.paid) return a.paid ? 1 : -1;
      return a.effectiveDue.localeCompare(b.effectiveDue);
    });

  const unpaidTotal = enrichedBills
    .filter((item) => !item.paid)
    .reduce((sum, item) => sum + item.bill.amount, 0);
  const paidTotal = enrichedBills
    .filter((item) => item.paid)
    .reduce((sum, item) => sum + item.bill.amount, 0);
  const urgentCount = enrichedBills.filter(
    (item) => !item.paid && item.daysLeft <= item.bill.reminderDaysBefore,
  ).length;

  const monthLabel = formatMonthLabelID(selectedMonth);

  const buildWhatsAppShareUrl = () => {
    const unpaid = enrichedBills.filter((b) => !b.paid);
    const header = `*Pengingat Tagihan Keluarga (${monthLabel})*\n`;
    if (unpaid.length === 0) {
      return `https://wa.me/?text=${encodeURIComponent(
        `${header}Semua tagihan bulan ini sudah lunas.`,
      )}`;
    }
    const lines = unpaid.map(
      (u, idx) =>
        `${idx + 1}. ${u.bill.title} — ${formatIDR(u.bill.amount)} (Jatuh tempo ${formatDateID(
          u.effectiveDue,
        )}, PJ: ${memberMap[u.bill.memberId]?.name ?? u.bill.memberId})`,
    );
    const totalLine = `\nTotal belum dibayar: *${formatIDR(unpaidTotal)}*`;
    return `https://wa.me/?text=${encodeURIComponent(header + lines.join('\n') + totalLine)}`;
  };

  return (
    <div className="space-y-6">
      {/* Summary Header Card */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Pengingat Tagihan {monthLabel}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {urgentCount > 0
                ? `${urgentCount} tagihan mendekati atau melewati jatuh tempo.`
                : 'Tidak ada tagihan mendesak saat ini.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href={buildWhatsAppShareUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 rounded-xl transition-colors whitespace-nowrap"
            >
              <MessageSquareShare className="w-4 h-4" />
              Bagikan ke WhatsApp
            </a>
            <button
              type="button"
              onClick={openNewForm}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Tambah Tagihan
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-5 pt-5 border-t border-slate-100 dark:border-slate-800">
          <div>
            <span className="text-xs text-slate-500 dark:text-slate-400">Belum Dibayar</span>
            <p className="mt-1 text-xl font-bold font-mono tabular-nums text-rose-700 dark:text-rose-400">
              {formatIDR(unpaidTotal)}
            </p>
          </div>
          <div>
            <span className="text-xs text-slate-500 dark:text-slate-400">Sudah Lunas</span>
            <p className="mt-1 text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
              {formatIDR(paidTotal)}
            </p>
          </div>
          <div>
            <span className="text-xs text-slate-500 dark:text-slate-400">Total Tagihan Terdaftar</span>
            <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {enrichedBills.length} item
            </p>
          </div>
        </div>
      </section>

      {/* Bill List */}
      <section className="space-y-3">
        {enrichedBills.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl py-12 px-6 text-center">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              Belum ada pengingat tagihan
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4">
              Tambahkan tagihan rutin seperti listrik, internet, air, cicilan, atau SPP anak.
            </p>
            <button
              type="button"
              onClick={openNewForm}
              className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl"
            >
              Tambah Tagihan Pertama
            </button>
          </div>
        ) : (
          enrichedBills.map(({ bill, effectiveDue, paid, daysLeft }) => {
            const cat = CATEGORY_MAP[bill.category];
            const member = memberMap[bill.memberId];
            const isOverdue = !paid && daysLeft < 0;
            const isToday = !paid && daysLeft === 0;
            const isSoon = !paid && daysLeft > 0 && daysLeft <= bill.reminderDaysBefore;
            const isConfirming = confirmDeleteId === bill.id;

            return (
              <div
                key={bill.id}
                className={`bg-white dark:bg-slate-900 border rounded-2xl p-4 sm:p-5 transition-colors ${
                  isOverdue
                    ? 'border-rose-300 dark:border-rose-800'
                    : isToday || isSoon
                      ? 'border-amber-300 dark:border-amber-800'
                      : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {bill.title}
                      </h3>
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-semibold ${
                          paid
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : isOverdue
                              ? 'text-rose-700 dark:text-rose-400'
                              : isToday || isSoon
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {paid ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : isOverdue ? (
                          <ShieldAlert className="w-3.5 h-3.5" />
                        ) : isToday || isSoon ? (
                          <AlertTriangle className="w-3.5 h-3.5" />
                        ) : (
                          <CalendarClock className="w-3.5 h-3.5" />
                        )}
                        {paid
                          ? 'Lunas bulan ini'
                          : isOverdue
                            ? `Terlambat ${Math.abs(daysLeft)} hari`
                            : isToday
                              ? 'Jatuh tempo hari ini'
                              : isSoon
                                ? `${daysLeft} hari lagi`
                                : `Jatuh tempo ${formatDateID(effectiveDue)}`}
                      </span>
                    </div>

                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {cat?.label} · PJ: {member?.name ?? 'Suami'} ·{' '}
                      {bill.scope === 'bersama' ? 'Keuangan Bersama' : 'Pribadi'} ·{' '}
                      {bill.recurrence === 'bulanan' ? 'Rutin Bulanan' : 'Sekali Bayar'} · Tempo{' '}
                      {formatDateID(effectiveDue)}
                    </p>

                    {bill.notes && (
                      <p className="text-xs text-slate-600 dark:text-slate-300">{bill.notes}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between md:justify-end gap-3 shrink-0">
                    <span className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {formatIDR(bill.amount)}
                    </span>

                    <div className="flex items-center gap-2">
                      {paid ? (
                        <button
                          type="button"
                          onClick={() => onUnpayBill(bill.id, selectedMonth)}
                          className="min-h-[38px] px-3 py-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900/60 rounded-xl transition-colors whitespace-nowrap"
                        >
                          Batalkan Lunas
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onPayBill(bill, selectedMonth, true)}
                          className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl transition-colors whitespace-nowrap"
                        >
                          <BellRing className="w-3.5 h-3.5" />
                          Bayar & Catat
                        </button>
                      )}

                      {isConfirming ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteBill(bill.id);
                              setConfirmDeleteId(null);
                            }}
                            className="min-h-[38px] px-2.5 py-1 text-xs font-semibold text-white bg-rose-600 rounded-lg"
                          >
                            Hapus
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-[38px] px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-lg"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => openEditForm(bill)}
                            aria-label={`Edit tagihan ${bill.title}`}
                            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-sky-600 dark:text-sky-400 bg-sky-50/70 dark:bg-sky-950/40 hover:bg-sky-100 dark:hover:bg-sky-900/60 transition-colors"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(bill.id)}
                            aria-label={`Hapus tagihan ${bill.title}`}
                            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-rose-600 dark:text-rose-400 bg-rose-50/70 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/60 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </section>

      {/* Add / Edit Bill Modal */}
      {isFormOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsFormOpen(false);
          }}
        >
          <div className="w-full sm:max-w-lg bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {editingBill ? 'Edit Pengingat Tagihan' : 'Tambah Pengingat Tagihan'}
              </h3>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="overflow-y-auto px-5 py-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Nama Tagihan
                </label>
                <input
                  type="text"
                  required
                  placeholder="Misal: Listrik PLN, WiFi Rumah, Cicilan Motor"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-teal-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Nominal Tagihan (Rp)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="0"
                    value={amountInput}
                    onChange={(e) => setAmountInput(formatNumberInput(e.target.value))}
                    className="w-full min-h-[44px] px-3.5 py-2 text-sm font-bold font-mono tabular-nums bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-teal-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Tanggal Jatuh Tempo
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-teal-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Siklus Tagihan
                  </label>
                  <select
                    value={recurrence}
                    onChange={(e) => setRecurrence(e.target.value as 'bulanan' | 'sekali')}
                    className="w-full min-h-[44px] px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl"
                  >
                    <option value="bulanan">Rutin Setiap Bulan</option>
                    <option value="sekali">Sekali Bayar</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Kategori
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as CategoryId)}
                    className="w-full min-h-[44px] px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl"
                  >
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Penanggung Jawab
                  </label>
                  <select
                    value={memberId}
                    onChange={(e) => setMemberId(e.target.value as MemberId)}
                    className="w-full min-h-[44px] px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl"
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
                    className="w-full min-h-[44px] px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl"
                  >
                    <option value="bersama">Keuangan Bersama</option>
                    <option value="pribadi">Pribadi</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Ingatkan (H-hari)
                  </label>
                  <select
                    value={reminderDaysBefore}
                    onChange={(e) => setReminderDaysBefore(Number(e.target.value))}
                    className="w-full min-h-[44px] px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl"
                  >
                    <option value={1}>H-1 hari</option>
                    <option value={3}>H-3 hari</option>
                    <option value={5}>H-5 hari</option>
                    <option value={7}>H-7 hari</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Catatan (opsional)
                </label>
                <input
                  type="text"
                  placeholder="Nomor pelanggan, ID meter, atau keterangan"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl"
                />
              </div>

              {formError && (
                <p className="text-xs font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 rounded-lg px-3 py-2">
                  {formError}
                </p>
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
                  Simpan Tagihan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
