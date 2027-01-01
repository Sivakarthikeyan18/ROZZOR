import { useState, type FormEvent } from 'react';
import { Plus, Receipt, Trash2 } from 'lucide-react';
import type { RozzorWiseApi } from '../store.ts';
import type { RwSale } from '../types.ts';
import { formatMoney, todayISO } from '../utils.ts';
import { ReceiptModal } from './ReceiptModal.tsx';

export function PurchasesView({
  rw,
  onToast,
}: {
  rw: RozzorWiseApi;
  onToast: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}) {
  const { state } = rw;
  const currency = state.settings.currency;
  const m = (v: number) => formatMoney(v, currency);

  const [supplierId, setSupplierId] = useState(state.suppliers[0]?.id ?? '');
  const [purchaseDate, setPurchaseDate] = useState(todayISO());
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<{ productId: string; quantity: string; unitCost: string }[]>([
    {
      productId: state.products[0]?.id ?? '',
      quantity: '10',
      unitCost: String(state.products[0]?.purchasePrice ?? 0),
    },
  ]);

  const addLine = () => {
    const first = state.products[0];
    setLines((prev) => [
      ...prev,
      { productId: first?.id ?? '', quantity: '1', unitCost: String(first?.purchasePrice ?? 0) },
    ]);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const res = rw.recordPurchase({
      supplierId,
      purchaseDate,
      notes,
      lines: lines.map((l) => ({
        productId: l.productId,
        quantity: Number(l.quantity) || 0,
        unitCost: Number(l.unitCost) || 0,
      })),
    });
    if (res.error) onToast(res.error, 'error');
    else {
      onToast(`Purchase ${res.purchase?.reference} recorded and stock added.`, 'success');
      setNotes('');
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-charcoal bg-charcoal-dark p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-platinum">Record Supplier Purchase</h2>
          <button type="button" onClick={addLine} className="inline-flex items-center gap-1 text-xs font-medium text-silver hover:text-platinum cursor-pointer">
            <Plus className="h-3.5 w-3.5" /> Add line
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className="h-10 rounded-xl border border-charcoal-light bg-jet px-3 text-xs text-platinum">
            <option value="">Direct purchase</option>
            {state.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <input type="date" value={purchaseDate} onChange={(e) => setPurchaseDate(e.target.value)} className="h-10 rounded-xl border border-charcoal-light bg-jet px-3 text-xs text-platinum" />
          <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Bill / dispatch note" className="h-10 rounded-xl border border-charcoal-light bg-jet px-3 text-xs text-platinum" />
        </div>

        <div className="space-y-2">
          {lines.map((line, idx) => (
            <div key={idx} className="grid gap-2 sm:grid-cols-[1fr_110px_120px_38px]">
              <select
                value={line.productId}
                onChange={(e) => {
                  const p = state.products.find((x) => x.id === e.target.value);
                  setLines((prev) =>
                    prev.map((l, i) =>
                      i === idx ? { ...l, productId: e.target.value, unitCost: String(p?.purchasePrice ?? l.unitCost) } : l
                    )
                  );
                }}
                className="h-9 rounded-xl border border-charcoal-light bg-jet px-3 text-xs text-platinum"
              >
                {state.products.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>)}
              </select>
              <input
                type="number"
                min="1"
                value={line.quantity}
                onChange={(e) => setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, quantity: e.target.value } : l)))}
                placeholder="Qty"
                className="h-9 rounded-xl border border-charcoal-light bg-jet px-3 font-mono text-xs text-platinum"
              />
              <input
                type="number"
                min="0"
                step="0.01"
                value={line.unitCost}
                onChange={(e) => setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, unitCost: e.target.value } : l)))}
                placeholder="Unit cost"
                className="h-9 rounded-xl border border-charcoal-light bg-jet px-3 font-mono text-xs text-platinum"
              />
              <button
                type="button"
                disabled={lines.length === 1}
                onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-charcoal-light bg-jet text-silver-dim hover:text-platinum disabled:opacity-35 cursor-pointer"
                aria-label="Remove line"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>

        <button type="submit" className="min-h-[42px] rounded-xl bg-silver px-6 text-xs font-semibold text-jet hover:bg-platinum cursor-pointer">
          Save Purchase & Receive Stock
        </button>
      </form>

      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-platinum">Purchase History</h3>
        {state.purchases.map((pu) => (
          <div key={pu.id} className="rounded-2xl border border-charcoal bg-charcoal-dark p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-mono text-xs font-semibold text-platinum">{pu.reference}</p>
                <p className="text-xs text-silver-muted">{pu.supplierName} · {pu.purchaseDate}</p>
              </div>
              <p className="font-mono text-sm font-semibold text-platinum">{m(pu.total)}</p>
            </div>
            <p className="mt-2 text-xs text-silver-dim">
              {pu.items.map((i) => `${i.productName} × ${i.quantity}`).join(' · ')}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SalesView({ rw }: { rw: RozzorWiseApi }) {
  const { state } = rw;
  const currency = state.settings.currency;
  const m = (v: number) => formatMoney(v, currency);
  const [selectedSale, setSelectedSale] = useState<RwSale | null>(null);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-display text-2xl font-semibold text-platinum">Sales Invoices</h2>
        <p className="text-xs text-silver-muted">{state.sales.length} completed bill(s) recorded</p>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-charcoal bg-charcoal-dark p-5">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-charcoal text-left text-silver-dim">
              <th className="py-2 pr-3">Reference</th>
              <th className="py-2 pr-3">Date</th>
              <th className="py-2 pr-3">Customer</th>
              <th className="py-2 pr-3 text-right">Discount</th>
              <th className="py-2 pr-3 text-right">GST</th>
              <th className="py-2 pr-3 text-right">Total</th>
              <th className="py-2 text-right">Receipt</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-charcoal/70">
            {state.sales.map((s) => (
              <tr key={s.id}>
                <td className="py-2.5 pr-3 font-mono font-semibold text-platinum">{s.reference}</td>
                <td className="py-2.5 pr-3 text-silver-muted">{s.saleDate}</td>
                <td className="py-2.5 pr-3 text-silver-light">
                  <div>{s.customerName}</div>
                  {s.customerPhone && <div className="font-mono text-[10px] text-silver-dim">{s.customerPhone}</div>}
                </td>
                <td className="py-2.5 pr-3 text-right font-mono text-silver-muted">{m(s.discountAmount)}</td>
                <td className="py-2.5 pr-3 text-right font-mono text-silver-muted">{m(s.gstTotal)}</td>
                <td className="py-2.5 pr-3 text-right font-mono font-semibold text-platinum">{m(s.total)}</td>
                <td className="py-2.5 text-right">
                  <button
                    type="button"
                    onClick={() => setSelectedSale(s)}
                    className="inline-flex items-center gap-1 rounded-lg border border-charcoal-light bg-jet px-2.5 py-1 text-[11px] font-medium text-platinum hover:border-silver cursor-pointer"
                  >
                    <Receipt className="h-3 w-3" />
                    <span>View</span>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selectedSale && (
        <ReceiptModal sale={selectedSale} settings={state.settings} onClose={() => setSelectedSale(null)} />
      )}
    </div>
  );
}
