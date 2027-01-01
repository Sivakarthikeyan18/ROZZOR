import { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, Download, Package, TrendingUp, Wallet } from 'lucide-react';
import type { RozzorWiseApi } from '../store.ts';
import type { RwTabId } from '../types.ts';
import {
  downloadCSV,
  formatMoney,
  formatNumber,
  grossProfit,
  inventoryValue,
  lastNDays,
  retailValue,
  stockStatus,
  todayISO,
  topSelling,
} from '../utils.ts';

export function DashboardView({
  rw,
  onNavigateTab,
}: {
  rw: RozzorWiseApi;
  onNavigateTab: (tab: RwTabId) => void;
}) {
  const { state } = rw;
  const currency = state.settings.currency;
  const m = (v: number) => formatMoney(v, currency);

  const metrics = useMemo(() => {
    const today = todayISO();
    const todaySales = state.sales.filter((s) => s.saleDate === today);
    const lowOrOut = state.products.filter((p) => stockStatus(p.quantity, p.minStock) !== 'healthy');
    const outCount = state.products.filter((p) => stockStatus(p.quantity, p.minStock) === 'out').length;
    const days = lastNDays(14);
    const daily = days.map((d) => {
      const daySales = state.sales.filter((s) => s.saleDate === d);
      const rev = daySales.reduce((a, b) => a + b.total, 0);
      const cost = daySales.reduce((a, b) => a + b.costTotal, 0);
      return {
        date: d.slice(5),
        revenue: Math.round(rev),
        profit: Math.round(rev - cost),
      };
    });
    const gp14 = grossProfit(state.sales.filter((s) => s.saleDate >= days[0]));
    return {
      todayRev: todaySales.reduce((a, b) => a + b.total, 0),
      todayCount: todaySales.length,
      costVal: inventoryValue(state.products),
      retailVal: retailValue(state.products),
      totalUnits: state.products.reduce((a, p) => a + p.quantity, 0),
      lowOrOut,
      outCount,
      daily,
      gp14,
      top: topSelling(state.sales, 5),
    };
  }, [state]);

  return (
    <div className="space-y-6">
      {/* Morning Briefing */}
      <section className="rounded-2xl border border-charcoal bg-charcoal-dark p-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-silver">
          Daily Briefing
        </p>
        <h2 className="mt-1.5 font-display text-2xl font-semibold text-platinum sm:text-3xl">
          {metrics.lowOrOut.length > 0
            ? `${metrics.lowOrOut.length} SKU(s) need attention today`
            : 'All textile stock levels are healthy'}
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-silver-muted">
          Today’s counter revenue stands at <strong className="text-platinum">{m(metrics.todayRev)}</strong> across{' '}
          {metrics.todayCount} invoice(s). Last 14 days gross profit is{' '}
          <strong className="text-platinum">{m(metrics.gp14.profit)}</strong> on {m(metrics.gp14.revenue)} revenue.
        </p>
        <div className="mt-5 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => onNavigateTab('pos')}
            className="min-h-[40px] rounded-xl bg-silver px-4 text-xs font-semibold text-jet hover:bg-platinum cursor-pointer"
          >
            Open POS Counter
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('purchases')}
            className="min-h-[40px] rounded-xl border border-charcoal-edge bg-jet px-4 text-xs font-medium text-silver-light hover:border-silver cursor-pointer"
          >
            Record Purchase
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('intake')}
            className="min-h-[40px] rounded-xl border border-charcoal-edge bg-jet px-4 text-xs font-medium text-silver-light hover:border-silver cursor-pointer"
          >
            Import Invoice / Sheet
          </button>
        </div>
      </section>

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            icon: Wallet,
            label: "Today's Counter Sales",
            value: m(metrics.todayRev),
            detail: `${metrics.todayCount} invoice(s) recorded`,
          },
          {
            icon: Package,
            label: 'Stock Value (At Cost)',
            value: m(metrics.costVal),
            detail: `${formatNumber(metrics.totalUnits)} units · Retail ${m(metrics.retailVal)}`,
          },
          {
            icon: TrendingUp,
            label: '14-Day Gross Profit',
            value: m(metrics.gp14.profit),
            detail: `From ${m(metrics.gp14.revenue)} revenue`,
          },
          {
            icon: AlertTriangle,
            label: 'Stock Alerts',
            value: `${metrics.lowOrOut.length}`,
            detail: `${metrics.outCount} out of stock`,
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl border border-charcoal bg-charcoal-dark p-5"
            >
              <div className="flex items-center justify-between text-silver-muted">
                <span className="text-xs font-medium">{card.label}</span>
                <Icon className="h-4 w-4 text-silver" />
              </div>
              <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-platinum">
                {card.value}
              </p>
              <p className="mt-1 text-xs text-silver-dim">{card.detail}</p>
            </div>
          );
        })}
      </div>

      {/* Charts + Priorities */}
      <div className="grid gap-6 xl:grid-cols-12">
        <div className="rounded-2xl border border-charcoal bg-charcoal-dark p-5 xl:col-span-8">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-platinum">14-Day Revenue & Gross Profit</h3>
              <p className="text-xs text-silver-dim">Daily monochrome trend from completed invoices</p>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={metrics.daily}>
                <CartesianGrid stroke="var(--color-charcoal)" strokeDasharray="3 3" />
                <XAxis dataKey="date" stroke="var(--color-silver-dim)" fontSize={11} />
                <YAxis stroke="var(--color-silver-dim)" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--color-charcoal-dark)',
                    border: '1px solid var(--color-charcoal-light)',
                    borderRadius: '10px',
                    color: 'var(--color-platinum)',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  name="Revenue"
                  stroke="var(--color-platinum)"
                  fill="var(--color-silver)"
                  fillOpacity={0.18}
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="profit"
                  name="Gross Profit"
                  stroke="var(--color-silver-muted)"
                  fill="var(--color-charcoal-edge)"
                  fillOpacity={0.22}
                  strokeWidth={1.75}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-charcoal bg-charcoal-dark p-5 xl:col-span-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-platinum">Low & Out-of-Stock</h3>
            <button
              type="button"
              onClick={() => onNavigateTab('alerts')}
              className="text-xs font-medium text-silver hover:text-platinum cursor-pointer"
            >
              View all
            </button>
          </div>
          <div className="mt-3 divide-y divide-charcoal/80">
            {metrics.lowOrOut.length === 0 ? (
              <p className="py-8 text-center text-xs text-silver-dim">No alerts right now.</p>
            ) : (
              metrics.lowOrOut.slice(0, 6).map((p) => {
                const st = stockStatus(p.quantity, p.minStock);
                return (
                  <div key={p.id} className="flex items-center justify-between gap-2 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-platinum">{p.name}</p>
                      <p className="font-mono text-[10px] text-silver-dim">{p.sku}</p>
                    </div>
                    <span className="shrink-0 rounded-lg border border-charcoal-light bg-jet px-2 py-0.5 font-mono text-[11px] font-semibold text-platinum">
                      {st === 'out' ? 'OUT' : `${p.quantity}/${p.minStock}`}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Top sellers + Recent Activity */}
      <div className="grid gap-6 xl:grid-cols-2">
        <div className="rounded-2xl border border-charcoal bg-charcoal-dark p-5">
          <h3 className="text-sm font-semibold text-platinum">Top-Selling Products</h3>
          <div className="mt-3 divide-y divide-charcoal/80">
            {metrics.top.length === 0 ? (
              <p className="py-6 text-center text-xs text-silver-dim">No sales recorded yet.</p>
            ) : (
              metrics.top.map((item, idx) => (
                <div key={item.sku} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-platinum">
                      {idx + 1}. {item.name}
                    </p>
                    <p className="font-mono text-[10px] text-silver-dim">
                      {item.sku} · {item.units} units sold
                    </p>
                  </div>
                  <span className="font-mono font-semibold text-platinum">{m(item.revenue)}</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-charcoal bg-charcoal-dark p-5">
          <h3 className="text-sm font-semibold text-platinum">Recent Activity</h3>
          <div className="mt-3 divide-y divide-charcoal/80">
            {state.activity.slice(0, 6).map((a) => (
              <div key={a.id} className="py-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-platinum">{a.action.replace(/_/g, ' ')}</span>
                  <span className="font-mono text-[10px] text-silver-dim">
                    {new Date(a.createdAt).toLocaleDateString('en-IN')}
                  </span>
                </div>
                <p className="mt-0.5 text-silver-muted">{a.details}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function ReportsView({ rw }: { rw: RozzorWiseApi }) {
  const { state } = rw;
  const currency = state.settings.currency;
  const m = (v: number) => formatMoney(v, currency);

  const gp = grossProfit(state.sales);
  const totalExpenses = state.expenses.reduce((s, e) => s + e.amount, 0);
  const netProfit = gp.profit - totalExpenses;

  const byCategory = useMemo(() => {
    const catMap = new Map(state.categories.map((c) => [c.id, c.name]));
    const totals = new Map<string, { name: string; costValue: number; retailValue: number; units: number }>();
    for (const p of state.products) {
      const name = catMap.get(p.categoryId) ?? 'Uncategorized';
      const cur = totals.get(name) ?? { name, costValue: 0, retailValue: 0, units: 0 };
      cur.costValue += p.quantity * p.purchasePrice;
      cur.retailValue += p.quantity * p.sellingPrice;
      cur.units += p.quantity;
      totals.set(name, cur);
    }
    return [...totals.values()].sort((a, b) => b.costValue - a.costValue);
  }, [state.categories, state.products]);

  const exportInventoryReport = () => {
    downloadCSV('rozzorwise-inventory-report.csv', [
      ['SKU', 'Barcode', 'Name', 'Quantity', 'Base Unit', 'Min Stock', 'Cost Price', 'Selling Price', 'GST %', 'Stock Value'],
      ...state.products.map((p) => [
        p.sku,
        p.barcode,
        p.name,
        p.quantity,
        p.baseUnit,
        p.minStock,
        p.purchasePrice,
        p.sellingPrice,
        p.gstRate,
        p.quantity * p.purchasePrice,
      ]),
    ]);
  };

  const exportSalesReport = () => {
    downloadCSV('rozzorwise-sales-report.csv', [
      ['Reference', 'Date', 'Customer', 'Phone', 'Subtotal', 'Discount', 'GST', 'Total', 'COGS', 'Gross Profit'],
      ...state.sales.map((s) => [
        s.reference,
        s.saleDate,
        s.customerName,
        s.customerPhone,
        s.subtotal,
        s.discountAmount,
        s.gstTotal,
        s.total,
        s.costTotal,
        s.total - s.costTotal,
      ]),
    ]);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-semibold text-platinum">Reports & Valuation</h2>
          <p className="text-xs text-silver-muted">Category stock valuation, profit margins, and CSV downloads</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={exportInventoryReport}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-charcoal-edge bg-charcoal-dark px-3.5 text-xs font-medium text-platinum hover:border-silver cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Inventory CSV</span>
          </button>
          <button
            type="button"
            onClick={exportSalesReport}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-silver px-3.5 text-xs font-semibold text-jet hover:bg-platinum cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Sales CSV</span>
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Total Revenue', val: m(gp.revenue) },
          { label: 'Cost of Goods', val: m(gp.cost) },
          { label: 'Gross Profit', val: m(gp.profit) },
          { label: 'Net After Expenses', val: m(netProfit) },
        ].map((k) => (
          <div key={k.label} className="rounded-2xl border border-charcoal bg-charcoal-dark p-4">
            <p className="text-xs text-silver-muted">{k.label}</p>
            <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-platinum">{k.val}</p>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-charcoal bg-charcoal-dark p-5">
        <h3 className="text-sm font-semibold text-platinum">Inventory Value by Category</h3>
        <div className="mt-4 h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={byCategory}>
              <CartesianGrid stroke="var(--color-charcoal)" strokeDasharray="3 3" />
              <XAxis dataKey="name" stroke="var(--color-silver-dim)" fontSize={11} />
              <YAxis stroke="var(--color-silver-dim)" fontSize={11} />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'var(--color-charcoal-dark)',
                  border: '1px solid var(--color-charcoal-light)',
                  borderRadius: '10px',
                  color: 'var(--color-platinum)',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="costValue" name="Cost Value" fill="var(--color-silver-muted)" radius={[4, 4, 0, 0]} />
              <Bar dataKey="retailValue" name="Retail Value" fill="var(--color-platinum)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-charcoal bg-charcoal-dark p-5">
        <h3 className="text-sm font-semibold text-platinum">Category Summary Table</h3>
        <table className="mt-3 w-full text-xs">
          <thead>
            <tr className="border-b border-charcoal text-left text-silver-dim">
              <th className="py-2">Category</th>
              <th className="py-2 text-right">Units</th>
              <th className="py-2 text-right">Cost Value</th>
              <th className="py-2 text-right">Retail Value</th>
              <th className="py-2 text-right">Potential Margin</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-charcoal/70">
            {byCategory.map((row) => (
              <tr key={row.name}>
                <td className="py-2.5 font-medium text-platinum">{row.name}</td>
                <td className="py-2.5 text-right font-mono tabular-nums text-silver-light">
                  {formatNumber(row.units)}
                </td>
                <td className="py-2.5 text-right font-mono tabular-nums text-silver-light">
                  {m(row.costValue)}
                </td>
                <td className="py-2.5 text-right font-mono tabular-nums text-platinum">
                  {m(row.retailValue)}
                </td>
                <td className="py-2.5 text-right font-mono tabular-nums text-silver">
                  {m(row.retailValue - row.costValue)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
