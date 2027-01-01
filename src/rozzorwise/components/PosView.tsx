import { useMemo, useState, type FormEvent } from 'react';
import { Barcode, Minus, Plus, Search, Trash2, UserPlus } from 'lucide-react';
import type { RozzorWiseApi } from '../store.ts';
import { RW_ROLE_DISCOUNT_LIMIT_PERCENT, type RwCustomer, type RwSale } from '../types.ts';
import { formatMoney, normalizePhone } from '../utils.ts';
import { CameraScanner } from './CameraScanner.tsx';
import { ReceiptModal } from './ReceiptModal.tsx';

interface CartLine {
  productId: string;
  unitName: string;
  factor: number;
  displayQuantity: number;
}

export function PosView({ rw, onToast }: { rw: RozzorWiseApi; onToast: (msg: string, tone?: 'info' | 'success' | 'error') => void }) {
  const { state, role } = rw;
  const currency = state.settings.currency;
  const m = (v: number) => formatMoney(v, currency);
  const discountLimitPct = RW_ROLE_DISCOUNT_LIMIT_PERCENT[role];

  const [scanInput, setScanInput] = useState('');
  const [query, setQuery] = useState('');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [discountMode, setDiscountMode] = useState<'percent' | 'fixed'>('percent');
  const [discountValue, setDiscountValue] = useState('0');
  const [receiptSale, setReceiptSale] = useState<RwSale | null>(null);

  const productById = useMemo(
    () => new Map(state.products.map((p) => [p.id, p])),
    [state.products]
  );

  const addProduct = (productId: string) => {
    const prod = productById.get(productId);
    if (!prod) return;
    if (prod.quantity <= 0) {
      onToast(`${prod.name} is out of stock.`, 'error');
      return;
    }
    setCart((prev) => {
      const existing = prev.find((l) => l.productId === productId);
      if (existing) {
        const nextBase = (existing.displayQuantity + 1) * existing.factor;
        if (nextBase > prod.quantity) {
          onToast(`Only ${prod.quantity} ${prod.baseUnit} in stock.`, 'error');
          return prev;
        }
        return prev.map((l) =>
          l.productId === productId ? { ...l, displayQuantity: l.displayQuantity + 1 } : l
        );
      }
      return [...prev, { productId, unitName: prod.baseUnit, factor: 1, displayQuantity: 1 }];
    });
  };

  const handleScanCode = (raw: string) => {
    const code = raw.trim().toLowerCase();
    if (!code) return;
    const match = state.products.find(
      (p) => p.barcode.trim().toLowerCase() === code || p.sku.trim().toLowerCase() === code
    );
    if (!match) {
      onToast(`No SKU/barcode matched "${raw.trim()}".`, 'error');
      return;
    }
    addProduct(match.id);
    onToast(`Added ${match.name}.`, 'success');
    setScanInput('');
  };

  const handleScanSubmit = (e: FormEvent) => {
    e.preventDefault();
    handleScanCode(scanInput);
  };

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.products.filter(
      (p) =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q)
    );
  }, [state.products, query]);

  const customerMatches = useMemo(() => {
    const qName = customerName.trim().toLowerCase();
    const qPhone = normalizePhone(customerPhone);
    if (!qName && !qPhone) return [];
    return state.customers
      .filter(
        (c) =>
          (qName && c.name.toLowerCase().includes(qName)) ||
          (qPhone && normalizePhone(c.phone).includes(qPhone))
      )
      .slice(0, 4);
  }, [state.customers, customerName, customerPhone]);

  const selectCustomer = (c: RwCustomer) => {
    setCustomerName(c.name);
    setCustomerPhone(c.phone);
  };

  const handleQuickAddCustomer = () => {
    const res = rw.addCustomer(customerName, customerPhone);
    if (res.error) onToast(res.error, 'error');
    else onToast(`Saved customer ${res.customer?.name}.`, 'success');
  };

  const changeQty = (productId: string, delta: number) => {
    const prod = productById.get(productId);
    if (!prod) return;
    setCart((prev) =>
      prev
        .map((l) => {
          if (l.productId !== productId) return l;
          const next = l.displayQuantity + delta;
          if (next <= 0) return null;
          if (next * l.factor > prod.quantity) {
            onToast(`Max available: ${Math.floor(prod.quantity / l.factor)} ${l.unitName}.`, 'error');
            return l;
          }
          return { ...l, displayQuantity: next };
        })
        .filter((x): x is CartLine => Boolean(x))
    );
  };

  const changeUnit = (productId: string, unitName: string) => {
    const prod = productById.get(productId);
    if (!prod) return;
    const alt = state.productUnits.find((u) => u.productId === productId && u.unitName === unitName);
    const factor = alt ? alt.baseUnits : 1;
    setCart((prev) =>
      prev.map((l) => {
        if (l.productId !== productId) return l;
        const maxQty = Math.floor(prod.quantity / factor);
        if (maxQty <= 0) {
          onToast(`Not enough stock for 1 ${unitName} (${factor} ${prod.baseUnit}).`, 'error');
          return l;
        }
        return { ...l, unitName, factor, displayQuantity: Math.min(l.displayQuantity, maxQty) };
      })
    );
  };

  const subtotal = useMemo(
    () =>
      cart.reduce((sum, l) => {
        const prod = productById.get(l.productId);
        return sum + (prod ? prod.sellingPrice * l.displayQuantity * l.factor : 0);
      }, 0),
    [cart, productById]
  );

  const rawDisc = Math.max(0, Number(discountValue) || 0);
  const computedDiscount = Math.min(
    subtotal,
    discountMode === 'percent' ? (subtotal * rawDisc) / 100 : rawDisc
  );
  const discountRatio = subtotal > 0 ? computedDiscount / subtotal : 0;
  const gstEstimate = cart.reduce((sum, l) => {
    const prod = productById.get(l.productId);
    if (!prod) return sum;
    const lineSub = prod.sellingPrice * l.displayQuantity * l.factor;
    return sum + lineSub * (1 - discountRatio) * (prod.gstRate / 100);
  }, 0);
  const grandTotal = Math.max(0, subtotal - computedDiscount + gstEstimate);

  const handleCompleteBill = () => {
    const res = rw.recordSale({
      lines: cart,
      customerName,
      customerPhone,
      discountMode,
      discountValue: rawDisc,
    });
    if (res.error) {
      onToast(res.error, 'error');
      return;
    }
    if (res.sale) {
      setReceiptSale(res.sale);
      setCart([]);
      setDiscountValue('0');
      onToast(`Bill ${res.sale.reference} completed and stock updated.`, 'success');
    }
  };

  return (
    <div className="grid gap-6 xl:grid-cols-12">
      {/* Left: Barcode + Product Selector */}
      <div className="space-y-4 xl:col-span-7">
        <div className="rounded-2xl border border-charcoal bg-charcoal-dark p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-silver">
            Barcode & Quick Scan
          </p>
          <form onSubmit={handleScanSubmit} className="mt-3 flex gap-2">
            <div className="relative flex-1">
              <Barcode className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-silver-dim" />
              <input
                type="text"
                value={scanInput}
                onChange={(e) => setScanInput(e.target.value)}
                placeholder="Scan barcode or enter SKU (press Enter)..."
                className="h-10 w-full rounded-xl border border-charcoal-light bg-jet pl-9 pr-3 text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="inline-flex h-10 items-center rounded-xl bg-silver px-4 text-xs font-semibold text-jet hover:bg-platinum whitespace-nowrap cursor-pointer"
            >
              Add Item
            </button>
          </form>
          <div className="mt-3">
            <CameraScanner onDetected={handleScanCode} />
          </div>
        </div>

        <div className="rounded-2xl border border-charcoal bg-charcoal-dark p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-platinum">Textile Catalogue</h2>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-silver-dim" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name, SKU, barcode..."
                className="h-9 w-full rounded-xl border border-charcoal-light bg-jet pl-8 pr-3 text-xs text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredProducts.map((p) => {
              const out = p.quantity <= 0;
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={out}
                  onClick={() => addProduct(p.id)}
                  className={`flex flex-col justify-between rounded-xl border p-3.5 text-left transition-all ${
                    out
                      ? 'border-charcoal bg-jet/40 opacity-50 cursor-not-allowed'
                      : 'border-charcoal bg-jet hover:-translate-y-0.5 hover:border-silver/60 cursor-pointer'
                  }`}
                >
                  <div>
                    <p className="line-clamp-2 text-xs font-semibold text-platinum">{p.name}</p>
                    <p className="mt-0.5 font-mono text-[10px] text-silver-dim">{p.sku}</p>
                  </div>
                  <div className="mt-3 flex items-baseline justify-between gap-2">
                    <span className="font-mono text-sm font-semibold text-platinum">
                      {m(p.sellingPrice)}
                    </span>
                    <span className="text-[11px] text-silver-muted">
                      {out ? 'Out' : `${p.quantity} ${p.baseUnit}`}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right: Current Bill */}
      <div className="flex flex-col rounded-2xl border border-charcoal bg-charcoal-dark p-5 xl:col-span-5">
        <div className="border-b border-charcoal pb-3">
          <h2 className="text-sm font-semibold text-platinum">Current Bill</h2>
          <p className="text-xs text-silver-muted">
            {cart.length} line(s) · stock deducts only when invoice is completed
          </p>
        </div>

        {/* Customer Lookup */}
        <div className="mt-4 space-y-2">
          <div className="grid gap-2 sm:grid-cols-2">
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Customer name"
              className="h-9 rounded-xl border border-charcoal-light bg-jet px-3 text-xs text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
            />
            <input
              type="tel"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="Phone number"
              className="h-9 rounded-xl border border-charcoal-light bg-jet px-3 text-xs text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
            />
          </div>
          {customerMatches.length > 0 && (
            <div className="divide-y divide-charcoal rounded-xl border border-charcoal-light bg-jet">
              {customerMatches.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => selectCustomer(c)}
                  className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-charcoal cursor-pointer"
                >
                  <span className="font-medium text-platinum">{c.name}</span>
                  <span className="font-mono text-silver-muted">{c.phone}</span>
                </button>
              ))}
            </div>
          )}
          {(customerName.trim() || customerPhone.trim()) && customerMatches.length === 0 && (
            <button
              type="button"
              onClick={handleQuickAddCustomer}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-silver hover:text-platinum cursor-pointer"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>Save as new customer</span>
            </button>
          )}
        </div>

        {/* Cart Lines */}
        <div className="mt-4 min-h-[220px] flex-1 divide-y divide-charcoal/80">
          {cart.length === 0 ? (
            <div className="grid min-h-[220px] place-items-center text-center text-xs text-silver-dim">
              <div>
                <Barcode className="mx-auto mb-2 h-8 w-8 opacity-40" />
                <p>Scan a barcode or tap a product to build a bill</p>
              </div>
            </div>
          ) : (
            cart.map((line) => {
              const prod = productById.get(line.productId);
              if (!prod) return null;
              const altUnits = state.productUnits.filter((u) => u.productId === prod.id);
              const lineAmount = prod.sellingPrice * line.displayQuantity * line.factor;
              return (
                <div key={line.productId} className="flex flex-wrap items-center gap-2 py-3">
                  <div className="min-w-[120px] flex-1">
                    <p className="truncate text-xs font-semibold text-platinum">{prod.name}</p>
                    <p className="text-[11px] text-silver-dim">
                      {m(prod.sellingPrice * line.factor)}/{line.unitName} · GST {prod.gstRate}%
                    </p>
                  </div>

                  {altUnits.length > 0 && (
                    <select
                      aria-label={`Unit for ${prod.name}`}
                      value={line.unitName}
                      onChange={(e) => changeUnit(prod.id, e.target.value)}
                      className="h-7 rounded-lg border border-charcoal-light bg-jet px-1.5 text-[11px] text-platinum"
                    >
                      <option value={prod.baseUnit}>{prod.baseUnit}</option>
                      {altUnits.map((u) => (
                        <option key={u.id} value={u.unitName}>
                          {u.unitName} ({u.baseUnits})
                        </option>
                      ))}
                    </select>
                  )}

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => changeQty(prod.id, -1)}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-charcoal-light bg-jet text-silver-light hover:bg-charcoal cursor-pointer"
                      aria-label={`Decrease quantity for ${prod.name}`}
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="w-7 text-center font-mono text-xs font-semibold text-platinum">
                      {line.displayQuantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => changeQty(prod.id, 1)}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-charcoal-light bg-jet text-silver-light hover:bg-charcoal cursor-pointer"
                      aria-label={`Increase quantity for ${prod.name}`}
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>

                  <span className="w-20 text-right font-mono text-xs font-semibold text-platinum">
                    {m(lineAmount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCart((prev) => prev.filter((x) => x.productId !== prod.id))}
                    className="rounded-lg p-1 text-silver-dim hover:bg-charcoal hover:text-platinum cursor-pointer"
                    aria-label={`Remove ${prod.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Discount & Totals */}
        <div className="mt-4 space-y-3 border-t border-charcoal pt-4">
          <div className="grid grid-cols-[1fr_84px_100px] items-center gap-2">
            <label htmlFor="rw-pos-discount" className="text-xs text-silver-muted">
              Discount (cap {discountLimitPct}%)
            </label>
            <input
              id="rw-pos-discount"
              type="number"
              min="0"
              step="0.5"
              value={discountValue}
              onChange={(e) => setDiscountValue(e.target.value)}
              className="h-8 rounded-lg border border-charcoal-light bg-jet px-2 text-right font-mono text-xs text-platinum"
            />
            <select
              aria-label="Discount mode"
              value={discountMode}
              onChange={(e) => setDiscountMode(e.target.value as 'percent' | 'fixed')}
              className="h-8 rounded-lg border border-charcoal-light bg-jet px-2 text-xs text-platinum"
            >
              <option value="percent">Percent %</option>
              <option value="fixed">Fixed {currency}</option>
            </select>
          </div>

          <div className="space-y-1 text-xs">
            <div className="flex justify-between text-silver-muted">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums">{m(subtotal)}</span>
            </div>
            <div className="flex justify-between text-silver-muted">
              <span>Discount</span>
              <span className="font-mono tabular-nums">- {m(computedDiscount)}</span>
            </div>
            <div className="flex justify-between text-silver-muted">
              <span>GST Estimate</span>
              <span className="font-mono tabular-nums">{m(gstEstimate)}</span>
            </div>
            <div className="flex justify-between border-t border-charcoal pt-2 text-base font-bold text-platinum">
              <span>Grand Total</span>
              <span className="font-mono tabular-nums">{m(grandTotal)}</span>
            </div>
          </div>

          <button
            type="button"
            disabled={cart.length === 0}
            onClick={handleCompleteBill}
            className="w-full min-h-[44px] rounded-xl bg-silver px-4 text-sm font-semibold text-jet transition-colors hover:bg-platinum disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
          >
            Complete Bill & Deduct Stock
          </button>
        </div>
      </div>

      {receiptSale && (
        <ReceiptModal
          sale={receiptSale}
          settings={state.settings}
          onClose={() => setReceiptSale(null)}
        />
      )}
    </div>
  );
}
