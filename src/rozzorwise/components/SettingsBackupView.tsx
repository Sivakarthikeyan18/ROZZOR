import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Download, RefreshCw, ShieldCheck, Upload } from 'lucide-react';
import type { BackupEnvelope, RozzorWiseApi } from '../store.ts';
import { RW_ROLE_LABELS, type RwCurrency, type RwRole } from '../types.ts';
import { downloadCSV, downloadJsonFile, sha256Hex } from '../utils.ts';

export function SettingsBackupView({
  rw,
  onToast,
}: {
  rw: RozzorWiseApi;
  onToast: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}) {
  const { state, role, setRole } = rw;
  const [shopName, setShopName] = useState(state.settings.shopName);
  const [address, setAddress] = useState(state.settings.address);
  const [contactPhone, setContactPhone] = useState(state.settings.contactPhone);
  const [contactEmail, setContactEmail] = useState(state.settings.contactEmail);
  const [gstin, setGstin] = useState(state.settings.gstin);
  const [defaultMinStock, setDefaultMinStock] = useState(String(state.settings.defaultMinStock));

  const [targetCurrency, setTargetCurrency] = useState<RwCurrency>(state.settings.currency);
  const [rate, setRate] = useState('1');
  const [fetchingRate, setFetchingRate] = useState(false);

  const [pendingRestore, setPendingRestore] = useState<BackupEnvelope | null>(null);

  const saveShop = (e: FormEvent) => {
    e.preventDefault();
    rw.updateSettings({
      shopName: shopName.trim(),
      address: address.trim(),
      contactPhone: contactPhone.trim(),
      contactEmail: contactEmail.trim(),
      gstin: gstin.trim(),
      defaultMinStock: Math.max(0, Math.round(Number(defaultMinStock) || 0)),
    });
    onToast('Shop settings saved.', 'success');
  };

  const fetchLiveRate = async () => {
    if (targetCurrency === state.settings.currency) {
      setRate('1');
      return;
    }
    setFetchingRate(true);
    try {
      const res = await fetch(`https://open.er-api.com/v6/latest/${state.settings.currency}`);
      const json = (await res.json()) as { rates?: Record<string, number> };
      const fetched = json.rates?.[targetCurrency];
      if (!fetched) throw new Error('Rate unavailable');
      setRate(String(fetched));
      onToast(`Fetched reference rate: 1 ${state.settings.currency} = ${fetched.toFixed(4)} ${targetCurrency}`, 'info');
    } catch {
      onToast('Could not fetch live rate. Enter a custom rate manually.', 'error');
    } finally {
      setFetchingRate(false);
    }
  };

  const handleConvert = () => {
    const num = Number(rate);
    if (!Number.isFinite(num) || num <= 0) {
      onToast('Enter a valid positive conversion rate.', 'error');
      return;
    }
    if (targetCurrency === state.settings.currency) return;
    rw.convertCurrency(targetCurrency, num);
    onToast(`Converted ledger from ${state.settings.currency} to ${targetCurrency}.`, 'success');
    setRate('1');
  };

  const handleExportBackup = async () => {
    const env = await rw.createBackupEnvelope();
    downloadJsonFile(`rozzorwise-backup-${new Date().toISOString().slice(0, 10)}.json`, env);
    onToast('Downloaded SHA-256 verified JSON backup.', 'success');
  };

  const handleBackupFilePick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const env = JSON.parse(text) as BackupEnvelope;
      const computed = await sha256Hex(JSON.stringify(env.payload));
      if (computed !== env.checksumSha256) {
        onToast('Checksum verification failed! File may be tampered or corrupted.', 'error');
        return;
      }
      setPendingRestore(env);
      onToast('Backup verified! Review summary and click Restore.', 'success');
    } catch {
      onToast('Invalid backup JSON file.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const confirmRestore = async () => {
    if (!pendingRestore) return;
    const res = await rw.restoreFromEnvelope(pendingRestore);
    if (res.ok) {
      onToast('Restored verified ROZZORWise backup.', 'success');
      setPendingRestore(null);
    } else {
      onToast(res.error ?? 'Restore failed.', 'error');
    }
  };

  const exportCsvSuite = () => {
    downloadCSV('rozzorwise-products.csv', [
      ['ID', 'SKU', 'Barcode', 'Name', 'Qty', 'Min', 'Cost', 'Sell', 'GST'],
      ...state.products.map((p) => [p.id, p.sku, p.barcode, p.name, p.quantity, p.minStock, p.purchasePrice, p.sellingPrice, p.gstRate]),
    ]);
    downloadCSV('rozzorwise-sales.csv', [
      ['Reference', 'Date', 'Customer', 'Phone', 'Subtotal', 'Discount', 'GST', 'Total'],
      ...state.sales.map((s) => [s.reference, s.saleDate, s.customerName, s.customerPhone, s.subtotal, s.discountAmount, s.gstTotal, s.total]),
    ]);
    downloadCSV('rozzorwise-movements.csv', [
      ['Time', 'SKU', 'Product', 'Type', 'Delta', 'After', 'Reference', 'Reason'],
      ...state.movements.map((m) => [m.createdAt, m.sku, m.productName, m.type, m.quantityChange, m.quantityAfter, m.reference, m.reason]),
    ]);
    onToast('Exported products, sales & movement CSV files.', 'success');
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-6 xl:grid-cols-2">
        <form onSubmit={saveShop} className="space-y-3 rounded-2xl border border-charcoal bg-charcoal-dark p-5">
          <h3 className="text-sm font-semibold text-platinum">Shop & Invoice Details</h3>
          <input value={shopName} onChange={(e) => setShopName(e.target.value)} placeholder="Shop name" className="h-10 w-full rounded-xl border border-charcoal-light bg-jet px-3 text-xs text-platinum" />
          <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Address" className="h-10 w-full rounded-xl border border-charcoal-light bg-jet px-3 text-xs text-platinum" />
          <div className="grid gap-2 sm:grid-cols-2">
            <input value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} placeholder="Phone" className="h-10 rounded-xl border border-charcoal-light bg-jet px-3 text-xs text-platinum" />
            <input value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} placeholder="Email" className="h-10 rounded-xl border border-charcoal-light bg-jet px-3 text-xs text-platinum" />
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <input value={gstin} onChange={(e) => setGstin(e.target.value)} placeholder="GSTIN" className="h-10 rounded-xl border border-charcoal-light bg-jet px-3 font-mono text-xs text-platinum" />
            <input type="number" min="0" value={defaultMinStock} onChange={(e) => setDefaultMinStock(e.target.value)} placeholder="Default min stock" className="h-10 rounded-xl border border-charcoal-light bg-jet px-3 font-mono text-xs text-platinum" />
          </div>
          <button type="submit" className="min-h-[40px] rounded-xl bg-silver px-5 text-xs font-semibold text-jet hover:bg-platinum cursor-pointer">
            Save Shop Settings
          </button>
        </form>

        <div className="space-y-6">
          <div className="rounded-2xl border border-charcoal bg-charcoal-dark p-5 space-y-3">
            <h3 className="text-sm font-semibold text-platinum">Workspace Role Simulation</h3>
            <p className="text-xs text-silver-muted">
              Switch views to test role-gated tabs and POS discount caps (Billing Staff capped at 5%).
            </p>
            <div className="flex flex-wrap gap-2">
              {(['owner', 'manager', 'billing', 'restocking'] as RwRole[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    setRole(r);
                    onToast(`Switched workspace view to ${RW_ROLE_LABELS[r]}.`, 'info');
                  }}
                  className={`min-h-[36px] rounded-xl px-3.5 text-xs font-medium cursor-pointer ${
                    role === r
                      ? 'bg-silver text-jet font-semibold'
                      : 'border border-charcoal-light bg-jet text-silver-light hover:border-silver'
                  }`}
                >
                  {RW_ROLE_LABELS[r]}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-charcoal bg-charcoal-dark p-5 space-y-3">
            <h3 className="text-sm font-semibold text-platinum">Base Currency Conversion</h3>
            <p className="text-xs text-silver-dim">Current currency: <strong className="text-platinum">{state.settings.currency}</strong></p>
            <div className="grid gap-2 sm:grid-cols-3">
              <select value={targetCurrency} onChange={(e) => setTargetCurrency(e.target.value as RwCurrency)} className="h-9 rounded-xl border border-charcoal-light bg-jet px-3 text-xs text-platinum">
                <option value="INR">INR</option>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
              </select>
              <input type="number" step="0.0001" min="0.0001" value={rate} onChange={(e) => setRate(e.target.value)} className="h-9 rounded-xl border border-charcoal-light bg-jet px-3 font-mono text-xs text-platinum" />
              <button type="button" onClick={() => void fetchLiveRate()} disabled={fetchingRate} className="inline-flex h-9 items-center justify-center gap-1 rounded-xl border border-charcoal-edge bg-jet px-3 text-xs text-platinum hover:border-silver cursor-pointer">
                <RefreshCw className="h-3 w-3" /> {fetchingRate ? '...' : 'Fetch Rate'}
              </button>
            </div>
            <button type="button" onClick={handleConvert} disabled={targetCurrency === state.settings.currency} className="min-h-[38px] rounded-xl bg-silver px-4 text-xs font-semibold text-jet hover:bg-platinum disabled:opacity-40 cursor-pointer">
              Convert All Ledger Amounts
            </button>
          </div>
        </div>
      </div>

      {/* Verified Backup & Restore */}
      <div className="rounded-2xl border border-charcoal bg-charcoal-dark p-5">
        <div className="flex flex-wrap items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-silver" />
          <h3 className="text-sm font-semibold text-platinum">SHA-256 Verified Backup, Restore & Exports</h3>
        </div>
        <p className="mt-1 text-xs text-silver-muted">
          Backups include products, categories, suppliers, purchases, sales, movements, returns, expenses, and audit logs.
        </p>

        <div className="mt-4 flex flex-wrap gap-2.5">
          <button type="button" onClick={() => void handleExportBackup()} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-silver px-4 text-xs font-semibold text-jet hover:bg-platinum cursor-pointer">
            <Download className="h-3.5 w-3.5" />
            <span>Download JSON Backup</span>
          </button>
          <button type="button" onClick={exportCsvSuite} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-charcoal-edge bg-jet px-4 text-xs font-medium text-platinum hover:border-silver cursor-pointer">
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV Suite</span>
          </button>
          <label className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-charcoal-edge bg-jet px-4 text-xs font-medium text-platinum hover:border-silver cursor-pointer">
            <Upload className="h-3.5 w-3.5" />
            <span>Verify & Restore Backup</span>
            <input type="file" accept=".json" onChange={(e) => void handleBackupFilePick(e)} className="hidden" />
          </label>
          <button
            type="button"
            onClick={() => {
              rw.resetToStarter();
              onToast('Reset ROZZORWise to starter textile dataset.', 'info');
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-charcoal-light px-4 text-xs font-medium text-silver-muted hover:border-silver hover:text-platinum cursor-pointer"
          >
            Reset to Starter Data
          </button>
        </div>

        {pendingRestore && (
          <div className="mt-4 rounded-xl border border-silver/40 bg-jet p-4 text-xs">
            <p className="font-semibold text-platinum">Checksum verified ✓ Ready to restore backup from {new Date(pendingRestore.exportedAt).toLocaleString('en-IN')}</p>
            <p className="mt-1 text-silver-muted">
              {pendingRestore.payload.products.length} products · {pendingRestore.payload.sales.length} sales · {pendingRestore.payload.purchases.length} purchases
            </p>
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={() => void confirmRestore()} className="rounded-lg bg-silver px-3.5 py-1.5 text-xs font-semibold text-jet cursor-pointer">
                Confirm Restore
              </button>
              <button type="button" onClick={() => setPendingRestore(null)} className="rounded-lg border border-charcoal-light px-3.5 py-1.5 text-xs text-silver-light cursor-pointer">
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
