import { useMemo, useState, type ChangeEvent } from 'react';
import { FileSpreadsheet, Sparkles, Upload } from 'lucide-react';
import type { RozzorWiseApi } from '../store.ts';
import type { RwParsedInvoiceLine } from '../types.ts';
import {
  extractStructuredLinesFromFile,
  parseInvoiceText,
  stockStatus,
} from '../utils.ts';
import { RozzorAssistant } from '../../components/RozzorAssistant.tsx';

export function InsightsView({ rw }: { rw: RozzorWiseApi }) {
  const workspaceSummary = useMemo(() => {
    const lowStock = rw.state.products
      .filter((p) => stockStatus(p.quantity, p.minStock) !== 'healthy')
      .slice(0, 12)
      .map((p) => `${p.name} (${p.sku}): ${p.quantity}/${p.minStock}`)
      .join('; ');
    const recentSalesTotal = rw.state.sales
      .slice(0, 20)
      .reduce((sum, s) => sum + s.total, 0);
    const totalInventoryValue = rw.state.products.reduce(
      (sum, p) => sum + p.quantity * p.purchasePrice,
      0
    );
    const topProducts = rw.state.products
      .slice(0, 12)
      .map((p) => `${p.name} [qty:${p.quantity}, cost:${p.purchasePrice}, sell:${p.sellingPrice}]`)
      .join('; ');

    return [
      `Shop: ${rw.state.settings.shopName} | Active Products: ${rw.state.products.length} | Suppliers: ${rw.state.suppliers.length}`,
      `Total Cost Inventory Value: ₹${Math.round(totalInventoryValue)} | Recent Sales Count: ${rw.state.sales.length} (sum sample: ₹${Math.round(recentSalesTotal)}) | Purchases: ${rw.state.purchases.length} | Expenses: ${rw.state.expenses.length}`,
      `Low/Out Stock SKUs: ${lowStock || 'None'}`,
      `Sample SKUs: ${topProducts}`,
    ].join('\n');
  }, [rw.state]);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="flex items-center gap-2 font-display text-2xl font-semibold text-platinum">
          <Sparkles className="h-5 w-5 text-silver" /> ROZZORWise Insights &amp; OCR
        </h2>
        <p className="text-xs text-silver-muted">
          Powered by the unified ROZZOR Gemini assistant — ask business questions or tap + to analyze invoices, PDFs, DOCX files, spreadsheets, and fabric photos.
        </p>
      </div>

      <RozzorAssistant
        scope="rozzorwise"
        inline
        workspaceSummary={workspaceSummary}
      />
    </div>
  );
}

