import { useEffect, useState, type FormEvent } from 'react';
import { Mail, Plus, Trash2 } from 'lucide-react';
import { useRozzor } from '../context/RozzorContext.tsx';
import { rozzorApi } from '../services/api.ts';
import {
  formatInr,
  type BusinessReport,
  type Coupon,
  type CouponDiscountType,
  type ReportPeriod,
  type SiteSettings,
  type StoreAnnouncement,
} from '../shared/types.ts';

export function CeoCouponsPanel() {
  const { showToast } = useRozzor();
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [form, setForm] = useState({
    code: '',
    description: '',
    discountType: 'percentage' as CouponDiscountType,
    discountValue: '10',
    minOrderInr: '1000',
    maxDiscountInr: '500',
    usageLimit: '',
  });

  const load = () => {
    rozzorApi
      .getCeoCoupons()
      .then((res) => setCoupons(res.coupons))
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await rozzorApi.createCoupon({
        code: form.code.trim().toUpperCase(),
        description: form.description.trim(),
        discountType: form.discountType,
        discountValue: Number(form.discountValue),
        minOrderInr: Number(form.minOrderInr) || 0,
        maxDiscountInr: form.maxDiscountInr ? Number(form.maxDiscountInr) : null,
        usageLimit: form.usageLimit ? Number(form.usageLimit) : null,
        perCustomerLimit: 1,
        startsAt: null,
        endsAt: null,
        isActive: true,
      });
      setForm({
        code: '',
        description: '',
        discountType: 'percentage',
        discountValue: '10',
        minOrderInr: '1000',
        maxDiscountInr: '500',
        usageLimit: '',
      });
      showToast('Coupon created.', 'success');
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not create coupon.', 'error');
    }
  };

  const handleToggle = async (c: Coupon) => {
    try {
      await rozzorApi.updateCoupon(c.id, { isActive: !c.isActive });
      showToast(`Coupon ${c.code} ${!c.isActive ? 'activated' : 'paused'}.`, 'success');
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await rozzorApi.deleteCoupon(id);
      showToast('Coupon deleted.', 'info');
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleCreate}
        className="grid gap-3 rounded-xl border border-charcoal-light bg-charcoal-dark p-6 sm:grid-cols-12"
      >
        <h2 className="sm:col-span-12 font-display text-xl font-semibold text-platinum">
          Create Coupon Code
        </h2>
        <input
          type="text"
          required
          placeholder="CODE (e.g. FESTIVE15)"
          value={form.code}
          onChange={(e) => setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
          className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 font-mono-tabular text-xs uppercase text-platinum sm:col-span-3"
        />
        <input
          type="text"
          required
          placeholder="Short description"
          value={form.description}
          onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
          className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-xs text-platinum sm:col-span-4"
        />
        <select
          value={form.discountType}
          onChange={(e) =>
            setForm((p) => ({ ...p, discountType: e.target.value as CouponDiscountType }))
          }
          className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-xs text-platinum sm:col-span-2"
        >
          <option value="percentage">Percent %</option>
          <option value="fixed">Fixed INR</option>
        </select>
        <input
          type="number"
          required
          min={1}
          placeholder="Value"
          value={form.discountValue}
          onChange={(e) => setForm((p) => ({ ...p, discountValue: e.target.value }))}
          className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 font-mono-tabular text-xs text-platinum sm:col-span-3"
        />
        <input
          type="number"
          min={0}
          placeholder="Min Order INR"
          value={form.minOrderInr}
          onChange={(e) => setForm((p) => ({ ...p, minOrderInr: e.target.value }))}
          className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 font-mono-tabular text-xs text-platinum sm:col-span-3"
        />
        <input
          type="number"
          min={0}
          placeholder="Max Discount INR"
          value={form.maxDiscountInr}
          onChange={(e) => setForm((p) => ({ ...p, maxDiscountInr: e.target.value }))}
          className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 font-mono-tabular text-xs text-platinum sm:col-span-3"
        />
        <input
          type="number"
          min={1}
          placeholder="Usage Limit (optional)"
          value={form.usageLimit}
          onChange={(e) => setForm((p) => ({ ...p, usageLimit: e.target.value }))}
          className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 font-mono-tabular text-xs text-platinum sm:col-span-3"
        />
        <button
          type="submit"
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-silver text-xs font-semibold text-jet hover:bg-platinum sm:col-span-3 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add Coupon</span>
        </button>
      </form>

      <div className="space-y-3">
        {coupons.map((c) => (
          <div
            key={c.id}
            className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-charcoal-light bg-charcoal-dark p-4 text-xs"
          >
            <div>
              <p className="font-mono-tabular text-sm font-bold text-platinum">
                {c.code}{' '}
                <span className="font-normal text-silver-muted">
                  ({c.discountType === 'percentage' ? `${c.discountValue}%` : formatInr(c.discountValue)})
                </span>
              </p>
              <p className="text-silver-muted">
                {c.description} · Min {formatInr(c.minOrderInr)} · Used {c.usedCount}
                {c.usageLimit ? ` / ${c.usageLimit}` : ''}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleToggle(c)}
                className={`rounded-lg px-3 py-1.5 font-semibold cursor-pointer ${
                  c.isActive
                    ? 'bg-silver text-jet'
                    : 'border border-charcoal-light text-silver-muted'
                }`}
              >
                {c.isActive ? 'Active' : 'Paused'}
              </button>
              <button
                type="button"
                onClick={() => void handleDelete(c.id)}
                className="rounded-lg p-2 text-silver-muted hover:bg-charcoal hover:text-platinum cursor-pointer"
                aria-label="Delete coupon"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function CeoAnnouncementsPanel() {
  const { showToast, refreshStorefront } = useRozzor();
  const [items, setItems] = useState<StoreAnnouncement[]>([]);
  const [message, setMessage] = useState('');
  const [linkLabel, setLinkLabel] = useState('');
  const [linkTarget, setLinkTarget] = useState('/catalog');

  const load = () => {
    rozzorApi
      .getCeoAnnouncements()
      .then((res) => setItems(res.announcements))
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await rozzorApi.createAnnouncement({
        message: message.trim(),
        linkLabel: linkLabel.trim() || undefined,
        linkTarget: linkTarget.trim() || undefined,
        isActive: true,
        startsAt: null,
        endsAt: null,
      });
      setMessage('');
      setLinkLabel('');
      showToast('Announcement created.', 'success');
      load();
      void refreshStorefront();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create announcement.', 'error');
    }
  };

  const handleToggle = async (item: StoreAnnouncement) => {
    try {
      await rozzorApi.updateAnnouncement(item.id, { isActive: !item.isActive });
      showToast('Announcement updated.', 'success');
      load();
      void refreshStorefront();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await rozzorApi.deleteAnnouncement(id);
      showToast('Announcement removed.', 'info');
      load();
      void refreshStorefront();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleCreate}
        className="grid gap-3 rounded-xl border border-charcoal-light bg-charcoal-dark p-6 sm:grid-cols-12"
      >
        <h2 className="sm:col-span-12 font-display text-xl font-semibold text-platinum">
          Store Announcement Banner
        </h2>
        <input
          type="text"
          required
          placeholder="Announcement message shown above storefront..."
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-xs text-platinum sm:col-span-6"
        />
        <input
          type="text"
          placeholder="Link label (optional)"
          value={linkLabel}
          onChange={(e) => setLinkLabel(e.target.value)}
          className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-xs text-platinum sm:col-span-2"
        />
        <input
          type="text"
          placeholder="/catalog"
          value={linkTarget}
          onChange={(e) => setLinkTarget(e.target.value)}
          className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-xs text-platinum sm:col-span-2"
        />
        <button
          type="submit"
          className="h-10 rounded-lg bg-silver text-xs font-semibold text-jet hover:bg-platinum sm:col-span-2 cursor-pointer"
        >
          Publish
        </button>
      </form>

      <div className="space-y-3">
        {items.map((item) => (
          <div
            key={item.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-charcoal-light bg-charcoal-dark p-4 text-xs"
          >
            <div>
              <p className="font-semibold text-platinum">{item.message}</p>
              {item.linkLabel && (
                <p className="text-silver-muted">
                  Link: {item.linkLabel} → {item.linkTarget}
                </p>
              )}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void handleToggle(item)}
                className={`rounded-lg px-3 py-1.5 font-semibold cursor-pointer ${
                  item.isActive
                    ? 'bg-silver text-jet'
                    : 'border border-charcoal-light text-silver-muted'
                }`}
              >
                {item.isActive ? 'Live' : 'Hidden'}
              </button>
              <button
                type="button"
                onClick={() => void handleDelete(item.id)}
                className="rounded-lg p-2 text-silver-muted hover:bg-charcoal hover:text-platinum cursor-pointer"
                aria-label="Delete announcement"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function CeoPaymentsAndShippingPanel({
  settings,
  onSaved,
}: {
  settings: SiteSettings | null;
  onSaved: () => Promise<void>;
}) {
  const { showToast, refreshStorefront } = useRozzor();
  const [gpayPhone, setGpayPhone] = useState(settings?.gpayMerchantPhone ?? '');
  const [gpayName, setGpayName] = useState(settings?.gpayMerchantName ?? 'ROZZOR');
  const [gpayUpiId, setGpayUpiId] = useState(settings?.gpayUpiId ?? '');
  const [shippingFee, setShippingFee] = useState(String(settings?.shippingFeeInr ?? 99));
  const [freeAbove, setFreeAbove] = useState(String(settings?.freeShippingAboveInr ?? 1999));
  const [deliveryNote, setDeliveryNote] = useState(
    settings?.estimatedDeliveryNote ?? 'Dispatched within 1–2 business days'
  );
  const [ceoEmail, setCeoEmail] = useState(settings?.ceoNotificationEmail ?? '');
  const [managerEmail, setManagerEmail] = useState(settings?.managerNotificationEmail ?? '');
  const [expiryMins, setExpiryMins] = useState(String(settings?.reservationExpiryMinutes ?? 30));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!settings) return;
    setGpayPhone(settings.gpayMerchantPhone ?? '');
    setGpayName(settings.gpayMerchantName ?? 'ROZZOR');
    setGpayUpiId(settings.gpayUpiId ?? '');
    setShippingFee(String(settings.shippingFeeInr ?? 99));
    setFreeAbove(String(settings.freeShippingAboveInr ?? 1999));
    setDeliveryNote(settings.estimatedDeliveryNote ?? 'Dispatched within 1–2 business days');
    setCeoEmail(settings.ceoNotificationEmail ?? '');
    setManagerEmail(settings.managerNotificationEmail ?? '');
    setExpiryMins(String(settings.reservationExpiryMinutes ?? 30));
  }, [settings]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await rozzorApi.updateSettings({
        gpayMerchantPhone: gpayPhone.trim(),
        gpayMerchantName: gpayName.trim(),
        gpayUpiId: gpayUpiId.trim(),
        shippingFeeInr: Math.max(0, Number(shippingFee) || 0),
        freeShippingAboveInr: Math.max(0, Number(freeAbove) || 0),
        estimatedDeliveryNote: deliveryNote.trim(),
        ceoNotificationEmail: ceoEmail.trim(),
        managerNotificationEmail: managerEmail.trim(),
        reservationExpiryMinutes: Math.max(10, Math.min(240, Number(expiryMins) || 30)),
      });
      showToast('Payment, shipping & notification settings saved.', 'success');
      await Promise.all([onSaved(), refreshStorefront()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className="space-y-6 rounded-xl border border-charcoal-light bg-charcoal-dark p-6"
    >
      <div>
        <h2 className="font-display text-xl font-semibold text-platinum">
          Google Pay, Shipping &amp; Alert Email Settings
        </h2>
        <p className="mt-1 text-xs text-silver-muted">
          No phone number is hardcoded. Leave Google Pay phone blank to disable GPay checkout cleanly and allow COD only.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label className="block text-xs text-silver-light">Merchant Google Pay Phone</label>
          <input
            type="tel"
            value={gpayPhone}
            onChange={(e) => setGpayPhone(e.target.value)}
            placeholder="+91 98XXXXXXXX"
            className="mt-1 h-10 w-full rounded-lg border border-charcoal-light bg-jet px-3 font-mono-tabular text-xs text-platinum"
          />
        </div>
        <div>
          <label className="block text-xs text-silver-light">Merchant Display Name</label>
          <input
            type="text"
            value={gpayName}
            onChange={(e) => setGpayName(e.target.value)}
            className="mt-1 h-10 w-full rounded-lg border border-charcoal-light bg-jet px-3 text-xs text-platinum"
          />
        </div>
        <div>
          <label className="block text-xs text-silver-light">Optional UPI ID (for deep link)</label>
          <input
            type="text"
            value={gpayUpiId}
            onChange={(e) => setGpayUpiId(e.target.value)}
            placeholder="merchant@okaxis"
            className="mt-1 h-10 w-full rounded-lg border border-charcoal-light bg-jet px-3 text-xs text-platinum"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label className="block text-xs text-silver-light">Flat Shipping Fee (INR)</label>
          <input
            type="number"
            min={0}
            value={shippingFee}
            onChange={(e) => setShippingFee(e.target.value)}
            className="mt-1 h-10 w-full rounded-lg border border-charcoal-light bg-jet px-3 font-mono-tabular text-xs text-platinum"
          />
        </div>
        <div>
          <label className="block text-xs text-silver-light">Free Shipping Threshold (INR)</label>
          <input
            type="number"
            min={0}
            value={freeAbove}
            onChange={(e) => setFreeAbove(e.target.value)}
            className="mt-1 h-10 w-full rounded-lg border border-charcoal-light bg-jet px-3 font-mono-tabular text-xs text-platinum"
          />
        </div>
        <div>
          <label className="block text-xs text-silver-light">GPay Hold Expiry (Minutes)</label>
          <input
            type="number"
            min={10}
            max={240}
            value={expiryMins}
            onChange={(e) => setExpiryMins(e.target.value)}
            className="mt-1 h-10 w-full rounded-lg border border-charcoal-light bg-jet px-3 font-mono-tabular text-xs text-platinum"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label className="block text-xs text-silver-light">Estimated Delivery Note</label>
          <input
            type="text"
            value={deliveryNote}
            onChange={(e) => setDeliveryNote(e.target.value)}
            className="mt-1 h-10 w-full rounded-lg border border-charcoal-light bg-jet px-3 text-xs text-platinum"
          />
        </div>
        <div>
          <label className="block text-xs text-silver-light">CEO Notification Email</label>
          <input
            type="email"
            value={ceoEmail}
            onChange={(e) => setCeoEmail(e.target.value)}
            placeholder="ceo@yourdomain.com"
            className="mt-1 h-10 w-full rounded-lg border border-charcoal-light bg-jet px-3 text-xs text-platinum"
          />
        </div>
        <div>
          <label className="block text-xs text-silver-light">Manager Notification Email</label>
          <input
            type="email"
            value={managerEmail}
            onChange={(e) => setManagerEmail(e.target.value)}
            placeholder="manager@yourdomain.com"
            className="mt-1 h-10 w-full rounded-lg border border-charcoal-light bg-jet px-3 text-xs text-platinum"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={saving}
        className="rounded-lg bg-silver px-6 py-2.5 text-xs font-semibold text-jet hover:bg-platinum disabled:opacity-50 cursor-pointer"
      >
        {saving ? 'Saving...' : 'Save Storefront & Payment Settings'}
      </button>
    </form>
  );
}

export function CeoBusinessReportsPanel() {
  const { showToast } = useRozzor();
  const [period, setPeriod] = useState<ReportPeriod>('daily');
  const [report, setReport] = useState<BusinessReport | null>(null);
  const [emailing, setEmailing] = useState(false);

  useEffect(() => {
    rozzorApi
      .getBusinessReport(period)
      .then((res) => setReport(res.report))
      .catch(() => setReport(null));
  }, [period]);

  const handleEmailReport = async () => {
    setEmailing(true);
    try {
      const res = await rozzorApi.emailBusinessReport(period);
      showToast(
        res.delivered
          ? `${period} report emailed to ${res.sentTo}.`
          : `${period} report prepared for ${res.sentTo} (check email provider config).`,
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not email report.', 'error');
    } finally {
      setEmailing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          {(['daily', 'weekly', 'monthly'] as ReportPeriod[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`rounded-lg px-4 py-2 text-xs font-semibold uppercase cursor-pointer ${
                period === p
                  ? 'bg-silver text-jet'
                  : 'border border-charcoal-light bg-charcoal-dark text-silver-light'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
        <button
          type="button"
          disabled={emailing}
          onClick={() => void handleEmailReport()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-silver px-4 py-2 text-xs font-semibold text-jet hover:bg-platinum disabled:opacity-50 cursor-pointer"
        >
          <Mail className="h-3.5 w-3.5" />
          <span>{emailing ? 'Sending...' : `Email ${period} Report to CEO`}</span>
        </button>
      </div>

      {report ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              { label: 'Total Orders', value: report.totalOrders },
              { label: 'Gross Revenue', value: formatInr(report.revenueInr) },
              { label: 'COD Orders', value: `${report.codOrders} (${formatInr(report.codValueInr)})` },
              { label: 'GPay Paid', value: `${report.gpayOrders} (${formatInr(report.gpayPaidInr)})` },
              { label: 'Pending GPay Verify', value: report.gpayPendingVerification },
              { label: 'New Customers', value: report.newCustomers },
              { label: 'Cancelled Orders', value: report.cancelledOrders },
              { label: 'Low Stock / Out Variants', value: `${report.lowStockProducts} / ${report.outOfStockVariants}` },
            ].map((item) => (
              <div key={item.label} className="rounded-xl border border-charcoal-light bg-charcoal-dark p-4">
                <p className="text-xs text-silver-muted">{item.label}</p>
                <p className="mt-1.5 font-mono-tabular text-lg font-semibold text-platinum">
                  {item.value}
                </p>
              </div>
            ))}
          </div>

          {report.topProducts.length > 0 && (
            <div className="rounded-xl border border-charcoal-light bg-charcoal-dark p-6">
              <h3 className="font-display text-lg font-semibold text-platinum">Top Selling Products</h3>
              <ul className="mt-3 divide-y divide-charcoal text-xs">
                {report.topProducts.map((tp) => (
                  <li key={tp.productId} className="flex justify-between py-2.5">
                    <span className="text-platinum">{tp.name}</span>
                    <span className="font-mono-tabular text-silver-light">
                      {tp.units} units · {formatInr(tp.revenueInr)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : (
        <p className="text-xs text-silver-muted">Loading report data…</p>
      )}
    </div>
  );
}
