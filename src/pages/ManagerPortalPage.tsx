import { useCallback, useEffect, useState } from 'react';
import { PortalShell } from '../components/PortalShell.tsx';
import { useRozzor } from '../context/RozzorContext.tsx';
import { rozzorApi } from '../services/api.ts';
import {
  CATEGORY_LABELS,
  formatInr,
  ORDER_STATUS_LABELS,
  type Order,
  type OrderStatus,
  type Product,
  type RestockRequest,
  type Shop,
} from '../shared/types.ts';

const NAV_ITEMS = [
  { id: 'overview', label: 'Operations Overview' },
  { id: 'orders', label: 'Online Orders' },
  { id: 'restock', label: 'Stock & Restock' },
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

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [od, pr, rs, sh] = await Promise.all([
        rozzorApi.getOpsOrders(),
        rozzorApi.getOpsProducts(),
        rozzorApi.getRestockData(),
        rozzorApi.getShops(),
      ]);
      setOrders(od.orders);
      setProducts(pr.products);
      setRequests(rs.requests);
      setShops(sh.shops);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Manager Portal.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleOrderUpdate = async (id: string, status: OrderStatus) => {
    try {
      await rozzorApi.updateOpsOrder(id, { status });
      showToast('Order status updated.', 'success');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  const handleStockAdjust = async (productId: string, nextStock: number) => {
    try {
      await rozzorApi.updateProductStock(productId, { stockQuantity: Math.max(0, nextStock) });
      showToast('Stock count adjusted.', 'success');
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

  const handleSaveShopNotes = async (shop: Shop, operationalNotes: string) => {
    try {
      await rozzorApi.updateShop(shop.id, { operationalNotes });
      showToast('Shop notes updated.', 'success');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update shop.', 'error');
    }
  };

  const pendingOrders = orders.filter((o) => o.status === 'pending_confirmation' || o.status === 'preparing').length;
  const lowStock = products.filter((p) => p.stockQuantity <= p.lowStockThreshold).length;
  const openRestocks = requests.filter((r) => r.status === 'requested').length;

  return (
    <PortalShell
      portalTitle="Manager Portal"
      subtitle="Online storefront and physical shop operations"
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
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {[
                  { label: 'Active Orders Queue', value: pendingOrders },
                  { label: 'Low-Stock Items', value: lowStock },
                  { label: 'Pending Restock Requests', value: openRestocks },
                  { label: 'Physical Shop Slots', value: shops.length },
                ].map((stat) => (
                  <div key={stat.label} className="rounded-xl border border-charcoal-light bg-charcoal-dark p-5">
                    <p className="text-xs text-silver-muted">{stat.label}</p>
                    <p className="mt-2 font-mono-tabular text-2xl font-semibold text-platinum">
                      {stat.value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-charcoal-light bg-charcoal-dark p-6">
                <h2 className="font-display text-xl font-semibold text-platinum">
                  Items Needing Attention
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
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead className="border-b border-charcoal bg-jet text-xs font-medium text-silver-muted">
                  <tr>
                    <th className="px-4 py-3">Order</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3">Payment</th>
                    <th className="px-4 py-3">Fulfillment Note</th>
                    <th className="px-4 py-3">Update Status</th>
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
                        <div>{formatInr(order.totalInr ?? order.subtotalInr)}</div>
                        {order.discountInr > 0 && (
                          <div className="text-[11px] text-silver">
                            -{formatInr(order.discountInr)}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-silver-muted">
                        {order.paymentStatus === 'not_charged_demo'
                          ? 'Not charged (demo)'
                          : 'Pending gateway'}
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="text"
                          defaultValue={order.fulfillmentNote}
                          placeholder="Add note..."
                          aria-label={`Fulfillment note for ${order.orderNumber}`}
                          onBlur={(e) => {
                            const nextNote = e.target.value.trim();
                            if (nextNote !== order.fulfillmentNote) {
                              void rozzorApi
                                .updateOpsOrder(order.id, { fulfillmentNote: nextNote })
                                .then(() => showToast('Fulfillment note saved.', 'success'))
                                .catch((err) =>
                                  showToast(
                                    err instanceof Error ? err.message : 'Note save failed.',
                                    'error'
                                  )
                                );
                            }
                          }}
                          className="h-9 w-44 rounded-lg border border-charcoal-light bg-jet px-2.5 text-xs text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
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
                          {(Object.keys(ORDER_STATUS_LABELS) as OrderStatus[]).map((st) => (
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

              <div className="overflow-x-auto rounded-xl border border-charcoal-light bg-charcoal-dark">
                <table className="w-full min-w-[680px] text-left text-sm">
                  <thead className="border-b border-charcoal bg-jet text-xs font-medium text-silver-muted">
                    <tr>
                      <th className="px-4 py-3">SKU</th>
                      <th className="px-4 py-3">Product</th>
                      <th className="px-4 py-3 text-right">Stock</th>
                      <th className="px-4 py-3 text-right">Adjust</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-charcoal">
                    {products.map((product) => (
                      <tr key={product.id}>
                        <td className="px-4 py-3 font-mono-tabular text-xs text-silver-muted">
                          {product.sku}
                        </td>
                        <td className="px-4 py-3 font-medium text-platinum">{product.name}</td>
                        <td className="px-4 py-3 text-right font-mono-tabular font-semibold text-platinum">
                          {product.stockQuantity}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleStockAdjust(product.id, product.stockQuantity - 5)}
                              className="rounded border border-charcoal-light px-2.5 py-1 text-xs font-medium text-silver-light hover:bg-charcoal cursor-pointer"
                            >
                              -5
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleStockAdjust(product.id, product.stockQuantity + 10)}
                              className="rounded bg-silver px-2.5 py-1 text-xs font-medium text-jet hover:bg-platinum cursor-pointer"
                            >
                              +10
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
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
