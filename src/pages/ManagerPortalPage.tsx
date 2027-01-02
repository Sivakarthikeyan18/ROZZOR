import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { PortalShell } from '../components/PortalShell.tsx';
import { useRozzor } from '../context/RozzorContext.tsx';
import { rozzorApi } from '../services/api.ts';
import {
  CATEGORY_LABELS,
  formatInr,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  type BusinessReport,
  type InventoryMovement,
  type Order,
  type OrderStatus,
  type Product,
  type ProductReview,
  type ReportPeriod,
  type RestockRequest,
  type ReturnRequest,
  type ReturnRequestStatus,
  type ReviewStatus,
  type Shop,
  type SupportTicket,
  type SupportTicketStatus,
} from '../shared/types.ts';

const NAV_ITEMS = [
  { id: 'overview', label: 'Operations Overview' },
  { id: 'orders', label: 'Orders & Payments' },
  { id: 'restock', label: 'Variant Stock & Ledger' },
  { id: 'returns', label: 'Returns & Refunds' },
  { id: 'tickets', label: 'Support Tickets' },
  { id: 'reviews', label: 'Reviews Moderation' },
  { id: 'reports', label: 'Operational Reports' },
  { id: 'shops', label: 'Physical Shops' },
];

export function ManagerPortalPage() {
  const { showToast, refreshStorefront } = useRozzor();
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [requests, setRequests] = useState<RestockRequest[]>([]);
  const [shops, setShops] = useState<Shop[]>([]);
  const [movements, setMovements] = useState<InventoryMovement[]>([]);
  const [returns, setReturns] = useState<ReturnRequest[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [reportPeriod, setReportPeriod] = useState<ReportPeriod>('daily');
  const [report, setReport] = useState<BusinessReport | null>(null);

  // Stock adjustment form
  const [adjProductId, setAdjProductId] = useState('');
  const [adjVariantId, setAdjVariantId] = useState('');
  const [adjDelta, setAdjDelta] = useState('5');
  const [adjReason, setAdjReason] = useState('');

  // Ticket reply drafts
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [od, pr, rs, sh, mv, rt, tk, rv] = await Promise.all([
        rozzorApi.getOpsOrders(),
        rozzorApi.getOpsProducts(),
        rozzorApi.getRestockData(),
        rozzorApi.getShops(),
        rozzorApi.getInventoryMovements().catch(() => ({ movements: [] })),
        rozzorApi.getOpsReturns().catch(() => ({ returns: [] })),
        rozzorApi.getOpsTickets().catch(() => ({ tickets: [] })),
        rozzorApi.getOpsReviews().catch(() => ({ reviews: [] })),
      ]);
      setOrders(od.orders);
      setProducts(pr.products);
      setRequests(rs.requests);
      setShops(sh.shops);
      setMovements(mv.movements);
      setReturns(rt.returns);
      setTickets(tk.tickets);
      setReviews(rv.reviews);
      if (pr.products.length > 0 && !adjProductId) {
        setAdjProductId(pr.products[0].id);
        setAdjVariantId(pr.products[0].variants[0]?.id ?? '');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Manager Portal.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (activeTab !== 'reports') return;
    rozzorApi
      .getBusinessReport(reportPeriod)
      .then((res) => setReport(res.report))
      .catch(() => setReport(null));
  }, [activeTab, reportPeriod]);

  const handleOrderUpdate = async (id: string, status: OrderStatus) => {
    try {
      await rozzorApi.updateOpsOrder(id, { status });
      showToast('Order status updated.', 'success');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  const handleVerifyPayment = async (orderId: string, action: 'approve' | 'reject' | 'refund') => {
    try {
      await rozzorApi.verifyOrderPayment(orderId, { action });
      showToast(
        action === 'approve'
          ? 'Google Pay payment verified & stock deducted.'
          : action === 'reject'
            ? 'Payment rejected and reservation released.'
            : 'Order marked refunded.',
        'success'
      );
      await Promise.all([loadAll(), refreshStorefront()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Payment action failed.', 'error');
    }
  };

  const handleVariantAdjust = async (e: FormEvent) => {
    e.preventDefault();
    if (!adjProductId || !adjVariantId || !adjReason.trim()) return;
    const deltaNum = Number(adjDelta);
    if (!Number.isFinite(deltaNum) || deltaNum === 0) return;
    try {
      await rozzorApi.adjustVariantStock({
        productId: adjProductId,
        variantId: adjVariantId,
        delta: Math.round(deltaNum),
        reason: adjReason.trim(),
      });
      setAdjReason('');
      showToast('Variant stock adjusted & logged.', 'success');
      await Promise.all([loadAll(), refreshStorefront()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Stock adjustment failed.', 'error');
    }
  };

  const handleReviewRestock = async (id: string, status: 'approved' | 'declined' | 'received') => {
    try {
      await rozzorApi.updateRestockRequest(id, status);
      showToast(`Restock request marked ${status}.`, 'success');
      await Promise.all([loadAll(), refreshStorefront()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Review failed.', 'error');
    }
  };

  const handleReturnUpdate = async (
    id: string,
    status: ReturnRequestStatus,
    restockApproved?: boolean
  ) => {
    try {
      await rozzorApi.updateOpsReturn(id, { status, restockApproved });
      showToast(`Return request marked ${status}.`, 'success');
      await Promise.all([loadAll(), refreshStorefront()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Return update failed.', 'error');
    }
  };

  const handleTicketUpdate = async (id: string, status?: SupportTicketStatus) => {
    const replyMessage = (replyDrafts[id] ?? '').trim();
    if (!status && !replyMessage) return;
    try {
      await rozzorApi.updateOpsTicket(id, {
        ...(status ? { status } : {}),
        ...(replyMessage ? { replyMessage } : {}),
      });
      if (replyMessage) {
        setReplyDrafts((prev) => ({ ...prev, [id]: '' }));
      }
      showToast('Support ticket updated.', 'success');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ticket update failed.', 'error');
    }
  };

  const handleReviewModeration = async (id: string, status: ReviewStatus) => {
    try {
      await rozzorApi.updateOpsReviewStatus(id, status);
      showToast(`Review marked ${status}.`, 'success');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Review update failed.', 'error');
    }
  };

  const handleDeleteReview = async (id: string) => {
    try {
      await rozzorApi.deleteOpsReview(id);
      showToast('Review deleted.', 'info');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  };

  const handleSaveShopNotes = async (shop: Shop, operationalNotes: string) => {
    try {
      await rozzorApi.updateShop(shop.id, { operationalNotes });
      showToast('Shop notes updated.', 'success');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update shop.', 'error');
    }
  };

  const pendingOrders = orders.filter(
    (o) =>
      o.status !== 'delivered' &&
      o.status !== 'completed' &&
      o.status !== 'cancelled' &&
      o.status !== 'returned'
  ).length;
  const gpayPendingVerify = orders.filter((o) => o.paymentStatus === 'verification_required').length;
  const lowStock = products.filter((p) => p.stockQuantity <= p.lowStockThreshold).length;
  const openTickets = tickets.filter((t) => t.status === 'open' || t.status === 'in_progress').length;
  const pendingReturns = returns.filter((r) => r.status === 'requested').length;

  const selectedAdjProduct = products.find((p) => p.id === adjProductId);

  return (
    <PortalShell
      portalTitle="Manager Portal"
      subtitle="Orders, payments, variant inventory, returns & support"
      navItems={NAV_ITEMS}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      {loading ? (
        <div className="rozzor-skeleton h-64 rounded-xl" />
      ) : error ? (
        <div className="rounded-xl border border-silver/40 bg-charcoal p-6 text-sm text-platinum">
          {error}
        </div>
      ) : (
        <>
          {activeTab === 'overview' && (
            <div className="space-y-8">
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
                {[
                  { label: 'Active Orders', value: pendingOrders },
                  { label: 'GPay Verify Queue', value: gpayPendingVerify },
                  { label: 'Low-Stock Products', value: lowStock },
                  { label: 'Open Tickets', value: openTickets },
                  { label: 'Pending Returns', value: pendingReturns },
                ].map((stat) => (
                  <div key={stat.label} className="rounded-xl border border-charcoal-light bg-charcoal-dark p-5">
                    <p className="text-xs text-silver-muted">{stat.label}</p>
                    <p className="mt-2 font-mono-tabular text-2xl font-semibold text-platinum">
                      {stat.value}
                    </p>
                  </div>
                ))}
              </div>

              {gpayPendingVerify > 0 && (
                <div className="rounded-xl border border-silver/40 bg-charcoal p-5 text-sm">
                  <p className="font-semibold text-platinum">
                    {gpayPendingVerify} Google Pay transfer(s) awaiting manual verification
                  </p>
                  <p className="mt-1 text-xs text-silver-muted">
                    Open Orders &amp; Payments to verify UTR references and convert reserved stock to deducted.
                  </p>
                </div>
              )}

              <div className="rounded-xl border border-charcoal-light bg-charcoal-dark p-6">
                <h2 className="font-display text-xl font-semibold text-platinum">
                  Low-Stock Items Needing Attention
                </h2>
                <div className="mt-4 divide-y divide-charcoal text-sm">
                  {products
                    .filter((p) => p.stockQuantity <= p.lowStockThreshold)
                    .map((p) => (
                      <div key={p.id} className="flex items-center justify-between py-3">
                        <div>
                          <p className="font-medium text-platinum">{p.name}</p>
                          <p className="text-xs text-silver-muted">
                            {CATEGORY_LABELS[p.categorySlug]} · Threshold {p.lowStockThreshold}
                          </p>
                        </div>
                        <span className="font-mono-tabular font-semibold text-silver-bright">
                          {p.stockQuantity} left
                        </span>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'orders' && (
            <div className="overflow-x-auto rounded-xl border border-charcoal-light bg-charcoal-dark">
              <table className="w-full min-w-[960px] text-left text-sm">
                <thead className="border-b border-charcoal bg-jet text-xs font-medium text-silver-muted">
                  <tr>
                    <th className="px-4 py-3">Order</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3">Method &amp; Payment</th>
                    <th className="px-4 py-3">Verify GPay</th>
                    <th className="px-4 py-3">Fulfillment Note</th>
                    <th className="px-4 py-3">Order Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-charcoal">
                  {orders.map((order) => (
                    <tr key={order.id}>
                      <td className="px-4 py-3 font-mono-tabular text-xs font-medium text-platinum">
                        {order.orderNumber}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-platinum">{order.customerName}</p>
                        <p className="text-xs text-silver-muted">{order.customerPhone}</p>
                      </td>
                      <td className="px-4 py-3 text-right font-mono-tabular text-silver-light">
                        {formatInr(order.totalInr ?? order.subtotalInr)}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <p className="font-medium text-platinum">
                          {PAYMENT_METHOD_LABELS[order.paymentMethod ?? 'cod']}
                        </p>
                        <p className="text-silver-muted">
                          {PAYMENT_STATUS_LABELS[order.paymentStatus]}
                        </p>
                        {order.paymentReference && (
                          <p className="font-mono-tabular text-[11px] text-silver">
                            Ref: {order.paymentReference}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {order.paymentMethod === 'gpay' && order.paymentStatus === 'verification_required' ? (
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleVerifyPayment(order.id, 'approve')}
                              className="rounded bg-silver px-2.5 py-1 text-[11px] font-semibold text-jet hover:bg-platinum cursor-pointer"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleVerifyPayment(order.id, 'reject')}
                              className="rounded border border-charcoal-light px-2.5 py-1 text-[11px] text-silver-light hover:bg-charcoal cursor-pointer"
                            >
                              Reject
                            </button>
                          </div>
                        ) : order.paymentStatus === 'paid' ? (
                          <button
                            type="button"
                            onClick={() => void handleVerifyPayment(order.id, 'refund')}
                            className="rounded border border-charcoal-light px-2.5 py-1 text-[11px] text-silver-muted hover:text-platinum cursor-pointer"
                          >
                            Mark Refunded
                          </button>
                        ) : (
                          <span className="text-xs text-silver-dim">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="text"
                          defaultValue={order.fulfillmentNote}
                          placeholder="Add note..."
                          onBlur={(e) => {
                            const nextNote = e.target.value.trim();
                            if (nextNote !== order.fulfillmentNote) {
                              void rozzorApi
                                .updateOpsOrder(order.id, { fulfillmentNote: nextNote })
                                .then(() => showToast('Note saved.', 'success'))
                                .catch((err) =>
                                  showToast(err instanceof Error ? err.message : 'Save failed.', 'error')
                                );
                            }
                          }}
                          className="h-9 w-40 rounded-lg border border-charcoal-light bg-jet px-2.5 text-xs text-platinum focus:border-silver focus:outline-none"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={order.status}
                          onChange={(e) =>
                            void handleOrderUpdate(order.id, e.target.value as OrderStatus)
                          }
                          className="h-9 rounded-lg border border-charcoal-light bg-jet px-2.5 text-xs font-medium text-platinum focus:border-silver focus:outline-none"
                        >
                          {(
                            [
                              'order_placed',
                              'confirmed',
                              'processing',
                              'packed',
                              'shipped',
                              'out_for_delivery',
                              'delivered',
                              'cancelled',
                              'return_requested',
                              'returned',
                            ] as OrderStatus[]
                          ).map((st) => (
                            <option key={st} value={st}>
                              {ORDER_STATUS_LABELS[st]}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'restock' && (
            <div className="space-y-8">
              <form
                onSubmit={handleVariantAdjust}
                className="grid gap-3 rounded-xl border border-charcoal-light bg-charcoal-dark p-6 sm:grid-cols-12"
              >
                <div className="sm:col-span-12">
                  <h2 className="font-display text-xl font-semibold text-platinum">
                    Adjust Variant Stock (Logged to Movement Ledger)
                  </h2>
                </div>
                <select
                  value={adjProductId}
                  onChange={(e) => {
                    const pid = e.target.value;
                    setAdjProductId(pid);
                    const prod = products.find((p) => p.id === pid);
                    setAdjVariantId(prod?.variants[0]?.id ?? '');
                  }}
                  className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-xs text-platinum sm:col-span-4"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.sku} — {p.name}
                    </option>
                  ))}
                </select>
                <select
                  value={adjVariantId}
                  onChange={(e) => setAdjVariantId(e.target.value)}
                  className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-xs text-platinum sm:col-span-3"
                >
                  {(selectedAdjProduct?.variants ?? []).map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label} (On hand: {v.stockQuantity}, Res: {v.reservedQuantity ?? 0})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  required
                  value={adjDelta}
                  onChange={(e) => setAdjDelta(e.target.value)}
                  placeholder="+10 or -3"
                  className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 font-mono-tabular text-xs text-platinum sm:col-span-1"
                />
                <input
                  type="text"
                  required
                  value={adjReason}
                  onChange={(e) => setAdjReason(e.target.value)}
                  placeholder="Required reason (e.g. mill delivery / damaged)"
                  className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-xs text-platinum sm:col-span-3"
                />
                <button
                  type="submit"
                  className="h-10 rounded-lg bg-silver text-xs font-semibold text-jet hover:bg-platinum sm:col-span-1 cursor-pointer"
                >
                  Apply
                </button>
              </form>

              <section className="rounded-xl border border-charcoal-light bg-charcoal-dark p-6">
                <h2 className="font-display text-xl font-semibold text-platinum">
                  Recent Inventory Movements
                </h2>
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[720px] text-left text-xs">
                    <thead className="border-b border-charcoal text-silver-muted">
                      <tr>
                        <th className="py-2 pr-3">When</th>
                        <th className="py-2 pr-3">Product / Variant</th>
                        <th className="py-2 pr-3">Type</th>
                        <th className="py-2 pr-3 text-right">Delta</th>
                        <th className="py-2 pr-3 text-right">After</th>
                        <th className="py-2 pr-3">Actor &amp; Reason</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-charcoal">
                      {movements.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-6 text-center text-silver-muted">
                            No stock movements recorded yet.
                          </td>
                        </tr>
                      ) : (
                        movements.slice(0, 40).map((m) => (
                          <tr key={m.id}>
                            <td className="py-2.5 pr-3 font-mono-tabular text-silver-dim">
                              {new Date(m.createdAt).toLocaleString('en-IN', {
                                day: 'numeric',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </td>
                            <td className="py-2.5 pr-3 text-platinum">
                              {m.productName} <span className="text-silver-muted">({m.variantLabel})</span>
                            </td>
                            <td className="py-2.5 pr-3 uppercase text-silver">{m.movementType.replace(/_/g, ' ')}</td>
                            <td className="py-2.5 pr-3 text-right font-mono-tabular font-semibold text-platinum">
                              {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                            </td>
                            <td className="py-2.5 pr-3 text-right font-mono-tabular text-silver-light">
                              {m.stockAfter} <span className="text-silver-dim">(res {m.reservedAfter})</span>
                            </td>
                            <td className="py-2.5 pr-3 text-silver-muted">
                              {m.actorName} — {m.reason}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="rounded-xl border border-charcoal-light bg-charcoal-dark p-6">
                <h2 className="font-display text-xl font-semibold text-platinum">
                  Staff Restock Requests
                </h2>
                <div className="mt-4 divide-y divide-charcoal">
                  {requests.map((req) => (
                    <div
                      key={req.id}
                      className="flex flex-wrap items-center justify-between gap-4 py-4 text-sm"
                    >
                      <div>
                        <p className="font-semibold text-platinum">
                          {req.productName} · +{req.requestedQuantity} units
                        </p>
                        <p className="text-xs text-silver-muted">
                          {req.shopName} · {req.reason} · Status: {req.status}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {req.status === 'requested' && (
                          <>
                            <button
                              type="button"
                              onClick={() => void handleReviewRestock(req.id, 'approved')}
                              className="rounded-lg bg-silver px-3 py-1.5 text-xs font-medium text-jet hover:bg-platinum cursor-pointer"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleReviewRestock(req.id, 'declined')}
                              className="rounded-lg border border-charcoal-light px-3 py-1.5 text-xs font-medium text-silver-light hover:bg-charcoal cursor-pointer"
                            >
                              Decline
                            </button>
                          </>
                        )}
                        {req.status === 'approved' && (
                          <button
                            type="button"
                            onClick={() => void handleReviewRestock(req.id, 'received')}
                            className="rounded-lg bg-silver px-3 py-1.5 text-xs font-semibold text-jet hover:bg-platinum cursor-pointer"
                          >
                            Mark Received
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {activeTab === 'returns' && (
            <div className="space-y-4">
              {returns.length === 0 ? (
                <div className="rounded-xl border border-charcoal-light bg-charcoal-dark p-10 text-center text-sm text-silver-muted">
                  No return requests submitted yet.
                </div>
              ) : (
                returns.map((r) => (
                  <div
                    key={r.id}
                    className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-charcoal-light bg-charcoal-dark p-5 text-xs"
                  >
                    <div className="space-y-1">
                      <p className="font-mono-tabular text-sm font-semibold text-platinum">
                        {r.orderNumber} · {formatInr(r.refundAmountInr)} ({PAYMENT_METHOD_LABELS[r.refundMethod]})
                      </p>
                      <p className="text-silver-light">
                        {r.customerName} ({r.customerEmail}) · Status:{' '}
                        <strong className="uppercase text-platinum">{r.status}</strong>
                      </p>
                      <p className="text-silver-muted">Reason: {r.reason}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {r.status === 'requested' && (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleReturnUpdate(r.id, 'approved')}
                            className="rounded bg-silver px-3 py-1.5 font-semibold text-jet cursor-pointer"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleReturnUpdate(r.id, 'rejected')}
                            className="rounded border border-charcoal-light px-3 py-1.5 text-silver-light cursor-pointer"
                          >
                            Reject
                          </button>
                        </>
                      )}
                      {r.status === 'approved' && (
                        <button
                          type="button"
                          onClick={() => void handleReturnUpdate(r.id, 'received', true)}
                          className="rounded bg-silver px-3 py-1.5 font-semibold text-jet cursor-pointer"
                        >
                          Mark Received &amp; Restock
                        </button>
                      )}
                      {(r.status === 'received' || r.status === 'approved') && (
                        <button
                          type="button"
                          onClick={() => void handleReturnUpdate(r.id, 'refunded')}
                          className="rounded border border-silver/50 px-3 py-1.5 font-semibold text-platinum cursor-pointer"
                        >
                          Mark Refunded
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'tickets' && (
            <div className="space-y-4">
              {tickets.length === 0 ? (
                <div className="rounded-xl border border-charcoal-light bg-charcoal-dark p-10 text-center text-sm text-silver-muted">
                  No support tickets yet.
                </div>
              ) : (
                tickets.map((t) => (
                  <div
                    key={t.id}
                    className="space-y-3 rounded-xl border border-charcoal-light bg-charcoal-dark p-5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-mono-tabular text-sm font-semibold text-platinum">
                          {t.ticketNumber} · {t.subject}
                        </p>
                        <p className="text-silver-muted">
                          {t.customerName} ({t.customerEmail}) · {t.category}
                          {t.orderNumber ? ` · Order ${t.orderNumber}` : ''}
                        </p>
                      </div>
                      <select
                        value={t.status}
                        onChange={(e) =>
                          void handleTicketUpdate(t.id, e.target.value as SupportTicketStatus)
                        }
                        className="h-8 rounded-lg border border-charcoal-light bg-jet px-2.5 text-xs text-platinum"
                      >
                        <option value="open">Open</option>
                        <option value="in_progress">In Progress</option>
                        <option value="resolved">Resolved</option>
                        <option value="closed">Closed</option>
                      </select>
                    </div>
                    <p className="text-silver-light">{t.message}</p>
                    {t.replies.map((r) => (
                      <div key={r.id} className="rounded-lg bg-jet px-3 py-2">
                        <p className="font-semibold text-platinum">
                          {r.senderName} ({r.senderRole})
                        </p>
                        <p className="text-silver-muted">{r.message}</p>
                      </div>
                    ))}
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={replyDrafts[t.id] ?? ''}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({ ...prev, [t.id]: e.target.value }))
                        }
                        placeholder="Write a reply..."
                        className="h-9 flex-1 rounded-lg border border-charcoal-light bg-jet px-3 text-xs text-platinum"
                      />
                      <button
                        type="button"
                        onClick={() => void handleTicketUpdate(t.id)}
                        className="rounded-lg bg-silver px-4 text-xs font-semibold text-jet cursor-pointer"
                      >
                        Reply
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'reviews' && (
            <div className="space-y-4">
              {reviews.length === 0 ? (
                <div className="rounded-xl border border-charcoal-light bg-charcoal-dark p-10 text-center text-sm text-silver-muted">
                  No product reviews yet.
                </div>
              ) : (
                reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-charcoal-light bg-charcoal-dark p-5 text-xs"
                  >
                    <div className="space-y-1 max-w-2xl">
                      <p className="font-semibold text-platinum">
                        {'★'.repeat(rev.rating)}
                        {'☆'.repeat(Math.max(0, 5 - rev.rating))} · {rev.authorName}
                        {rev.isVerifiedPurchase ? ' · Verified Buyer' : ''}
                      </p>
                      {rev.title && <p className="font-medium text-silver-light">{rev.title}</p>}
                      <p className="text-silver-muted">{rev.comment}</p>
                      <p className="text-[11px] uppercase text-silver-dim">Status: {rev.status}</p>
                    </div>
                    <div className="flex gap-2">
                      {rev.status !== 'approved' && (
                        <button
                          type="button"
                          onClick={() => void handleReviewModeration(rev.id, 'approved')}
                          className="rounded bg-silver px-3 py-1.5 font-semibold text-jet cursor-pointer"
                        >
                          Approve
                        </button>
                      )}
                      {rev.status !== 'hidden' && (
                        <button
                          type="button"
                          onClick={() => void handleReviewModeration(rev.id, 'hidden')}
                          className="rounded border border-charcoal-light px-3 py-1.5 text-silver-light cursor-pointer"
                        >
                          Hide
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleDeleteReview(rev.id)}
                        className="rounded border border-charcoal-light px-3 py-1.5 text-silver-muted hover:text-platinum cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'reports' && (
            <div className="space-y-6">
              <div className="flex gap-2">
                {(['daily', 'weekly', 'monthly'] as ReportPeriod[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setReportPeriod(p)}
                    className={`rounded-lg px-4 py-2 text-xs font-semibold uppercase cursor-pointer ${
                      reportPeriod === p
                        ? 'bg-silver text-jet'
                        : 'border border-charcoal-light bg-charcoal-dark text-silver-light'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
              {report ? (
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                  {[
                    { label: 'Orders', value: report.totalOrders },
                    { label: 'Revenue', value: formatInr(report.revenueInr) },
                    { label: 'COD Orders', value: `${report.codOrders} (${formatInr(report.codValueInr)})` },
                    { label: 'GPay Paid', value: `${report.gpayOrders} (${formatInr(report.gpayPaidInr)})` },
                    { label: 'GPay Pending Verify', value: report.gpayPendingVerification },
                    { label: 'Cancelled', value: report.cancelledOrders },
                    { label: 'Return Requests', value: report.returnRequests },
                    { label: 'Open Tickets', value: report.openTickets },
                  ].map((item) => (
                    <div key={item.label} className="rounded-xl border border-charcoal-light bg-charcoal-dark p-4">
                      <p className="text-xs text-silver-muted">{item.label}</p>
                      <p className="mt-1.5 font-mono-tabular text-lg font-semibold text-platinum">
                        {item.value}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-silver-muted">Loading report…</p>
              )}
            </div>
          )}

          {activeTab === 'shops' && (
            <div className="grid gap-6 md:grid-cols-2">
              {shops.map((shop) => (
                <ShopNoteCard
                  key={shop.id}
                  shop={shop}
                  onSave={(notes) => void handleSaveShopNotes(shop, notes)}
                />
              ))}
            </div>
          )}
        </>
      )}
    </PortalShell>
  );
}

function ShopNoteCard({ shop, onSave }: { shop: Shop; onSave: (notes: string) => void }) {
  const [notes, setNotes] = useState(shop.operationalNotes);

  return (
    <div className="rounded-xl border border-charcoal-light bg-charcoal-dark p-6">
      <p className="font-mono-tabular text-xs text-silver">{shop.code}</p>
      <h3 className="mt-1 text-lg font-semibold text-platinum">{shop.name}</h3>
      <p className="mt-0.5 text-xs text-silver-muted">{shop.cityLabel}</p>
      <div className="mt-4">
        <label className="block text-xs font-medium text-silver-light">Operational note</label>
        <textarea
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="mt-1 w-full rounded-lg border border-charcoal-light bg-jet px-3 py-2 text-sm text-platinum focus:border-silver focus:outline-none"
        />
      </div>
      <div className="mt-4 flex items-center justify-between">
        <span className="font-mono-tabular text-xs text-silver-muted">
          Target {shop.currentStockUnits} / {shop.stockUnitsTarget} units
        </span>
        <button
          type="button"
          onClick={() => onSave(notes)}
          className="rounded-lg bg-silver px-4 py-2 text-xs font-medium text-jet hover:bg-platinum cursor-pointer"
        >
          Save Note
        </button>
      </div>
    </div>
  );
}
