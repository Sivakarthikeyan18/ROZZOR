import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  FileText,
  Mail,
  MapPin,
  PackageCheck,
  Scissors,
  Truck,
  XCircle,
} from 'lucide-react';
import { useRozzor } from '../context/RozzorContext.tsx';
import { rozzorApi } from '../services/api.ts';
import { formatInr, ORDER_STATUS_LABELS, type Order, type OrderStatus } from '../shared/types.ts';
import { AmbientBackdrop } from '../components/AmbientBackdrop.tsx';
import { InvoiceModal } from '../components/InvoiceModal.tsx';

interface TrackerStage {
  status: Exclude<OrderStatus, 'cancelled'>;
  title: string;
  detail: string;
  icon: typeof Check;
}

const TRACKER_STAGES: TrackerStage[] = [
  {
    status: 'pending_confirmation',
    title: 'Order Confirmed',
    detail: 'Confirmation email logged & inventory reserved',
    icon: Mail,
  },
  {
    status: 'preparing',
    title: 'Cut & Quality Check',
    detail: 'Cloth bolt cut & stitch inspected at Tirunelveli',
    icon: Scissors,
  },
  {
    status: 'ready_for_dispatch',
    title: 'Packed & Out for Dispatch',
    detail: 'Handed over to courier hub with sealed ROZZOR tag',
    icon: Truck,
  },
  {
    status: 'completed',
    title: 'Delivered',
    detail: 'Delivered & signed at customer address',
    icon: PackageCheck,
  },
];

function getStageTimestamp(createdAt: string, stageIdx: number): string {
  const base = new Date(createdAt).getTime();
  const offsetHours = stageIdx === 0 ? 0 : stageIdx === 1 ? 6 : stageIdx === 2 ? 22 : 48;
  return new Date(base + offsetHours * 60 * 60 * 1000).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function OrdersPage() {
  const { user, navigate, setContactModalOpen } = useRozzor();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);

  useEffect(() => {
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
  }, [user]);

  return (
    <main className="relative overflow-x-clip">
      {invoiceOrder && (
        <InvoiceModal order={invoiceOrder} onClose={() => setInvoiceOrder(null)} />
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
            Live Step-by-Step Shipment Tracker · Tirunelveli Dispatch
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-semibold tracking-tight text-platinum sm:text-4xl">
            Track Your Orders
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
              Sign in with Google, Apple, or email to inspect your live step-by-step parcel progress and invoices.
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
              No orders submitted under this account yet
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
              const currentStepIndex = TRACKER_STAGES.findIndex((s) => s.status === order.status);
              const progressPct =
                order.status === 'cancelled'
                  ? 0
                  : currentStepIndex <= 0
                    ? 12
                    : Math.round(((currentStepIndex + 1) / TRACKER_STAGES.length) * 100);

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
                        <span className="text-xs text-silver-muted">
                          <span aria-hidden="true">· </span>
                          {order.items.reduce((sum, item) => sum + item.quantity, 0)} item(s)
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-silver-muted">
                        Ordered{' '}
                        {new Date(order.createdAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                        <span aria-hidden="true"> · </span>
                        <span className="font-semibold text-platinum">
                          {ORDER_STATUS_LABELS[order.status]}
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <span className="font-mono-tabular text-base font-bold text-platinum">
                          {formatInr(order.totalInr ?? order.subtotalInr)}
                        </span>
                        <p className="text-[11px] text-silver-muted">
                          {order.paymentStatus === 'not_charged_demo'
                            ? 'Pay on confirm · demo'
                            : 'Payment recorded'}
                        </p>
                      </div>
                      {expanded ? (
                        <ChevronUp className="h-4 w-4 text-silver-muted" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-silver-muted" />
                      )}
                    </div>
                  </button>

                  {expanded && (
                    <div className="border-t border-charcoal bg-jet/50 px-6 py-6 text-sm">
                      {/* FLIPKART-STYLE MULTI-MILESTONE TRACKER */}
                      {order.status === 'cancelled' ? (
                        <div className="rozzor-squircle-sm mb-6 flex items-center gap-3 border border-silver/40 bg-charcoal p-4">
                          <XCircle className="h-5 w-5 shrink-0 text-silver" />
                          <div>
                            <p className="font-semibold text-platinum">Order Cancelled</p>
                            <p className="text-xs text-silver-muted">
                              Stock was released back to Tirunelveli inventory. Message concierge if you wish to reorder.
                            </p>
                          </div>
                        </div>
                      ) : (
                        <div className="rozzor-glass-surface rozzor-squircle-md mb-6 p-5">
                          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p className="font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.16em] text-silver-dim">
                                Shipment Progress
                              </p>
                              <p className="mt-0.5 text-sm font-semibold text-platinum">
                                {TRACKER_STAGES[Math.max(0, currentStepIndex)]?.title} —{' '}
                                {TRACKER_STAGES[Math.max(0, currentStepIndex)]?.detail}
                              </p>
                            </div>
                            <span className="font-mono-tabular text-xs font-semibold text-silver">
                              Expected delivery: 2–4 business days
                            </span>
                          </div>

                          {/* Progress bar */}
                          <div className="mb-5 hidden h-1.5 w-full overflow-hidden rounded-full bg-charcoal sm:block">
                            <div
                              className="h-full rounded-full bg-platinum transition-all duration-500"
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>

                          <div className="grid gap-4 sm:grid-cols-4">
                            {TRACKER_STAGES.map((stage, idx) => {
                              const StageIcon = stage.icon;
                              const reached = currentStepIndex >= idx;
                              const isCurrent = currentStepIndex === idx;
                              return (
                                <div key={stage.status} className="relative flex gap-3 sm:flex-col sm:gap-2">
                                  <div
                                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-all ${
                                      isCurrent
                                        ? 'border-platinum bg-platinum text-jet ring-4 ring-silver/25'
                                        : reached
                                          ? 'border-silver bg-silver text-jet'
                                          : 'border-charcoal-light bg-charcoal-dark text-silver-dim'
                                    }`}
                                  >
                                    {reached && !isCurrent ? (
                                      <Check className="h-4 w-4" strokeWidth={2.5} />
                                    ) : (
                                      <StageIcon className="h-3.5 w-3.5" />
                                    )}
                                  </div>

                                  <div className="min-w-0">
                                    <p
                                      className={`text-xs font-semibold ${
                                        reached ? 'text-platinum' : 'text-silver-dim'
                                      }`}
                                    >
                                      {stage.title}
                                    </p>
                                    <p className="mt-0.5 text-[11px] leading-snug text-silver-muted">
                                      {stage.detail}
                                    </p>
                                    <p className="mt-1 font-mono-tabular text-[10px] text-silver-dim">
                                      {reached
                                        ? getStageTimestamp(order.createdAt, idx)
                                        : 'Pending'}
                                    </p>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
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
                            <dt>Approved Promotion Discount</dt>
                            <dd className="font-mono-tabular">-{formatInr(order.discountInr)}</dd>
                          </div>
                        )}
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
