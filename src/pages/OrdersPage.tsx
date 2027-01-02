import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileText,
  MapPin,
  RefreshCw,
  RotateCcw,
  Smartphone,
  Truck,
  X,
  XCircle,
} from 'lucide-react';
import { useRozzor } from '../context/RozzorContext.tsx';
import { rozzorApi } from '../services/api.ts';
import {
  formatInr,
  isOrderCancellableByCustomer,
  isOrderReturnEligible,
  normalizeOrderStageIndex,
  ORDER_STATUS_LABELS,
  ORDER_TIMELINE_STEPS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  type Order,
} from '../shared/types.ts';
import { AmbientBackdrop } from '../components/AmbientBackdrop.tsx';
import { InvoiceModal } from '../components/InvoiceModal.tsx';
import { applySeoMeta } from '../lib/seo.ts';

function formatGenuineTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getSafeTrackingUrl(raw?: string): string | null {
  if (!raw || !raw.trim()) return null;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export function OrdersPage() {
  const { user, paymentConfig, navigate, setContactModalOpen, showToast, refreshStorefront } = useRozzor();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);

  // Payment claim per order
  const [refInputs, setRefInputs] = useState<Record<string, string>>({});
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);

  // Return request modal
  const [returnOrder, setReturnOrder] = useState<Order | null>(null);
  const [returnReason, setReturnReason] = useState('');
  const [submittingReturn, setSubmittingReturn] = useState(false);

  // Cancel confirmation modal
  const [cancelOrder, setCancelOrder] = useState<Order | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const loadOrders = () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    rozzorApi
      .getMyOrders()
      .then((res) => {
        setOrders(res.orders);
        if (res.orders.length > 0 && !expandedId) {
          setExpandedId(res.orders[0].id);
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load orders.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    applySeoMeta({
      title: 'Orders & Tracking — ROZZOR',
      description: 'Track your ROZZOR orders, submit Google Pay references, cancel before dispatch, or request returns.',
    });
  }, []);

  useEffect(() => {
    loadOrders();
  }, [user]);

  const handlePaymentClaim = async (order: Order, e: FormEvent) => {
    e.preventDefault();
    const ref = (refInputs[order.id] ?? '').trim();
    if (ref.length < 6 || busyOrderId) return;
    setBusyOrderId(order.id);
    try {
      const res = await rozzorApi.submitPaymentClaim(order.id, {
        reference: ref,
        customerEmail: order.customerEmail,
      });
      setOrders((prev) => prev.map((o) => (o.id === order.id ? res.order : o)));
      setRefInputs((prev) => ({ ...prev, [order.id]: '' }));
      showToast('Payment reference submitted — verification required.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not submit payment reference.', 'error');
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleRetryPayment = async (order: Order) => {
    if (busyOrderId) return;
    setBusyOrderId(order.id);
    try {
      const res = await rozzorApi.retryOrderPayment(order.id);
      setOrders((prev) => prev.map((o) => (o.id === order.id ? res.order : o)));
      showToast('Payment reservation refreshed for Google Pay.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not retry payment.', 'error');
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleConfirmCancel = async (e: FormEvent) => {
    e.preventDefault();
    if (!cancelOrder || cancelling) return;
    setCancelling(true);
    try {
      const res = await rozzorApi.cancelMyOrder(cancelOrder.id, cancelReason.trim() || undefined);
      setOrders((prev) => prev.map((o) => (o.id === cancelOrder.id ? res.order : o)));
      setCancelOrder(null);
      setCancelReason('');
      await refreshStorefront();
      showToast(`Order ${res.order.orderNumber} cancelled and stock restored.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not cancel order.', 'error');
    } finally {
      setCancelling(false);
    }
  };

  const handleSubmitReturn = async (e: FormEvent) => {
    e.preventDefault();
    if (!returnOrder || !returnReason.trim() || submittingReturn) return;
    setSubmittingReturn(true);
    try {
      await rozzorApi.requestOrderReturn(returnOrder.id, returnReason.trim());
      setReturnOrder(null);
      setReturnReason('');
      loadOrders();
      showToast('Return request submitted for review.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not submit return request.', 'error');
    } finally {
      setSubmittingReturn(false);
    }
  };

  return (
    <main className="relative overflow-x-clip">
      {invoiceOrder && (
        <InvoiceModal order={invoiceOrder} onClose={() => setInvoiceOrder(null)} />
      )}

      {/* Cancel Confirmation Modal */}
      {cancelOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <button
            type="button"
            onClick={() => setCancelOrder(null)}
            className="fixed inset-0 bg-jet-deep/80 backdrop-blur-[2px] cursor-pointer"
            aria-label="Close cancel modal"
          />
          <form
            onSubmit={handleConfirmCancel}
            className="rozzor-glass-surface rozzor-squircle relative z-10 w-full max-w-md space-y-4 p-6"
          >
            <div className="flex items-start justify-between">
              <div>
                <h2 className="font-display text-xl font-semibold text-platinum">Cancel Order</h2>
                <p className="mt-0.5 font-mono-tabular text-xs text-silver-muted">{cancelOrder.orderNumber}</p>
              </div>
              <button
                type="button"
                onClick={() => setCancelOrder(null)}
                className="rozzor-glass-btn rounded-full p-1.5 cursor-pointer"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs leading-relaxed text-silver-muted">
              Because this order has not been dispatched yet, cancelling will immediately release reserved/deducted inventory back into stock.
            </p>
            <div>
              <label htmlFor="cancel-reason" className="block text-xs font-medium text-silver-light">
                Reason (optional)
              </label>
              <textarea
                id="cancel-reason"
                rows={3}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="e.g., ordered wrong size"
                className="mt-1 w-full rounded-lg border border-charcoal-light bg-jet px-3 py-2 text-sm text-platinum focus:border-silver focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCancelOrder(null)}
                className="rozzor-glass-btn rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Keep Order
              </button>
              <button
                type="submit"
                disabled={cancelling}
                className="rounded-lg bg-platinum px-4 py-2 text-xs font-semibold text-jet disabled:opacity-50 cursor-pointer"
              >
                {cancelling ? 'Cancelling...' : 'Confirm Cancellation'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Return Request Modal */}
      {returnOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <button
            type="button"
            onClick={() => setReturnOrder(null)}
            className="fixed inset-0 bg-jet-deep/80 backdrop-blur-[2px] cursor-pointer"
            aria-label="Close return modal"
          />
          <form
            onSubmit={handleSubmitReturn}
            className="rozzor-glass-surface rozzor-squircle relative z-10 w-full max-w-md space-y-4 p-6"
          >
            <div className="flex items-start justify-between">
              <div>
                <h2 className="font-display text-xl font-semibold text-platinum">Request Return</h2>
                <p className="mt-0.5 font-mono-tabular text-xs text-silver-muted">{returnOrder.orderNumber}</p>
              </div>
              <button
                type="button"
                onClick={() => setReturnOrder(null)}
                className="rozzor-glass-btn rounded-full p-1.5 cursor-pointer"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label htmlFor="return-reason" className="block text-xs font-medium text-silver-light">
                Why would you like to return this order?
              </label>
              <textarea
                id="return-reason"
                required
                rows={4}
                value={returnReason}
                onChange={(e) => setReturnReason(e.target.value)}
                placeholder="Describe size issue, damage, or fabric concern..."
                className="mt-1 w-full rounded-lg border border-charcoal-light bg-jet px-3 py-2 text-sm text-platinum focus:border-silver focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReturnOrder(null)}
                className="rozzor-glass-btn rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingReturn}
                className="rounded-lg bg-platinum px-4 py-2 text-xs font-semibold text-jet disabled:opacity-50 cursor-pointer"
              >
                {submittingReturn ? 'Submitting...' : 'Submit Return Request'}
              </button>
            </div>
          </form>
        </div>
      )}

      <section className="relative overflow-hidden border-b border-charcoal">
        <AmbientBackdrop variant="subtle" />
        <div className="relative z-10 mx-auto max-w-5xl px-4 pb-7 pt-8 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-silver-muted transition-colors hover:text-platinum cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Storefront</span>
          </button>
          <p className="font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.16em] text-silver">
            Order History, Payments &amp; Dispatch Updates
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-semibold tracking-tight text-platinum sm:text-4xl">
            Orders
          </h1>
        </div>
      </section>

      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        {!user ? (
          <div className="editorial-card-surface mt-4 rounded-3xl p-12 text-center">
            <h2 className="font-display text-2xl font-semibold text-platinum">
              Sign in to view &amp; track your orders
            </h2>
            <p className="mt-2 text-sm text-silver-muted">
              Sign in with Google, GitHub, or email to inspect your live step-by-step parcel progress and invoices.
            </p>
            <button
              type="button"
              onClick={() => navigate('/account')}
              className="mt-6 rounded-xl bg-silver px-6 py-3 text-sm font-medium text-jet transition-colors hover:bg-platinum cursor-pointer"
            >
              Go to Account Sign In
            </button>
          </div>
        ) : loading ? (
          <div className="mt-4 space-y-4">
            {[1, 2].map((n) => (
              <div key={n} className="rozzor-skeleton h-28 rounded-2xl" />
            ))}
          </div>
        ) : error ? (
          <div className="mt-4 rounded-2xl border border-silver/40 bg-charcoal p-6 text-sm text-platinum">
            {error}
          </div>
        ) : orders.length === 0 ? (
          <div className="editorial-card-surface rozzor-squircle mt-4 p-12 text-center">
            <h2 className="font-display text-xl font-semibold text-platinum">
              No orders placed under this account yet
            </h2>
            <p className="mt-2 text-sm text-silver-muted">
              Place an order from your shopping cart to follow live checkpoints, dispatch timestamps, and GST invoices here.
            </p>
            <button
              type="button"
              onClick={() => navigate('/catalog')}
              className="rozzor-glass-btn-solid rozzor-squircle-sm mt-6 px-5 py-2.5 text-sm font-semibold cursor-pointer"
            >
              Browse Catalogue
            </button>
          </div>
        ) : (
          <div className="mt-4 space-y-5">
            {orders.map((order) => {
              const expanded = expandedId === order.id;
              const currentStepIndex = normalizeOrderStageIndex(order.status);
              const progressPct =
                order.status === 'cancelled'
                  ? 0
                  : currentStepIndex <= 0
                    ? 10
                    : Math.round(((currentStepIndex + 1) / ORDER_TIMELINE_STEPS.length) * 100);
              const cancellable = isOrderCancellableByCustomer(order.status);
              const returnable = isOrderReturnEligible(order.status);
              const isGpayPending =
                order.paymentMethod === 'gpay' &&
                order.status !== 'cancelled' &&
                order.paymentStatus !== 'paid' &&
                order.paymentStatus !== 'refunded';

              return (
                <div
                  key={order.id}
                  className="editorial-card-surface rozzor-squircle overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedId(expanded ? null : order.id)}
                    className="flex w-full flex-wrap items-center justify-between gap-4 px-6 py-4 text-left hover:bg-charcoal/40 cursor-pointer"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-mono-tabular text-sm font-bold text-platinum">
                          {order.orderNumber}
                        </p>
                        <span className="rounded-full border border-charcoal-light bg-jet px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-silver-light">
                          {ORDER_STATUS_LABELS[order.status]}
                        </span>
                        <span className="rounded-full border border-silver/35 bg-charcoal px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-platinum">
                          {PAYMENT_STATUS_LABELS[order.paymentStatus]}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-silver-muted">
                        Ordered{' '}
                        {new Date(order.createdAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}{' '}
                        · {order.items.reduce((sum, item) => sum + item.quantity, 0)} item(s) ·{' '}
                        {PAYMENT_METHOD_LABELS[order.paymentMethod ?? 'cod']}
                      </p>
                    </div>

                    <div className="flex items-center gap-4">
                      <span className="font-mono-tabular text-base font-bold text-platinum">
                        {formatInr(order.totalInr ?? order.subtotalInr)}
                      </span>
                      {expanded ? (
                        <ChevronUp className="h-4 w-4 text-silver-muted" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-silver-muted" />
                      )}
                    </div>
                  </button>

                  {expanded && (
                    <div className="border-t border-charcoal bg-jet/50 px-6 py-6 text-sm">
                      {/* Google Pay action panel */}
                      {isGpayPending && (
                        <div className="rozzor-glass-surface rozzor-squircle-md mb-6 space-y-3 p-4 text-xs">
                          <div className="flex items-start gap-2.5">
                            <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-platinum" />
                            <div className="min-w-0 flex-1">
                              <p className="font-semibold text-platinum">
                                Google Pay Payment — {PAYMENT_STATUS_LABELS[order.paymentStatus]}
                              </p>
                              <p className="mt-0.5 text-silver-muted">
                                Amount: <strong className="font-mono-tabular text-platinum">{formatInr(order.totalInr)}</strong>
                                {paymentConfig?.gpayMerchantPhone
                                  ? ` · Send to ${paymentConfig.gpayMerchantPhone}`
                                  : ''}
                                {order.paymentReference
                                  ? ` · Submitted Ref: ${order.paymentReference}`
                                  : ''}
                              </p>
                            </div>
                          </div>

                          {(order.paymentStatus === 'pending' || order.paymentStatus === 'pending_provider') && (
                            <form
                              onSubmit={(e) => handlePaymentClaim(order, e)}
                              className="flex flex-col gap-2 sm:flex-row"
                            >
                              <input
                                type="text"
                                required
                                minLength={6}
                                value={refInputs[order.id] ?? ''}
                                onChange={(e) =>
                                  setRefInputs((prev) => ({ ...prev, [order.id]: e.target.value }))
                                }
                                placeholder="Enter Google Pay UTR / Reference ID"
                                className="h-9 flex-1 rounded-lg border border-charcoal-light bg-jet px-3 font-mono-tabular text-xs text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                              />
                              <button
                                type="submit"
                                disabled={busyOrderId === order.id}
                                className="rozzor-glass-btn-solid rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                              >
                                Submit Reference
                              </button>
                            </form>
                          )}

                          {(order.paymentStatus === 'failed' || order.paymentStatus === 'cancelled') && (
                            <button
                              type="button"
                              disabled={busyOrderId === order.id}
                              onClick={() => handleRetryPayment(order)}
                              className="rozzor-glass-btn inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                              <span>Retry Google Pay</span>
                            </button>
                          )}
                        </div>
                      )}

                      {/* Status Timeline */}
                      {order.status === 'cancelled' ? (
                        <div className="rozzor-squircle-sm mb-6 flex items-center gap-3 border border-silver/40 bg-charcoal p-4">
                          <XCircle className="h-5 w-5 shrink-0 text-silver" />
                          <div>
                            <p className="font-semibold text-platinum">Order Cancelled</p>
                            <p className="text-xs text-silver-muted">
                              {order.cancelledReason || 'Inventory has been released back to stock.'}
                              {order.cancelledAt ? ` · ${formatGenuineTimestamp(order.cancelledAt)}` : ''}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <div className="rozzor-glass-surface rozzor-squircle-md mb-6 p-5">
                          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                            <p className="font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.16em] text-silver-dim">
                              Fulfilment Timeline · {ORDER_STATUS_LABELS[order.status]}
                            </p>
                            <span className="font-mono-tabular text-xs font-medium text-silver">
                              Updated: {formatGenuineTimestamp(order.updatedAt)}
                            </span>
                          </div>

                          <div className="mb-5 hidden h-1.5 w-full overflow-hidden rounded-full bg-charcoal sm:block">
                            <div
                              className="h-full rounded-full bg-platinum transition-all duration-500"
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-3 sm:grid-cols-7">
                            {ORDER_TIMELINE_STEPS.map((step, idx) => {
                              const reached = currentStepIndex >= idx;
                              const isCurrent = currentStepIndex === idx;
                              return (
                                <div key={step.key} className="flex flex-col items-start gap-1.5 sm:items-center sm:text-center">
                                  <div
                                    className={`flex h-7 w-7 items-center justify-center rounded-full border text-[10px] font-bold ${
                                      isCurrent
                                        ? 'border-platinum bg-platinum text-jet ring-4 ring-silver/20'
                                        : reached
                                          ? 'border-silver bg-silver text-jet'
                                          : 'border-charcoal-light bg-charcoal-dark text-silver-dim'
                                    }`}
                                  >
                                    {reached && !isCurrent ? <Check className="h-3.5 w-3.5" strokeWidth={2.5} /> : idx + 1}
                                  </div>
                                  <p className={`text-[11px] leading-tight font-medium ${reached ? 'text-platinum' : 'text-silver-dim'}`}>
                                    {step.label}
                                  </p>
                                </div>
                              );
                            })}
                          </div>

                          {/* Real status history events */}
                          {order.statusTimeline && order.statusTimeline.length > 0 && (
                            <ul className="mt-5 space-y-2 border-t border-charcoal pt-4 text-xs">
                              {order.statusTimeline.map((evt, idx) => (
                                <li key={`${order.id}-evt-${idx}`} className="flex flex-wrap items-baseline justify-between gap-2">
                                  <span className="text-silver-light">
                                    <strong className="text-platinum">{ORDER_STATUS_LABELS[evt.status] ?? evt.status}</strong>
                                    {evt.note ? ` — ${evt.note}` : ''}
                                  </span>
                                  <span className="font-mono-tabular text-[11px] text-silver-dim">
                                    {formatGenuineTimestamp(evt.timestamp)}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          )}

                          {(order.trackingCarrier || order.trackingNumber || getSafeTrackingUrl(order.trackingUrl)) && (
                            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-charcoal-light bg-jet px-4 py-3 text-xs">
                              <div className="flex flex-wrap items-center gap-3 text-silver-light">
                                <Truck className="h-4 w-4 shrink-0 text-silver" />
                                <span>
                                  {order.trackingCarrier && (
                                    <>
                                      Carrier: <strong className="text-platinum">{order.trackingCarrier}</strong>
                                    </>
                                  )}
                                  {order.trackingCarrier && order.trackingNumber ? ' · ' : ''}
                                  {order.trackingNumber && (
                                    <>
                                      Tracking ID:{' '}
                                      <strong className="font-mono-tabular text-platinum">
                                        {order.trackingNumber}
                                      </strong>
                                    </>
                                  )}
                                </span>
                              </div>
                              {getSafeTrackingUrl(order.trackingUrl) && (
                                <a
                                  href={getSafeTrackingUrl(order.trackingUrl)!}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 font-semibold text-platinum underline decoration-silver/50 underline-offset-2 hover:text-silver"
                                >
                                  <span>Track Shipment</span>
                                  <ExternalLink className="h-3.5 w-3.5" />
                                </a>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Order Items */}
                      <ul className="divide-y divide-charcoal">
                        {order.items.map((item, idx) => (
                          <li key={`${order.id}-${idx}`} className="flex justify-between gap-4 py-2.5">
                            <div>
                              <p className="font-medium text-platinum">{item.productName}</p>
                              <p className="text-xs text-silver-muted">
                                {item.variantLabel} × {item.quantity}
                              </p>
                            </div>
                            <span className="font-mono-tabular text-silver-light">
                              {formatInr(item.lineTotalInr)}
                            </span>
                          </li>
                        ))}
                      </ul>

                      <dl className="mt-4 space-y-1 border-t border-charcoal pt-3 text-xs">
                        <div className="flex justify-between text-silver-muted">
                          <dt>Subtotal</dt>
                          <dd className="font-mono-tabular">{formatInr(order.subtotalInr)}</dd>
                        </div>
                        {order.discountInr > 0 && (
                          <div className="flex justify-between text-silver-bright">
                            <dt>Promotion Discount</dt>
                            <dd className="font-mono-tabular">-{formatInr(order.discountInr)}</dd>
                          </div>
                        )}
                        {(order.couponDiscountInr ?? 0) > 0 && (
                          <div className="flex justify-between text-silver-bright">
                            <dt>Coupon ({order.couponCode})</dt>
                            <dd className="font-mono-tabular">-{formatInr(order.couponDiscountInr ?? 0)}</dd>
                          </div>
                        )}
                        <div className="flex justify-between text-silver-muted">
                          <dt>Shipping</dt>
                          <dd className="font-mono-tabular">
                            {(order.shippingFeeInr ?? 0) === 0 ? 'Free' : formatInr(order.shippingFeeInr ?? 0)}
                          </dd>
                        </div>
                        <div className="flex justify-between pt-1 text-sm font-semibold text-platinum">
                          <dt>Total</dt>
                          <dd className="font-mono-tabular">
                            {formatInr(order.totalInr ?? order.subtotalInr)}
                          </dd>
                        </div>
                      </dl>

                      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-charcoal pt-4">
                        <p className="flex items-start gap-1.5 text-xs text-silver-muted">
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-silver" />
                          <span>
                            {order.shippingAddress}
                            {order.fulfillmentNote ? ` · Note: ${order.fulfillmentNote}` : ''}
                          </span>
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                          {cancellable && (
                            <button
                              type="button"
                              onClick={() => {
                                setCancelOrder(order);
                                setCancelReason('');
                              }}
                              className="rozzor-glass-btn rozzor-squircle-sm inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold cursor-pointer"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              <span>Cancel Order</span>
                            </button>
                          )}
                          {returnable && (
                            <button
                              type="button"
                              onClick={() => {
                                setReturnOrder(order);
                                setReturnReason('');
                              }}
                              className="rozzor-glass-btn rozzor-squircle-sm inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold cursor-pointer"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              <span>Request Return</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setContactModalOpen(true)}
                            className="rozzor-glass-btn rozzor-squircle-sm px-3.5 py-2 text-xs font-semibold cursor-pointer"
                          >
                            Need Help?
                          </button>
                          <button
                            type="button"
                            onClick={() => setInvoiceOrder(order)}
                            className="rozzor-glass-btn-solid rozzor-squircle-sm inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold cursor-pointer"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            <span>View Tax Invoice</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
