import { AlertTriangle, Bell, CheckCheck, Info, ShieldAlert, X } from 'lucide-react';
import type { ActiveTab, AppNotificationItem } from '../types/finance';

interface NotificationCenterProps {
  isOpen: boolean;
  notifications: AppNotificationItem[];
  readIds: string[];
  browserPermission: NotificationPermission | 'unsupported';
  onClose: () => void;
  onMarkAllRead: () => void;
  onSelectNotification: (item: AppNotificationItem) => void;
  onRequestBrowserNotifications: () => void;
}

export function NotificationCenter({
  isOpen,
  notifications,
  readIds,
  browserPermission,
  onClose,
  onMarkAllRead,
  onSelectNotification,
  onRequestBrowserNotifications,
}: NotificationCenterProps) {
  if (!isOpen) return null;

  const unreadCount = notifications.filter((n) => !readIds.includes(n.id)).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-end bg-slate-900/35 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Pusat Notifikasi"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:w-96 h-full sm:h-auto sm:max-h-[85vh] sm:mt-16 sm:mr-6 bg-white dark:bg-slate-900 sm:rounded-2xl border-l sm:border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-teal-700 dark:text-teal-400" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Notifikasi ({unreadCount} baru)
            </h2>
          </div>

          <div className="flex items-center gap-1">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-teal-700 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/60 rounded-lg"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Tandai dibaca
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup panel notifikasi"
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Browser Notification Permission Bar */}
        {browserPermission === 'default' && (
          <div className="px-4 py-3 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <span className="text-xs text-slate-600 dark:text-slate-300">
              Aktifkan pengingat browser untuk tagihan jatuh tempo.
            </span>
            <button
              type="button"
              onClick={onRequestBrowserNotifications}
              className="px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg shrink-0"
            >
              Aktifkan
            </button>
          </div>
        )}

        {/* List */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
          {notifications.length === 0 ? (
            <div className="py-12 px-6 text-center">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                Semua aman terkendali
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Tidak ada tagihan mendesak atau anggaran yang melewati batas saat ini.
              </p>
            </div>
          ) : (
            notifications.map((item) => {
              const isRead = readIds.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectNotification(item)}
                  className={`w-full text-left px-5 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors flex items-start gap-3 ${
                    isRead ? 'opacity-65' : ''
                  }`}
                >
                  <div
                    className={`mt-0.5 shrink-0 ${
                      item.severity === 'danger'
                        ? 'text-rose-600 dark:text-rose-400'
                        : item.severity === 'warning'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-teal-600 dark:text-teal-400'
                    }`}
                  >
                    {item.severity === 'danger' ? (
                      <ShieldAlert className="w-4 h-4" />
                    ) : item.severity === 'warning' ? (
                      <AlertTriangle className="w-4 h-4" />
                    ) : (
                      <Info className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                        {item.title}
                      </p>
                      {!isRead && (
                        <span className="text-[10px] font-semibold text-teal-700 dark:text-teal-400 shrink-0">
                          Baru
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                      {item.description}
                    </p>
                    <span className="inline-block mt-1 text-[11px] font-medium text-teal-700 dark:text-teal-400">
                      Buka {getTabLabel(item.targetTab)}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

function getTabLabel(tab: ActiveTab): string {
  switch (tab) {
    case 'bills':
      return 'Pengingat Tagihan';
    case 'budgets':
      return 'Anggaran Bulanan';
    case 'family':
      return 'Profil Keluarga';
    case 'analytics':
      return 'Grafik Analitik';
    case 'history':
      return 'Riwayat Transaksi';
    case 'settings':
      return 'Pengaturan';
    default:
      return 'Ringkasan';
  }
}
