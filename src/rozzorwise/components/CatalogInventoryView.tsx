import { useMemo, useState, type FormEvent } from 'react';
import { Pencil, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
import type { RozzorWiseApi } from '../store.ts';
import type { RwProduct } from '../types.ts';
import { formatMoney, STOCK_STATUS_LABEL, stockStatus } from '../utils.ts';

interface ToastFn {
  (msg: string, tone?: 'info' | 'success' | 'error'): void;
}

export function ProductsView({
  rw,
  storefrontProducts,
  onToast,
}: {
  rw: RozzorWiseApi;
  storefrontProducts: {
    name: string;
    sku: string;
    description: string;
    categorySlug: string;
    basePriceInr: number;
    stockQuantity: number;
    lowStockThreshold: number;
    unitLabel: string;
  }[];
  onToast: ToastFn;
}) {
  const { state, role } = rw;
  const canEdit = role === 'owner' || role === 'manager';
  const currency = state.settings.currency;
  const m = (v: number) => formatMoney(v, currency);

  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [barcode, setBarcode] = useState('');
  const [categoryId, setCategoryId] = useState(state.categories[0]?.id ?? '');
  const [supplierId, setSupplierId] = useState(state.suppliers[0]?.id ?? '');
  const [purchasePrice, setPurchasePrice] = useState('0');
  const [sellingPrice, setSellingPrice] = useState('0');
  const [quantity, setQuantity] = useState('0');
  const [minStock, setMinStock] = useState(String(state.settings.defaultMinStock));
  const [gstRate, setGstRate] = useState('5');
  const [baseUnit, setBaseUnit] = useState('meter');
  const [description, setDescription] = useState('');

  const catMap = useMemo(() => new Map(state.categories.map((c) => [c.id, c.name])), [state.categories]);
  const supMap = useMemo(() => new Map(state.suppliers.map((s) => [s.id, s.name])), [state.suppliers]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.products.filter(
      (p) =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q)
    );
  }, [state.products, query]);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setSku('');
    setBarcode('');
    setCategoryId(state.categories[0]?.id ?? '');
    setSupplierId(state.suppliers[0]?.id ?? '');
    setPurchasePrice('0');
    setSellingPrice('0');
    setQuantity('0');
    setMinStock(String(state.settings.defaultMinStock));
    setGstRate('5');
    setBaseUnit('meter');
    setDescription('');
  };

  const openEdit = (p: RwProduct) => {
    setEditingId(p.id);
    setName(p.name);
    setSku(p.sku);
    setBarcode(p.barcode);
    setCategoryId(p.categoryId);
    setSupplierId(p.supplierId);
    setPurchasePrice(String(p.purchasePrice));
    setSellingPrice(String(p.sellingPrice));
    setQuantity(String(p.quantity));
    setMinStock(String(p.minStock));
    setGstRate(String(p.gstRate));
    setBaseUnit(p.baseUnit);
    setDescription(p.description);
    setFormOpen(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !sku.trim()) {
      onToast('Product name and SKU are required.', 'error');
      return;
    }
    rw.saveProduct({
      id: editingId ?? undefined,
      name: name.trim(),
      sku: sku.trim().toUpperCase(),
      barcode: barcode.trim() || sku.trim().toUpperCase(),
      description: description.trim(),
      categoryId,
      supplierId,
      purchasePrice: Math.max(0, Number(purchasePrice) || 0),
      sellingPrice: Math.max(0, Number(sellingPrice) || 0),
      quantity: Math.max(0, Math.round(Number(quantity) || 0)),
      minStock: Math.max(0, Math.round(Number(minStock) || 0)),
      gstRate: Math.min(100, Math.max(0, Number(gstRate) || 0)),
      baseUnit: baseUnit.trim() || 'piece',
    });
    onToast(editingId ? 'Product updated.' : 'Product added to catalogue.', 'success');
    resetForm();
    setFormOpen(false);
  };

  const handleSyncStorefront = () => {
    if (storefrontProducts.length === 0) {
      onToast('No storefront products available to sync yet.', 'info');
      return;
    }
    const added = rw.syncStorefrontProducts(storefrontProducts);
    onToast(
      added > 0 ? `Synced ${added} new SKU(s) from ROZZOR storefront.` : 'All storefront SKUs are already present.',
      added > 0 ? 'success' : 'info'
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-semibold text-platinum">Products & Barcodes</h2>
          <p className="text-xs text-silver-muted">{state.products.length} SKUs registered in ROZZORWise</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleSyncStorefront}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-charcoal-edge bg-charcoal-dark px-3.5 text-xs font-medium text-platinum hover:border-silver cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Sync Storefront</span>
          </button>
          <button
            type="button"
            onClick={() => {
              resetForm();
              setFormOpen((v) => !v);
            }}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-silver px-4 text-xs font-semibold text-jet hover:bg-platinum cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{formOpen ? 'Close Form' : 'Add Product'}</span>
          </button>
        </div>
      </div>

      {formOpen && (
        <form onSubmit={handleSubmit} className="grid gap-3 rounded-2xl border border-charcoal-light bg-charcoal-dark p-5 sm:grid-cols-2 lg:grid-cols-4">
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Product name *" className="h-10 rounded-xl border border-charcoal-light bg-jet px-3 text-xs text-platinum lg:col-span-2" />
          <input required value={sku} onChange={(e) => setSku(e.target.value)} placeholder="SKU (e.g. RZR-CTN-009) *" className="h-10 rounded-xl border border-charcoal-light bg-jet px-3 font-mono text-xs text-platinum" />
          <input value={barcode} onChange={(e) => setBarcode(e.target.value)} placeholder="Barcode (EAN / Code 39)" className="h-10 rounded-xl border border-charcoal-light bg-jet px-3 font-mono text-xs text-platinum" />
          <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="h-10 rounded-xl border border-charcoal-light bg-jet px-3 text-xs text-platinum">
            <option value="">Select category</option>
            {state.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className="h-10 rounded-xl border border-charcoal-light bg-jet px-3 text-xs text-platinum">
            <option value="">Select supplier</option>
            {state.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <input type="number" step="0.01" min="0" value={purchasePrice} onChange={(e) => setPurchasePrice(e.target.value)} placeholder="Purchase cost" className="h-10 rounded-xl border border-charcoal-light bg-jet px-3 font-mono text-xs text-platinum" />
          <input type="number" step="0.01" min="0" value={sellingPrice} onChange={(e) => setSellingPrice(e.target.value)} placeholder="Selling price" className="h-10 rounded-xl border border-charcoal-light bg-jet px-3 font-mono text-xs text-platinum" />
          <input type="number" step="1" min="0" value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder="Opening stock" className="h-10 rounded-xl border border-charcoal-light bg-jet px-3 font-mono text-xs text-platinum" />
          <input type="number" step="1" min="0" value={minStock} onChange={(e) => setMinStock(e.target.value)} placeholder="Min threshold" className="h-10 rounded-xl border border-charcoal-light bg-jet px-3 font-mono text-xs text-platinum" />
          <input type="number" step="0.5" min="0" max="100" value={gstRate} onChange={(e) => setGstRate(e.target.value)} placeholder="GST %" className="h-10 rounded-xl border border-charcoal-light bg-jet px-3 font-mono text-xs text-platinum" />
          <input value={baseUnit} onChange={(e) => setBaseUnit(e.target.value)} placeholder="Base unit (meter/piece/set)" className="h-10 rounded-xl border border-charcoal-light bg-jet px-3 text-xs text-platinum" />
          <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Fabric / material notes" className="h-10 rounded-xl border border-charcoal-light bg-jet px-3 text-xs text-platinum sm:col-span-2 lg:col-span-3" />
          <button type="submit" className="h-10 rounded-xl bg-silver px-4 text-xs font-semibold text-jet hover:bg-platinum cursor-pointer">
            {editingId ? 'Save Changes' : 'Create Product'}
          </button>
        </form>
      )}

      <div className="rounded-2xl border border-charcoal bg-charcoal-dark p-4">
        <div className="relative mb-4 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-silver-dim" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by name, SKU or barcode..."
            className="h-9 w-full rounded-xl border border-charcoal-light bg-jet pl-8 pr-3 text-xs text-platinum"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-charcoal text-left text-silver-dim">
                <th className="py-2 pr-3">Product</th>
                <th className="py-2 pr-3">SKU / Barcode</th>
                <th className="py-2 pr-3">Category / Mill</th>
                <th className="py-2 pr-3 text-right">Cost</th>
                <th className="py-2 pr-3 text-right">Sell</th>
                <th className="py-2 pr-3 text-right">Stock</th>
                <th className="py-2 pr-3">Status</th>
                {canEdit && <th className="py-2 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-charcoal/70">
              {filtered.map((p) => {
                const st = stockStatus(p.quantity, p.minStock);
                return (
                  <tr key={p.id}>
                    <td className="py-2.5 pr-3">
                      <p className="font-medium text-platinum">{p.name}</p>
                      <p className="text-[11px] text-silver-dim">GST {p.gstRate}% · {p.baseUnit}</p>
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-[11px] text-silver-light">
                      <div>{p.sku}</div>
                      <div className="text-silver-dim">{p.barcode || '—'}</div>
                    </td>
                    <td className="py-2.5 pr-3 text-silver-muted">
                      <div>{catMap.get(p.categoryId) ?? '—'}</div>
                      <div className="text-[11px] text-silver-dim">{supMap.get(p.supplierId) ?? '—'}</div>
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-silver-muted">{m(p.purchasePrice)}</td>
                    <td className="py-2.5 pr-3 text-right font-mono tabular-nums font-semibold text-platinum">{m(p.sellingPrice)}</td>
                    <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-platinum">
                      {p.quantity} <span className="text-silver-dim">/ {p.minStock}</span>
                    </td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`rounded-lg px-2 py-0.5 text-[10px] font-semibold ${
                          st === 'out'
                            ? 'border border-silver/60 bg-jet text-platinum'
                            : st === 'low'
                            ? 'bg-charcoal text-platinum'
                            : 'bg-silver/15 text-silver'
                        }`}
                      >
                        {STOCK_STATUS_LABEL[st]}
                      </span>
                    </td>
                    {canEdit && (
                      <td className="py-2.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          className="mr-1 rounded-lg p-1.5 text-silver-muted hover:bg-charcoal hover:text-platinum cursor-pointer"
                          aria-label={`Edit ${p.name}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            rw.deleteProduct(p.id);
                            onToast(`Removed ${p.name}.`, 'info');
                          }}
                          className="rounded-lg p-1.5 text-silver-dim hover:bg-charcoal hover:text-platinum cursor-pointer"
                          aria-label={`Delete ${p.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function CategoriesView({ rw, onToast }: { rw: RozzorWiseApi; onToast: ToastFn }) {
  const { state } = rw;
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    rw.saveCategory({ name, description });
    setName('');
    setDescription('');
    onToast('Category added.', 'success');
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <form onSubmit={submit} className="space-y-3 rounded-2xl border border-charcoal bg-charcoal-dark p-5 lg:col-span-4 h-fit">
        <h2 className="text-sm font-semibold text-platinum">Add Category</h2>
        <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Category name" className="h-10 w-full rounded-xl border border-charcoal-light bg-jet px-3 text-xs text-platinum" />
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description" rows={3} className="w-full rounded-xl border border-charcoal-light bg-jet p-3 text-xs text-platinum" />
        <button type="submit" className="w-full min-h-[40px] rounded-xl bg-silver text-xs font-semibold text-jet hover:bg-platinum cursor-pointer">
          Save Category
        </button>
      </form>

      <div className="space-y-3 lg:col-span-8">
        {state.categories.map((cat) => {
          const count = state.products.filter((p) => p.categoryId === cat.id).length;
          return (
            <div key={cat.id} className="flex items-center justify-between gap-4 rounded-2xl border border-charcoal bg-charcoal-dark p-4">
              <div>
                <p className="text-sm font-semibold text-platinum">{cat.name}</p>
                <p className="text-xs text-silver-muted">{cat.description || 'No description'} · {count} SKU(s)</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  rw.deleteCategory(cat.id);
                  onToast('Category removed.', 'info');
                }}
                className="rounded-lg p-2 text-silver-dim hover:bg-charcoal hover:text-platinum cursor-pointer"
                aria-label={`Delete ${cat.name}`}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function SuppliersView({ rw, onToast }: { rw: RozzorWiseApi; onToast: ToastFn }) {
  const { state } = rw;
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    rw.saveSupplier({ name, code, contactPerson, phone, email, address });
    setName(''); setCode(''); setContactPerson(''); setPhone(''); setEmail(''); setAddress('');
    onToast('Supplier mill saved.', 'success');
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <form onSubmit={submit} className="space-y-2.5 rounded-2xl border border-charcoal bg-charcoal-dark p-5 lg:col-span-4 h-fit">
        <h2 className="text-sm font-semibold text-platinum">Add Supplier / Mill</h2>
        <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Supplier name *" className="h-10 w-full rounded-xl border border-charcoal-light bg-jet px-3 text-xs text-platinum" />
        <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Code (optional)" className="h-10 w-full rounded-xl border border-charcoal-light bg-jet px-3 font-mono text-xs text-platinum" />
        <input value={contactPerson} onChange={(e) => setContactPerson(e.target.value)} placeholder="Contact person" className="h-10 w-full rounded-xl border border-charcoal-light bg-jet px-3 text-xs text-platinum" />
        <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone" className="h-10 w-full rounded-xl border border-charcoal-light bg-jet px-3 text-xs text-platinum" />
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" className="h-10 w-full rounded-xl border border-charcoal-light bg-jet px-3 text-xs text-platinum" />
        <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="City / Mill Address" className="h-10 w-full rounded-xl border border-charcoal-light bg-jet px-3 text-xs text-platinum" />
        <button type="submit" className="w-full min-h-[40px] rounded-xl bg-silver text-xs font-semibold text-jet hover:bg-platinum cursor-pointer">
          Save Supplier
        </button>
      </form>

      <div className="grid gap-3 sm:grid-cols-2 lg:col-span-8 h-fit">
        {state.suppliers.map((s) => (
          <div key={s.id} className="rounded-2xl border border-charcoal bg-charcoal-dark p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-mono text-[10px] text-silver-dim">{s.code}</p>
                <p className="text-sm font-semibold text-platinum">{s.name}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  rw.deleteSupplier(s.id);
                  onToast('Supplier deleted.', 'info');
                }}
                className="rounded-lg p-1.5 text-silver-dim hover:bg-charcoal hover:text-platinum cursor-pointer"
                aria-label={`Delete ${s.name}`}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="mt-2 text-xs text-silver-muted">{s.contactPerson || '—'} · {s.phone || '—'}</p>
            <p className="text-xs text-silver-dim">{s.email || '—'}</p>
            <p className="mt-1 text-xs text-silver-dim">{s.address || '—'}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function StockControlView({ rw, onToast }: { rw: RozzorWiseApi; onToast: ToastFn }) {
  const { state } = rw;
  const [selectedId, setSelectedId] = useState(state.products[0]?.id ?? '');
  const [newQty, setNewQty] = useState('');
  const [reason, setReason] = useState('');

  const handleAdjust = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedId || newQty === '') return;
    rw.adjustStock(selectedId, Number(newQty), reason || 'Manual recount');
    onToast('Stock level adjusted and logged.', 'success');
    setNewQty('');
    setReason('');
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleAdjust} className="grid gap-3 rounded-2xl border border-charcoal bg-charcoal-dark p-5 sm:grid-cols-4">
        <select value={selectedId} onChange={(e) => setSelectedId(e.target.value)} className="h-10 rounded-xl border border-charcoal-light bg-jet px-3 text-xs text-platinum sm:col-span-2">
          {state.products.map((p) => (
            <option key={p.id} value={p.id}>{p.name} ({p.quantity} {p.baseUnit})</option>
          ))}
        </select>
        <input required type="number" min="0" value={newQty} onChange={(e) => setNewQty(e.target.value)} placeholder="New quantity" className="h-10 rounded-xl border border-charcoal-light bg-jet px-3 font-mono text-xs text-platinum" />
        <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Adjustment reason" className="h-10 rounded-xl border border-charcoal-light bg-jet px-3 text-xs text-platinum sm:col-span-3" />
        <button type="submit" className="h-10 rounded-xl bg-silver px-4 text-xs font-semibold text-jet hover:bg-platinum cursor-pointer">
          Apply Adjustment
        </button>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-charcoal bg-charcoal-dark p-5">
        <h3 className="text-sm font-semibold text-platinum">Stock Movement Ledger</h3>
        <table className="mt-3 w-full text-xs">
          <thead>
            <tr className="border-b border-charcoal text-left text-silver-dim">
              <th className="py-2 pr-3">Time</th>
              <th className="py-2 pr-3">Product</th>
              <th className="py-2 pr-3">Type</th>
              <th className="py-2 pr-3 text-right">Change</th>
              <th className="py-2 pr-3 text-right">After</th>
              <th className="py-2">Reference / Reason</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-charcoal/70">
            {state.movements.slice(0, 80).map((mv) => (
              <tr key={mv.id}>
                <td className="py-2 pr-3 font-mono text-[10px] text-silver-dim whitespace-nowrap">
                  {new Date(mv.createdAt).toLocaleString('en-IN')}
                </td>
                <td className="py-2 pr-3 font-medium text-platinum">{mv.productName}</td>
                <td className="py-2 pr-3 uppercase text-[10px] text-silver-muted">{mv.type.replace('_', ' ')}</td>
                <td className="py-2 pr-3 text-right font-mono font-semibold text-platinum">
                  {mv.quantityChange > 0 ? `+${mv.quantityChange}` : mv.quantityChange}
                </td>
                <td className="py-2 pr-3 text-right font-mono text-silver-light">{mv.quantityAfter}</td>
                <td className="py-2 text-silver-muted">{mv.reference} · {mv.reason}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AlertsView({
  rw,
  onGoPurchases,
}: {
  rw: RozzorWiseApi;
  onGoPurchases: () => void;
}) {
  const flagged = rw.state.products
    .filter((p) => stockStatus(p.quantity, p.minStock) !== 'healthy')
    .sort((a, b) => a.quantity - b.quantity);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-semibold text-platinum">Low Stock Alerts</h2>
          <p className="text-xs text-silver-muted">{flagged.length} item(s) at or below minimum threshold</p>
        </div>
        <button
          type="button"
          onClick={onGoPurchases}
          className="min-h-[38px] rounded-xl bg-silver px-4 text-xs font-semibold text-jet hover:bg-platinum cursor-pointer"
        >
          Create Purchase Order
        </button>
      </div>

      {flagged.length === 0 ? (
        <div className="rounded-2xl border border-charcoal bg-charcoal-dark p-10 text-center text-sm text-silver-muted">
          All SKUs are above minimum threshold.
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {flagged.map((p) => {
            const st = stockStatus(p.quantity, p.minStock);
            const sup = rw.state.suppliers.find((s) => s.id === p.supplierId)?.name ?? 'Unassigned mill';
            return (
              <div key={p.id} className="rounded-2xl border border-charcoal-light bg-charcoal-dark p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-platinum">{p.name}</p>
                    <p className="font-mono text-[11px] text-silver-dim">{p.sku} · {sup}</p>
                  </div>
                  <span className="rounded-lg border border-silver/40 bg-jet px-2.5 py-0.5 text-[10px] font-semibold uppercase text-platinum">
                    {st === 'out' ? 'Out of stock' : 'Low stock'}
                  </span>
                </div>
                <p className="mt-3 text-xs text-silver-muted">
                  On hand: <strong className="text-platinum">{p.quantity} {p.baseUnit}</strong> · Min threshold:{' '}
                  <strong className="text-platinum">{p.minStock} {p.baseUnit}</strong>
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
