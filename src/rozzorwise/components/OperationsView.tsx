import { useMemo, useState, type FormEvent } from 'react';
import { Barcode, ClipboardCheck, Printer, Trash2 } from 'lucide-react';
import type { RozzorWiseApi } from '../store.ts';
import { daysAgoISO, formatMoney, isCode39Compatible, todayISO } from '../utils.ts';
import { BarcodeLabel } from './BarcodeLabel.tsx';

type OpsSubTab = 'profit' | 'returns' | 'count' | 'units' | 'labels' | 'audit';

export function OperationsView({
  rw,
  onToast,
}: {
  rw: RozzorWiseApi;
  onToast: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}) {
  const { state, role } = rw;
  const currency = state.settings.currency;
  const m = (v: number) => formatMoney(v, currency);
  const canManage = role === 'owner' || role === 'manager';

  const [tab, setTab] = useState<OpsSubTab>('profit');

  // Expenses form
  const [expTitle, setExpTitle] = useState('');
  const [expCat, setExpCat] = useState('Utilities');
  const [expAmount, setExpAmount] = useState('');
  const [expNotes, setExpNotes] = useState('');

  // Returns form
  const [retType, setRetType] = useState<'customer' | 'supplier'>('customer');
  const [retProd, setRetProd] = useState(state.products[0]?.id ?? '');
  const [retQty, setRetQty] = useState('1');
  const [retCounterparty, setRetCounterparty] = useState('');
  const [retReason, setRetReason] = useState('');

  // Physical stock count draft
  const [counts, setCounts] = useState<Record<string, string>>({});

  // Units form
  const [unitProd, setUnitProd] = useState(state.products[0]?.id ?? '');
  const [unitName, setUnitName] = useState('');
  const [unitFactor, setUnitFactor] = useState('10');

  const forecast = useMemo(() => {
    const cutoff30 = daysAgoISO(29);
    const sales30 = state.sales.filter((s) => s.saleDate >= cutoff30);
    const soldMap = new Map<string, number>();
    for (const s of sales30) {
      for (const i of s.items) {
        soldMap.set(i.productId, (soldMap.get(i.productId) ?? 0) + i.quantity);
      }
    }
    const revenue = state.sales.reduce((s, x) => s + x.total, 0);
    const cogs = state.sales.reduce((s, x) => s + x.costTotal, 0);
    const expenses = state.expenses.reduce((s, e) => s + e.amount, 0);
    const estimates = state.products.map((p) => {
      const sold = soldMap.get(p.id) ?? 0;
      const dailyRate = sold / 30;
      const daysCover = dailyRate > 0 ? Math.round(p.quantity / dailyRate) : null;
      const reorder = Math.max(0, Math.round(sold - p.quantity + p.minStock));
      return { product: p, sold30: sold, daysCover, reorder };
    });
    return { revenue, cogs, gross: revenue - cogs, expenses, net: revenue - cogs - expenses, estimates };
  }, [state.expenses, state.products, state.sales]);

  const discrepancies = state.products.filter((p) => {
    const val = counts[p.id];
    if (val === undefined || val === '') return false;
    return Number(val) !== p.quantity;
  });

  const labelProducts = state.products.filter((p) => isCode39Compatible(p.barcode || p.sku));

  const submitExpense = (e: FormEvent) => {
    e.preventDefault();
    if (!expTitle.trim() || !expAmount) return;
    rw.addExpense({
      title: expTitle.trim(),
      category: expCat,
      amount: Number(expAmount) || 0,
      expenseDate: todayISO(),
      notes: expNotes.trim(),
    });
    setExpTitle(''); setExpAmount(''); setExpNotes('');
    onToast('Expense logged.', 'success');
  };

  const submitReturn = (e: FormEvent) => {
    e.preventDefault();
    const res = rw.recordReturn({
      returnType: retType,
      productId: retProd,
      quantity: Number(retQty) || 0,
      counterparty: retCounterparty,
      reason: retReason,
    });
    if (res.error) onToast(res.error, 'error');
    else {
      onToast('Return recorded and stock updated.', 'success');
      setRetQty('1'); setRetCounterparty(''); setRetReason('');
    }
  };

  const applyCount = () => {
    const numeric: Record<string, number> = {};
    for (const [id, raw] of Object.entries(counts)) {
      if (raw !== '') numeric[id] = Number(raw);
    }
    const changed = rw.applyStockCount(numeric);
    if (changed > 0) {
      onToast(`Reconciled ${changed} SKU(s) and updated audit trail.`, 'success');
      setCounts({});
    } else {
      onToast('No variances to apply.', 'info');
    }
  };

  const submitUnit = (e: FormEvent) => {
    e.preventDefault();
    if (!unitProd || !unitName.trim()) return;
    rw.saveProductUnit(unitProd, unitName, Number(unitFactor) || 1);
    onToast(`Saved unit conversion: 1 ${unitName.trim()}.`, 'success');
    setUnitName(''); setUnitFactor('10');
  };

  const tabs: { id: OpsSubTab; label: string }[] = [
    { id: 'profit', label: 'Profit & Forecast' },
    { id: 'returns', label: 'Returns' },
    ...(canManage ? [{ id: 'count' as OpsSubTab, label: 'Stock Count' }] : []),
    ...(canManage ? [{ id: 'units' as OpsSubTab, label: 'Unit Conversions' }] : []),
    { id: 'labels', label: 'Barcode Labels' },
    { id: 'audit', label: 'Audit Trail' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`min-h-[38px] rounded-xl px-4 text-xs font-medium transition-colors cursor-pointer ${
              tab === t.id
                ? 'bg-silver text-jet font-semibold'
                : 'border border-charcoal-light bg-charcoal-dark text-silver-light hover:border-silver'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'profit' && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: 'Recorded Revenue', val: m(forecast.revenue) },
              { label: 'Gross Profit', val: m(forecast.gross) },
              { label: 'Operating Expenses', val: m(forecast.expenses) },
              { label: 'Net Profit', val: m(forecast.net) },
            ].map((k) => (
              <div key={k.label} className="rounded-2xl border border-charcoal bg-charcoal-dark p-4">
                <p className="text-xs text-silver-muted">{k.label}</p>
                <p className="mt-1 font-mono text-xl font-semibold text-platinum">{k.val}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            <div className="rounded-2xl border border-charcoal bg-charcoal-dark p-5">
              <h3 className="text-sm font-semibold text-platinum">Operating Expenses</h3>
              {canManage && (
                <form onSubmit={submitExpense} className="mt-3 grid gap-2 sm:grid-cols-2">
                  <input required value={expTitle} onChange={(e) => setExpTitle(e.target.value)} placeholder="Expense title" className="h-9 rounded-xl border border-charcoal-light bg-jet px-3 text-xs text-platinum" />
                  <select value={expCat} onChange={(e) => setExpCat(e.target.value)} className="h-9 rounded-xl border border-charcoal-light bg-jet px-3 text-xs text-platinum">
                    <option>Utilities</option>
                    <option>Logistics</option>
                    <option>Rent</option>
                    <option>Salaries</option>
                    <option>Maintenance</option>
                  </select>
                  <input required type="number" min="0" step="0.01" value={expAmount} onChange={(e) => setExpAmount(e.target.value)} placeholder="Amount" className="h-9 rounded-xl border border-charcoal-light bg-jet px-3 font-mono text-xs text-platinum" />
                  <input value={expNotes} onChange={(e) => setExpNotes(e.target.value)} placeholder="Notes" className="h-9 rounded-xl border border-charcoal-light bg-jet px-3 text-xs text-platinum" />
                  <button type="submit" className="min-h-[38px] rounded-xl bg-silver text-xs font-semibold text-jet hover:bg-platinum sm:col-span-2 cursor-pointer">
                    Record Expense
                  </button>
                </form>
              )}
              <div className="mt-4 divide-y divide-charcoal/70">
                {state.expenses.map((ex) => (
                  <div key={ex.id} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                    <div>
                      <p className="font-medium text-platinum">{ex.title}</p>
                      <p className="text-silver-dim">{ex.category} · {ex.expenseDate}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-semibold text-platinum">{m(ex.amount)}</span>
                      {canManage && (
                        <button type="button" onClick={() => rw.deleteExpense(ex.id)} className="text-silver-dim hover:text-platinum cursor-pointer" aria-label={`Delete ${ex.title}`}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-charcoal bg-charcoal-dark p-5">
              <h3 className="text-sm font-semibold text-platinum">30-Day Sales-Rate Restock Estimates</h3>
              <div className="mt-3 divide-y divide-charcoal/70">
                {forecast.estimates.map((e) => (
                  <div key={e.product.id} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-platinum">{e.product.name}</p>
                      <p className="text-silver-dim">
                        {e.sold30} sold (30d) · Cover: {e.daysCover !== null ? `${e.daysCover}d` : '—'}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-xs font-semibold text-platinum">
                      {e.reorder > 0 ? `Order ~${e.reorder}` : 'Healthy'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'returns' && (
        <div className="grid gap-6 xl:grid-cols-2">
          <form onSubmit={submitReturn} className="space-y-3 rounded-2xl border border-charcoal bg-charcoal-dark p-5 h-fit">
            <h3 className="text-sm font-semibold text-platinum">Record Customer / Supplier Return</h3>
            <select value={retType} onChange={(e) => setRetType(e.target.value as 'customer' | 'supplier')} className="h-10 w-full rounded-xl border border-charcoal-light bg-jet px-3 text-xs text-platinum">
              <option value="customer">Customer Return (+ Stock Back)</option>
              <option value="supplier">Supplier Return (− Return to Mill)</option>
            </select>
            <select value={retProd} onChange={(e) => setRetProd(e.target.value)} className="h-10 w-full rounded-xl border border-charcoal-light bg-jet px-3 text-xs text-platinum">
              {state.products.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.quantity} {p.baseUnit})</option>)}
            </select>
            <div className="grid gap-2 sm:grid-cols-2">
              <input required type="number" min="1" value={retQty} onChange={(e) => setRetQty(e.target.value)} placeholder="Quantity" className="h-10 rounded-xl border border-charcoal-light bg-jet px-3 font-mono text-xs text-platinum" />
              <input value={retCounterparty} onChange={(e) => setRetCounterparty(e.target.value)} placeholder="Customer / Supplier name" className="h-10 rounded-xl border border-charcoal-light bg-jet px-3 text-xs text-platinum" />
            </div>
            <input required value={retReason} onChange={(e) => setRetReason(e.target.value)} placeholder="Reason (e.g. weave defect, wrong size)" className="h-10 w-full rounded-xl border border-charcoal-light bg-jet px-3 text-xs text-platinum" />
            <button type="submit" className="w-full min-h-[42px] rounded-xl bg-silver text-xs font-semibold text-jet hover:bg-platinum cursor-pointer">
              Record Return & Update Stock
            </button>
          </form>

          <div className="rounded-2xl border border-charcoal bg-charcoal-dark p-5">
            <h3 className="text-sm font-semibold text-platinum">Recent Returns</h3>
            <div className="mt-3 divide-y divide-charcoal/70">
              {state.returns.length === 0 ? (
                <p className="py-8 text-center text-xs text-silver-dim">No returns recorded yet.</p>
              ) : (
                state.returns.map((r) => (
                  <div key={r.id} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                    <div>
                      <p className="font-medium text-platinum">{r.reference} · {r.returnType === 'customer' ? 'Customer' : 'Supplier'}</p>
                      <p className="text-silver-dim">{r.productName} × {r.quantity} · {r.reason}</p>
                    </div>
                    <span className="font-mono font-semibold text-platinum">{m(r.total)}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'count' && canManage && (
        <div className="rounded-2xl border border-charcoal bg-charcoal-dark p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-silver-muted">
              <ClipboardCheck className="h-4 w-4 text-silver" />
              <span>{discrepancies.length} variance(s) queued for reconciliation</span>
            </div>
            <button
              type="button"
              onClick={applyCount}
              disabled={discrepancies.length === 0}
              className="min-h-[38px] rounded-xl bg-silver px-4 text-xs font-semibold text-jet hover:bg-platinum disabled:opacity-40 cursor-pointer"
            >
              Apply Reconciliation & Log Audit
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-charcoal text-left text-silver-dim">
                  <th className="py-2">Product</th>
                  <th className="py-2 text-right">System Qty</th>
                  <th className="py-2 text-right">Physical Count</th>
                  <th className="py-2 text-right">Variance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-charcoal/70">
                {state.products.map((p) => {
                  const raw = counts[p.id] ?? String(p.quantity);
                  const diff = Number(raw) - p.quantity;
                  return (
                    <tr key={p.id}>
                      <td className="py-2">
                        <p className="font-medium text-platinum">{p.name}</p>
                        <p className="font-mono text-[10px] text-silver-dim">{p.sku}</p>
                      </td>
                      <td className="py-2 text-right font-mono text-silver-light">{p.quantity}</td>
                      <td className="py-2 text-right">
                        <input
                          type="number"
                          min="0"
                          value={raw}
                          onChange={(e) => setCounts((prev) => ({ ...prev, [p.id]: e.target.value }))}
                          className="h-8 w-24 rounded-lg border border-charcoal-light bg-jet px-2 text-right font-mono text-xs text-platinum"
                        />
                      </td>
                      <td className="py-2 text-right font-mono font-semibold text-platinum">
                        {Number.isFinite(diff) ? (diff > 0 ? `+${diff}` : diff) : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'units' && canManage && (
        <div className="grid gap-6 xl:grid-cols-2">
          <form onSubmit={submitUnit} className="space-y-3 rounded-2xl border border-charcoal bg-charcoal-dark p-5 h-fit">
            <h3 className="text-sm font-semibold text-platinum">Alternate Unit Conversion</h3>
            <select value={unitProd} onChange={(e) => setUnitProd(e.target.value)} className="h-10 w-full rounded-xl border border-charcoal-light bg-jet px-3 text-xs text-platinum">
              {state.products.map((p) => <option key={p.id} value={p.id}>{p.name} (base: {p.baseUnit})</option>)}
            </select>
            <input required value={unitName} onChange={(e) => setUnitName(e.target.value)} placeholder="Alternate unit (e.g. Roll, Bolt, Than, Box)" className="h-10 w-full rounded-xl border border-charcoal-light bg-jet px-3 text-xs text-platinum" />
            <input required type="number" min="1" value={unitFactor} onChange={(e) => setUnitFactor(e.target.value)} placeholder="Base units per alternate unit" className="h-10 w-full rounded-xl border border-charcoal-light bg-jet px-3 font-mono text-xs text-platinum" />
            <button type="submit" className="w-full min-h-[40px] rounded-xl bg-silver text-xs font-semibold text-jet hover:bg-platinum cursor-pointer">
              Save Conversion
            </button>
          </form>

          <div className="rounded-2xl border border-charcoal bg-charcoal-dark p-5">
            <h3 className="text-sm font-semibold text-platinum">Configured Conversions</h3>
            <div className="mt-3 divide-y divide-charcoal/70">
              {state.productUnits.map((u) => {
                const prod = state.products.find((p) => p.id === u.productId);
                return (
                  <div key={u.id} className="flex items-center justify-between py-2.5 text-xs">
                    <span className="text-silver-light">
                      <strong className="text-platinum">{prod?.name ?? 'Product'}</strong> · {u.unitName}
                    </span>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-platinum">1 = {u.baseUnits} {prod?.baseUnit ?? 'unit'}</span>
                      <button type="button" onClick={() => rw.deleteProductUnit(u.id)} className="text-silver-dim hover:text-platinum cursor-pointer" aria-label="Delete unit">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {tab === 'labels' && (
        <div className="rounded-2xl border border-charcoal bg-charcoal-dark p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-semibold text-platinum">
                <Barcode className="h-4 w-4 text-silver" /> Code 39 Printable Barcode Sheet
              </h3>
              <p className="text-xs text-silver-dim">{labelProducts.length} compatible garment/fabric tags ready</p>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-silver px-4 text-xs font-semibold text-jet hover:bg-platinum print:hidden cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print Label Sheet</span>
            </button>
          </div>
          <div className="mt-5 flex flex-wrap gap-3">
            {labelProducts.map((p) => (
              <BarcodeLabel
                key={p.id}
                code={p.barcode || p.sku}
                label={p.name}
                priceText={m(p.sellingPrice)}
              />
            ))}
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="overflow-x-auto rounded-2xl border border-charcoal bg-charcoal-dark p-5">
          <h3 className="text-sm font-semibold text-platinum">Business Audit Trail</h3>
          <table className="mt-3 w-full text-xs">
            <thead>
              <tr className="border-b border-charcoal text-left text-silver-dim">
                <th className="py-2 pr-3">When</th>
                <th className="py-2 pr-3">Role</th>
                <th className="py-2 pr-3">Action</th>
                <th className="py-2 pr-3">Module</th>
                <th className="py-2">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-charcoal/70">
              {state.activity.map((a) => (
                <tr key={a.id}>
                  <td className="py-2 pr-3 font-mono text-[10px] text-silver-dim whitespace-nowrap">
                    {new Date(a.createdAt).toLocaleString('en-IN')}
                  </td>
                  <td className="py-2 pr-3 uppercase text-[10px] text-silver-muted">{a.actorRole}</td>
                  <td className="py-2 pr-3 font-medium text-platinum">{a.action}</td>
                  <td className="py-2 pr-3 text-silver-muted">{a.entity}</td>
                  <td className="py-2 text-silver-light">{a.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
