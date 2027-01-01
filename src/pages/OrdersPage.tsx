import { useEffect, useState } from 'react';
import { ArrowLeft, ChevronDown, ChevronUp, FileText } from 'lucide-react';
import { useRozzor } from '../context/RozzorContext.tsx';
import { rozzorApi } from '../services/api.ts';
import { formatInr, ORDER_STATUS_LABELS, type Order } from '../shared/types.ts';
import { AmbientBackdrop } from '../components/AmbientBackdrop.tsx';
import { InvoiceModal } from '../components/InvoiceModal.tsx';

export function OrdersPage() {
  const { user, navigate } = useRozzor();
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
      .then((res) => setOrders(res.orders))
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
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-silver">
            Customer Orders · Placeholder history
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-semibold tracking-tight text-platinum sm:text-4xl">
            Order History
          </h1>
        </div>
      </section>

      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      {!user ? (
        <div className="editorial-card-surface mt-4 rounded-3xl p-12 text-center">
          <h2 className="font-display text-2xl font-semibold text-platinum">
            Sign in to view your orders
          </h2>
          <p className="mt-2 text-sm text-silver-muted">
            Your submitted demonstration order requests are linked to your signed-in account.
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
            <div key={n} className="rozzor-skeleton h-24 rounded-2xl" />
          ))}
        </div>
      ) : error ? (
        <div className="mt-4 rounded-2xl border border-silver/40 bg-charcoal p-6 text-sm text-platinum">
          {error}
        </div>
      ) : orders.length === 0 ? (
        <div className="editorial-card-surface mt-4 rounded-3xl p-12 text-center">
          <h2 className="font-display text-xl font-semibold text-platinum">
            No orders submitted under this account yet
          </h2>
          <p className="mt-2 text-sm text-silver-muted">
            Submit a demonstration order request from your cart to see it tracked here.
          </p>
          <button
            type="button"
            onClick={() => navigate('/catalog')}
            className="mt-6 rounded-xl bg-silver px-5 py-2.5 text-sm font-medium text-jet transition-colors hover:bg-platinum cursor-pointer"
          >
            Browse Catalogue
          </button>
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          {orders.map((order) => {
            const expanded = expandedId === order.id;
            return (
              <div
                key={order.id}
                className="editorial-card-surface overflow-hidden rounded-2xl"
              >
                <button
                  type="button"
                  onClick={() => setExpandedId(expanded ? null : order.id)}
                  className="flex w-full flex-wrap items-center justify-between gap-4 px-6 py-4 text-left hover:bg-charcoal/50 cursor-pointer"
                >
                  <div>
                    <p className="font-mono-tabular text-sm font-semibold text-platinum">
                      {order.orderNumber}
                    </p>
                    <p className="mt-0.5 text-xs text-silver-muted">
                      {new Date(order.createdAt).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                      <span aria-hidden="true"> · </span>
                      {ORDER_STATUS_LABELS[order.status]}
                    </p>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <span className="font-mono-tabular text-base font-semibold text-platinum">
                        {formatInr(order.totalInr ?? order.subtotalInr)}
                      </span>
                      <p className="text-[11px] text-silver-muted">
                        {order.paymentStatus === 'not_charged_demo'
                          ? 'Demo · not charged'
                          : 'Payment pending'}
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
                  <div className="border-t border-charcoal bg-jet/50 px-6 py-5 text-sm">
                    {order.status !== 'cancelled' && (
                      <div className="mb-5">
                        <div className="grid grid-cols-4 gap-2 text-[11px]">
                          {(
                            [
                              ['pending_confirmation', 'Confirmed'],
                              ['preparing', 'Preparing'],
                              ['ready_for_dispatch', 'Ready'],
                              ['completed', 'Completed'],
                            ] as const
                          ).map(([stepKey, label], idx) => {
                            const orderSteps = [
                              'pending_confirmation',
                              'preparing',
                              'ready_for_dispatch',
                              'completed',
                            ];
                            const currentIdx = orderSteps.indexOf(order.status);
                            const reached = currentIdx >= idx;
                            return (
                              <div key={stepKey} className="space-y-1.5">
                                <div
                                  className={`h-1.5 rounded-full ${
                                    reached ? 'bg-silver' : 'bg-charcoal-light'
                                  }`}
                                />
                                <p
                                  className={
                                    reached
                                      ? 'font-semibold text-platinum'
                                      : 'text-silver-dim'
                                  }
                                >
                                  {label}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <ul className="divide-y divide-charcoal">
                      {order.items.map((item, idx) => (
                        <li key={`${order.id}-${idx}`} className="flex justify-between gap-4 py-2">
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
                      <p className="text-xs text-silver-muted">
                        Address: {order.shippingAddress}
                        {order.fulfillmentNote ? ` · Fulfillment note: ${order.fulfillmentNote}` : ''}
                      </p>
                      <button
                        type="button"
                        onClick={() => setInvoiceOrder(order)}
                        className="inline-flex items-center gap-1.5 rounded-[2px] border border-charcoal-edge bg-charcoal-dark px-4 py-2 text-xs font-semibold text-platinum hover:border-silver hover:bg-silver hover:text-jet cursor-pointer"
                      >
                        <FileText className="h-3.5 w-3.5 text-silver" />
                        <span>View STOCKWISE™ Tax Invoice</span>
                      </button>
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