export function DocumentIntakeView({
  rw,
  onToast,
}: {
  rw: RozzorWiseApi;
  onToast: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}) {
  const { state } = rw;
  const [supplierId, setSupplierId] = useState(state.suppliers[0]?.id ?? '');
  const [rawText, setRawText] = useState('');
  const [lines, setLines] = useState<RwParsedInvoiceLine[]>([]);
  const [busy, setBusy] = useState(false);

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const extracted = await extractStructuredLinesFromFile(file);
      setRawText(extracted);
      const parsed = parseInvoiceText(extracted, state.products, state.categories[0]?.id ?? '');
      setLines(parsed);
      onToast(
        parsed.length > 0
          ? `Extracted ${parsed.length} row(s) for review. No stock changed yet.`
          : 'No structured rows detected — review or edit extracted text manually.',
        parsed.length > 0 ? 'success' : 'info'
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to parse file.', 'error');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleParseText = () => {
    const parsed = parseInvoiceText(rawText, state.products, state.categories[0]?.id ?? '');
    setLines(parsed);
    onToast(`Parsed ${parsed.length} invoice line(s) for review.`, parsed.length > 0 ? 'success' : 'info');
  };

  const handleApproveImport = () => {
    const res = rw.commitReviewedImport({
      supplierId,
      lines: lines.map((l) => ({
        productId: l.productId,
        description: l.description,
        sku: l.sku,
        barcode: l.barcode,
        categoryId: l.categoryId,
        quantity: Number(l.quantity) || 0,
        unitPrice: Number(l.unitPrice) || 0,
        sellingPrice: Number(l.sellingPrice) || 0,
      })),
    });
    if (res.error) {
      onToast(res.error, 'error');
      return;
    }
    onToast(
      `Posted purchase ${res.ref} (${lines.length} line(s), ${res.createdCount ?? 0} new SKU).`,
      'success'
    );
    setLines([]);
    setRawText('');
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="flex items-center gap-2 font-display text-2xl font-semibold text-platinum">
          <FileSpreadsheet className="h-5 w-5 text-silver" /> Invoice & Spreadsheet Intake
        </h2>
        <p className="text-xs text-silver-muted">
          Upload CSV / XLSX / XLS / TXT or paste invoice text. Every line requires human review before updating stock.
        </p>
      </div>

      <div className="grid gap-4 rounded-2xl border border-charcoal bg-charcoal-dark p-5 sm:grid-cols-2">
        <label className="flex min-h-[110px] flex-col items-center justify-center rounded-xl border border-dashed border-charcoal-edge bg-jet p-4 text-center hover:border-silver cursor-pointer">
          <Upload className="h-5 w-5 text-silver" />
          <span className="mt-2 text-xs font-semibold text-platinum">
            {busy ? 'Reading file...' : 'Upload .xlsx, .xls, .csv, or .txt'}
          </span>
          <span className="mt-1 text-[11px] text-silver-dim">Header-mapped columns ignore tax/discount/line-total</span>
          <input type="file" accept=".xlsx,.xls,.csv,.txt" onChange={(e) => void handleFile(e)} className="hidden" />
        </label>

        <div className="space-y-2.5">
          <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className="h-10 w-full rounded-xl border border-charcoal-light bg-jet px-3 text-xs text-platinum">
            {state.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <textarea
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            rows={4}
            placeholder={'Or paste invoice rows, e.g.\nEgyptian Cotton Shirting 20 280 5600\nBrushed Charcoal Twill 15 460'}
            className="w-full rounded-xl border border-charcoal-light bg-jet p-3 font-mono text-[11px] text-platinum placeholder:text-silver-dim"
          />
          <button
            type="button"
            onClick={handleParseText}
            className="min-h-[38px] rounded-xl border border-charcoal-edge bg-jet px-4 text-xs font-medium text-platinum hover:border-silver cursor-pointer"
          >
            Parse Text to Review Table
          </button>
        </div>
      </div>

      {lines.length > 0 && (
        <div className="rounded-2xl border border-charcoal bg-charcoal-dark p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-platinum">Human Review Gate ({lines.length} line(s))</h3>
            <button
              type="button"
              onClick={handleApproveImport}
              className="min-h-[38px] rounded-xl bg-silver px-4 text-xs font-semibold text-jet hover:bg-platinum cursor-pointer"
            >
              Approve & Post Purchase
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-charcoal text-left text-silver-dim">
                  <th className="py-2 pr-2">Item / Description</th>
                  <th className="py-2 pr-2">Match SKU</th>
                  <th className="py-2 pr-2">Qty</th>
                  <th className="py-2 pr-2">Unit Cost</th>
                  <th className="py-2 pr-2">Sell Price (new SKU)</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-charcoal/70">
                {lines.map((line) => (
                  <tr key={line.id}>
                    <td className="py-2 pr-2 font-medium text-platinum">{line.description}</td>
                    <td className="py-2 pr-2">
                      <select
                        value={line.productId}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((x) =>
                              x.id === line.id
                                ? { ...x, productId: e.target.value, confidence: e.target.value ? 'matched' : 'review' }
                                : x
                            )
                          )
                        }
                        className="h-8 max-w-[180px] rounded-lg border border-charcoal-light bg-jet px-2 text-xs text-platinum"
                      >
                        <option value="">+ Create new SKU</option>
                        {state.products.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>)}
                      </select>
                    </td>
                    <td className="py-2 pr-2">
                      <input
                        type="number"
                        min="1"
                        value={line.quantity}
                        onChange={(e) => setLines((prev) => prev.map((x) => (x.id === line.id ? { ...x, quantity: e.target.value } : x)))}
                        className="h-8 w-16 rounded-lg border border-charcoal-light bg-jet px-2 font-mono text-xs text-platinum"
                      />
                    </td>
                    <td className="py-2 pr-2">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={line.unitPrice}
                        onChange={(e) => setLines((prev) => prev.map((x) => (x.id === line.id ? { ...x, unitPrice: e.target.value } : x)))}
                        className="h-8 w-20 rounded-lg border border-charcoal-light bg-jet px-2 font-mono text-xs text-platinum"
                      />
                    </td>
                    <td className="py-2 pr-2">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={line.sellingPrice}
                        placeholder={line.productId ? 'Existing' : 'Required *'}
                        onChange={(e) => setLines((prev) => prev.map((x) => (x.id === line.id ? { ...x, sellingPrice: e.target.value } : x)))}
                        className="h-8 w-24 rounded-lg border border-charcoal-light bg-jet px-2 font-mono text-xs text-platinum"
                      />
                    </td>
                    <td className="py-2">
                      <span className="rounded-lg bg-charcoal px-2 py-0.5 text-[10px] font-semibold uppercase text-platinum">
                        {line.confidence}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
