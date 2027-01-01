import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { PortalShell, type PortalNavItem } from '../components/PortalShell.tsx';
import { useRozzor } from '../context/RozzorContext.tsx';
import { rozzorApi } from '../services/api.ts';
import {
  formatInr,
  ORDER_STATUS_LABELS,
  type BillingInvoice,
  type CategorySlug,
  type Order,
  type OrderStatus,
  type ProductStatus,
  type RestockRequest,
} from '../shared/types.ts';

export function StaffPortalPage() {
  const { user, showToast, refreshStorefront } = useRozzor();

  const hasOnline =
    user?.role === 'ceo' || user?.role === 'manager' || Boolean(user?.staffPermissions.includes('online_ops'));
  const hasBilling =
    user?.role === 'ceo' || user?.role === 'manager' || Boolean(user?.staffPermissions.includes('billing'));
  const hasRestock =
    user?.role === 'ceo' || user?.role === 'manager' || Boolean(user?.staffPermissions.includes('restocking'));

  const navItems = useMemo<PortalNavItem[]>(() => {
    const items: PortalNavItem[] = [];
    if (hasOnline) items.push({ id: 'online_ops', label: 'Online Orders Queue' });
    if (hasBilling) items.push({ id: 'billing', label: 'Billing Drafts' });
    if (hasRestock) items.push({ id: 'restocking', label: 'Restocking Queue' });
    return items;
  }, [hasOnline, hasBilling, hasRestock]);

  const [activeTab, setActiveTab] = useState<string>(() => navItems[0]?.id ?? 'online_ops');
  const [orders, setOrders] = useState<Order[]>([]);
  const [invoices, setInvoices] = useState<BillingInvoice[]>([]);
  const [restockRequests, setRestockRequests] = useState<RestockRequest[]>([]);
  const [inventory, setInventory] = useState<
    Array<{
      id: string;
      sku: string;
      name: string;
      categorySlug: CategorySlug;
      stockQuantity: number;
      lowStockThreshold: number;
      basePriceInr: number;
      status: ProductStatus;
    }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Billing form state
  const [invCustomer, setInvCustomer] = useState('');
  const [invItemName, setInvItemName] = useState('');
  const [invQty, setInvQty] = useState('1');
  const [invUnitPrice, setInvUnitPrice] = useState('890');

  // Restock form state
  const [rstProductId, setRstProductId] = useState('');
  const [rstQty, setRstQty] = useState('20');
  const [rstReason, setRstReason] = useState('');

  useEffect(() => {
    if (navItems.length > 0 && !navItems.some((n) => n.id === activeTab)) {
      setActiveTab(navItems[0].id);
    }
  }, [navItems, activeTab]);

  const loadAuthorizedData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const tasks: Array<Promise<void>> = [];
      if (hasOnline) {
        tasks.push(rozzorApi.getOpsOrders().then((res) => setOrders(res.orders)));
      }
      if (hasBilling) {
        tasks.push(rozzorApi.getInvoices().then((res) => setInvoices(res.invoices)));
      }
      if (hasRestock) {
        tasks.push(
          rozzorApi.getRestockData().then((res) => {
            setRestockRequests(res.requests);
            setInventory(res.inventory);
            setRstProductId((prev) => prev || res.inventory[0]?.id || '');
          })
        );
      }
      await Promise.all(tasks);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load staff workspace.');
    } finally {
      setLoading(false);
    }
  }, [hasOnline, hasBilling, hasRestock]);

  useEffect(() => {
    void loadAuthorizedData();
  }, [loadAuthorizedData]);

  const handleOrderStatus = async (orderId: string, status: OrderStatus) => {
    try {
      await rozzorApi.updateOpsOrder(orderId, { status });
      showToast('Order queue updated.', 'success');
      await loadAuthorizedData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  const handleCreateInvoice = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await rozzorApi.createInvoice({
        customerName: invCustomer,
        shopName: 'ROZZOR Main Showroom (Placeholder)',
        items: [
          {
            productName: invItemName,
            quantity: Number(invQty),
            unitPriceInr: Number(invUnitPrice),
          },
        ],
      });
      setInvCustomer('');
      setInvItemName('');
      showToast('Draft placeholder invoice created.', 'success');
      await loadAuthorizedData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not create invoice.', 'error');
    }
  };

  const handleRestockSubmit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await rozzorApi.createRestockRequest({
        productId: rstProductId,
        shopName: 'ROZZOR Main Showroom (Placeholder)',
        requestedQuantity: Number(rstQty),
        reason: rstReason,
      });
      setRstReason('');
      showToast('Restock request sent to Manager.', 'success');
      await loadAuthorizedData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not submit request.', 'error');
    }
  };

  const handleMarkReceived = async (requestId: string) => {
    try {
      await rozzorApi.updateRestockRequest(requestId, 'received');
      showToast('Stock replenishment confirmed.', 'success');
      await Promise.all([loadAuthorizedData(), refreshStorefront()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update request.', 'error');
    }
  };

  return (
    <PortalShell
      portalTitle="Staff Portal"
      subtitle="Permission-scoped employee workspace"
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      {navItems.length === 0 ? (
        <div className="rounded-xl border border-charcoal-light bg-charcoal-dark p-10 text-center">
          <h2 className="font-display text-xl font-semibold text-platinum">
            No permissions assigned yet
          </h2>
          <p className="mt-2 text-sm text-silver-muted">
            Ask the CEO / Super Admin to assign Online Ops, Billing, or Restocking permissions.
          </p>
        </div>
      ) : loading ? (
        <div className="rozzor-skeleton h-64 rounded-xl" />
      ) : error ? (
        <div className="rounded-xl border border-silver/40 bg-charcoal p-6 text-sm text-platinum">
          {error}
        </div>
      ) : (
        <>
          {activeTab === 'online_ops' && hasOnline && (
            <div className="overflow-x-auto rounded-xl border border-charcoal-light bg-charcoal-dark">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="border-b border-charcoal bg-jet text-xs font-medium text-silver-muted">
                  <tr>
                    <th className="px-4 py-3">Order</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3">Payment</th>
                    <th className="px-4 py-3">Fulfillment</th>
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
                        <p className="text-xs text-silver-muted">{order.items.length} item(s)</p>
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
                        <select
                          value={order.status}
                          onChange={(e) =>
                            void handleOrderStatus(order.id, e.target.value as OrderStatus)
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

          {activeTab === 'billing' && hasBilling && (
            <div className="space-y-8">
              <form
                onSubmit={handleCreateInvoice}
                className="rounded-xl border border-charcoal-light bg-charcoal-dark p-6"
              >
                <h2 className="font-display text-xl font-semibold text-platinum">
                  Draft Customer Slip (Placeholder Only)
                </h2>
                <p className="mt-1 text-xs text-silver-muted">
                  Tax rules, GST formatting, and final invoicing workflows are pending business confirmation.
                </p>
                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <input
                    type="text"
                    required
                    value={invCustomer}
                    onChange={(e) => setInvCustomer(e.target.value)}
                    placeholder="Customer name"
                    className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                  />
                  <input
                    type="text"
                    required
                    value={invItemName}
                    onChange={(e) => setInvItemName(e.target.value)}
                    placeholder="Item description"
                    className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                  />
                  <input
                    type="number"
                    required
                    min={1}
                    value={invQty}
                    onChange={(e) => setInvQty(e.target.value)}
                    placeholder="Qty"
                    className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                  />
                  <input
                    type="number"
                    required
                    min={0}
                    value={invUnitPrice}
                    onChange={(e) => setInvUnitPrice(e.target.value)}
                    placeholder="Unit price (INR)"
                    className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="mt-4 rounded-lg bg-silver px-5 py-2.5 text-sm font-semibold text-jet hover:bg-platinum cursor-pointer"
                >
                  Save Draft Slip
                </button>
              </form>

              <div className="divide-y divide-charcoal rounded-xl border border-charcoal-light bg-charcoal-dark">
                {invoices.map((inv) => (
                  <div key={inv.id} className="flex flex-wrap items-center justify-between gap-4 p-5">
                    <div>
                      <p className="font-mono-tabular text-sm font-semibold text-platinum">
                        {inv.invoiceNumber}
                      </p>
                      <p className="text-xs text-silver-muted">
                        {inv.customerName} · {inv.shopName} · Draft placeholder
                      </p>
                    </div>
                    <span className="font-mono-tabular text-base font-semibold text-platinum">
                      {formatInr(inv.subtotalInr)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'restocking' && hasRestock && (
            <div className="space-y-8">
              <form
                onSubmit={handleRestockSubmit}
                className="rounded-xl border border-charcoal-light bg-charcoal-dark p-6"
              >
                <h2 className="font-display text-xl font-semibold text-platinum">
                  Submit Restock Request
                </h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-3">
                  <select
                    value={rstProductId}
                    onChange={(e) => setRstProductId(e.target.value)}
                    className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum focus:border-silver focus:outline-none"
                  >
                    {inventory.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name} ({item.stockQuantity} left)
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    required
                    min={1}
                    value={rstQty}
                    onChange={(e) => setRstQty(e.target.value)}
                    placeholder="Requested quantity"
                    className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                  />
                  <input
                    type="text"
                    required
                    value={rstReason}
                    onChange={(e) => setRstReason(e.target.value)}
                    placeholder="Reason for restock"
                    className="h-10 rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="mt-4 rounded-lg bg-silver px-5 py-2.5 text-sm font-medium text-jet hover:bg-platinum cursor-pointer"
                >
                  Send Request to Manager
                </button>
              </form>

              <div className="divide-y divide-charcoal rounded-xl border border-charcoal-light bg-charcoal-dark">
                {restockRequests.map((req) => (
                  <div
                    key={req.id}
                    className="flex flex-wrap items-center justify-between gap-4 p-5 text-sm"
                  >
                    <div>
                      <p className="font-semibold text-platinum">
                        {req.productName} · +{req.requestedQuantity} units
                      </p>
                      <p className="text-xs text-silver-muted">
                        {req.reason} · Status: {req.status}
                      </p>
                    </div>
                    {req.status === 'approved' && (
                      <button
                        type="button"
                        onClick={() => void handleMarkReceived(req.id)}
                        className="rounded-lg bg-silver px-3.5 py-1.5 text-xs font-medium text-jet hover:bg-platinum cursor-pointer"
                      >
                        Confirm Received
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </PortalShell>
  );
}
