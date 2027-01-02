import { useEffect, useState } from 'react';
import { Bell, CheckCheck, Settings2, X } from 'lucide-react';
import { rozzorApi } from '../services/api.ts';
import type { AppNotification, NotificationPreferences } from '../shared/types.ts';

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [showPrefs, setShowPrefs] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [prefs, setPrefs] = useState<NotificationPreferences | null>(null);

  const fetchNotifications = () => {
    rozzorApi
      .getNotifications()
      .then((res) => {
        setNotifications(res.notifications);
        setUnreadCount(res.unreadCount);
      })
      .catch(() => {});
  };

  useEffect(() => {
    fetchNotifications();
    const timer = window.setInterval(fetchNotifications, 20000);
    return () => window.clearInterval(timer);
  }, []);

  const handleOpenPrefs = () => {
    setShowPrefs((prev) => !prev);
    if (!prefs) {
      rozzorApi
        .getNotificationPreferences()
        .then((res) => setPrefs(res.preferences))
        .catch(() => {});
    }
  };

  const handleMarkRead = async (id: string) => {
    try {
      await rozzorApi.markNotificationRead(id);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {
      // Ignore
    }
  };

  const handleMarkAll = async () => {
    try {
      await rozzorApi.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // Ignore
    }
  };

  const togglePref = async (key: keyof Omit<NotificationPreferences, 'userId' | 'role' | 'updatedAt'>) => {
    if (!prefs) return;
    const nextVal = !prefs[key];
    setPrefs({ ...prefs, [key]: nextVal });
    try {
      const res = await rozzorApi.updateNotificationPreferences({ [key]: nextVal });
      setPrefs(res.preferences);
    } catch {
      setPrefs(prefs);
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          fetchNotifications();
        }}
        className="rozzor-glass-btn relative inline-flex h-10 w-10 items-center justify-center rounded-xl cursor-pointer"
        aria-label="Admin notifications"
      >
        <Bell className="h-4 w-4 text-platinum" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-platinum px-1 font-mono-tabular text-[10px] font-bold text-jet">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="rozzor-glass-surface absolute right-0 top-[calc(100%+8px)] z-50 w-80 overflow-hidden rounded-2xl border border-charcoal-light shadow-2xl sm:w-96">
          <div className="flex items-center justify-between border-b border-charcoal px-4 py-3">
            <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-platinum">
              Alerts ({unreadCount} unread)
            </h3>
            <div className="flex items-center gap-1.5">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => void handleMarkAll()}
                  className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] text-silver-light hover:bg-charcoal cursor-pointer"
                  title="Mark all read"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  <span>Read all</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleOpenPrefs}
                className="rounded p-1 text-silver-light hover:bg-charcoal cursor-pointer"
                aria-label="Notification preferences"
              >
                <Settings2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded p-1 text-silver-light hover:bg-charcoal cursor-pointer"
                aria-label="Close notifications"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {showPrefs && prefs ? (
            <div className="space-y-2 border-b border-charcoal bg-jet p-4 text-xs">
              <p className="font-semibold text-platinum">Notification Preferences</p>
              {(
                [
                  ['inAppOrders', 'New orders & status changes'],
                  ['inAppPayments', 'Google Pay verification alerts'],
                  ['inAppInventory', 'Low / out-of-stock alerts'],
                  ['inAppCustomers', 'New customer registrations'],
                  ['inAppSupport', 'Support tickets & returns'],
                  ['inAppReviews', 'Product reviews pending moderation'],
                  ['emailAlerts', 'Email alerts via Resend'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="flex items-center justify-between gap-2 text-silver-light cursor-pointer">
                  <span>{label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(prefs[key])}
                    onChange={() => void togglePref(key)}
                    className="accent-silver"
                  />
                </label>
              ))}
            </div>
          ) : null}

          <div className="max-h-80 overflow-y-auto divide-y divide-charcoal">
            {notifications.length === 0 ? (
              <p className="p-6 text-center text-xs text-silver-muted">No notifications yet.</p>
            ) : (
              notifications.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => void handleMarkRead(n.id)}
                  className={`block w-full px-4 py-3 text-left text-xs transition-colors hover:bg-charcoal/70 cursor-pointer ${
                    n.isRead ? 'opacity-65' : 'bg-charcoal-dark/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold text-platinum">{n.title}</span>
                    {!n.isRead && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-platinum" />}
                  </div>
                  <p className="mt-0.5 text-silver-muted">{n.message}</p>
                  <p className="mt-1 font-mono-tabular text-[10px] text-silver-dim">
                    {new Date(n.createdAt).toLocaleString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
