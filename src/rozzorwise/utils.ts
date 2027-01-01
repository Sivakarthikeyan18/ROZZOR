import * as XLSX from 'xlsx';
import type {
  RwCurrency,
  RwParsedInvoiceLine,
  RwProduct,
  RwSale,
  RwState,
  StockStatus,
} from './types.ts';

const CURRENCY_LOCALE: Record<RwCurrency, string> = {
  INR: 'en-IN',
  USD: 'en-US',
  EUR: 'de-DE',
  GBP: 'en-GB',
};

export function makeId(prefix = 'rw'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function todayISO(): string {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export function daysAgoISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export function makeReference(prefix: 'PUR' | 'SAL' | 'RET' | 'CNT'): string {
  const date = todayISO().replace(/-/g, '');
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${prefix}-${date}-${rand}`;
}

export function formatMoney(value: number, currency: RwCurrency = 'INR'): string {
  return new Intl.NumberFormat(CURRENCY_LOCALE[currency] ?? 'en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-IN').format(Number(value) || 0);
}

export function stockStatus(quantity: number, minStock: number): StockStatus {
  if (quantity <= 0) return 'out';
  if (quantity <= minStock) return 'low';
  return 'healthy';
}

export const STOCK_STATUS_LABEL: Record<StockStatus, string> = {
  healthy: 'Healthy',
  low: 'Low stock',
  out: 'Out of stock',
};

export function inventoryValue(products: RwProduct[]): number {
  return products.reduce((sum, p) => sum + p.quantity * Number(p.purchasePrice), 0);
}

export function retailValue(products: RwProduct[]): number {
  return products.reduce((sum, p) => sum + p.quantity * Number(p.sellingPrice), 0);
}

export function grossProfit(sales: RwSale[]): { revenue: number; cost: number; profit: number } {
  const revenue = sales.reduce((s, x) => s + Number(x.total), 0);
  const cost = sales.reduce((s, x) => s + Number(x.costTotal), 0);
  return { revenue, cost, profit: revenue - cost };
}

export function topSelling(sales: RwSale[], limit = 6) {
  const map = new Map<string, { name: string; sku: string; units: number; revenue: number }>();
  for (const s of sales) {
    for (const item of s.items) {
      const cur = map.get(item.sku) ?? {
        name: item.productName,
        sku: item.sku,
        units: 0,
        revenue: 0,
      };
      cur.units += item.quantity;
      cur.revenue += Number(item.lineTotal);
      map.set(item.sku, cur);
    }
  }
  return [...map.values()].sort((a, b) => b.revenue - a.revenue).slice(0, limit);
}

export function lastNDays(n: number): string[] {
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    out.push(daysAgoISO(i));
  }
  return out;
}

export function normalizePhone(raw: string): string {
  return raw.replace(/\D/g, '');
}

export function downloadCSV(filename: string, rows: (string | number | boolean | null | undefined)[][]) {
  const csv = rows
    .map((r) =>
      r
        .map((c) => {
          const s = String(c ?? '');
          const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
          return `"${safe.replace(/"/g, '""')}"`;
        })
        .join(',')
    )
    .join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadJsonFile(filename: string, payload: unknown) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export async function sha256Hex(text: string): Promise<string> {
  const encoded = new TextEncoder().encode(text);
  const hashBuffer = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// Pure Code 39 barcode encoder returning safe SVG rect coordinates (no HTML injection)
const CODE39_MAP: Record<string, string> = {
  '0': 'nnnwwnwnn', '1': 'wnnwnnnnw', '2': 'nnwwnnnnw', '3': 'wnwwnnnnn', '4': 'nnnwwnnnw',
  '5': 'wnnwwnnnn', '6': 'nnwwwnnnn', '7': 'nnnwnnwnw', '8': 'wnnwnnwnn', '9': 'nnwwnnwnn',
  A: 'wnnnnwnnw', B: 'nnwnnwnnw', C: 'wnwnnwnnn', D: 'nnnnwwnnw', E: 'wnnnwwnnn',
  F: 'nnwnwwnnn', G: 'nnnnnwwnw', H: 'wnnnnwwnn', I: 'nnwnnwwnn', J: 'nnnnwwwnn',
  K: 'wnnnnnnww', L: 'nnwnnnnww', M: 'wnwnnnnwn', N: 'nnnnwnnww', O: 'wnnnwnnwn',
  P: 'nnwnwnnwn', Q: 'nnnnnnwww', R: 'wnnnnnwwn', S: 'nnwnnnwwn', T: 'nnnnwnwwn',
  U: 'wwnnnnnnw', V: 'nwwnnnnnw', W: 'wwwnnnnnn', X: 'nwnnwnnnw', Y: 'wwnnwnnnn',
  Z: 'nwwnwnnnn', '-': 'nwnnnnwnw', '.': 'wwnnnnwnn', ' ': 'nwwnnnwnn', $: 'nwnwnwnnn',
  '/': 'nwnwnnnwn', '+': 'nwnnnwnwn', '%': 'nnnwnwnwn', '*': 'nwnnwnwnn',
};

export function isCode39Compatible(raw: string): boolean {
  const trimmed = raw.trim().toUpperCase();
  return trimmed.length > 0 && /^[0-9A-Z. $/+%-]+$/.test(trimmed);
}

export function encodeCode39Bars(raw: string): { width: number; bars: { x: number; w: number }[] } {
  const cleaned = raw.trim().toUpperCase().replace(/[^0-9A-Z. $/+%-]/g, '');
  const encoded = `*${cleaned || 'ROZZOR'}*`;
  let x = 8;
  const bars: { x: number; w: number }[] = [];
  for (const ch of encoded) {
    const pattern = CODE39_MAP[ch] ?? CODE39_MAP['-'];
    for (let i = 0; i < pattern.length; i++) {
      const w = pattern[i] === 'w' ? 3 : 1;
      if (i % 2 === 0) bars.push({ x, w });
      x += w;
    }
    x += 1;
  }
  return { width: x + 8, bars };
}

// Header-mapped spreadsheet / CSV / invoice text parser (adapted for ROZZOR textiles)
function normalizeText(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
}

function makeParsedLine(
  description: string,
  quantity: string,
  unitPrice: string,
  sku: string,
  barcode: string,
  sellingPrice: string,
  products: RwProduct[],
  defaultCategoryId: string
): RwParsedInvoiceLine {
  const normalized = normalizeText(description);
  const exactBarcode = barcode
    ? products.find((p) => p.barcode.trim().toLowerCase() === barcode.toLowerCase())
    : undefined;
  const exactSku = sku
    ? products.find((p) => p.sku.trim().toLowerCase() === sku.toLowerCase())
    : undefined;
  const exactName = products.find((p) => normalizeText(p.name) === normalized);
  const fuzzyMatch = products.find((p) => {
    const n = normalizeText(p.name);
    return n.length >= 5 && (normalized.includes(n) || n.includes(normalized));
  });
  const match = exactBarcode ?? exactSku ?? exactName ?? fuzzyMatch;
  return {
    id: makeId('line'),
    description,
    quantity,
    unitPrice,
    sellingPrice: sellingPrice || (match ? String(match.sellingPrice) : ''),
    sku: sku || (match?.sku ?? ''),
    barcode: barcode || (match?.barcode ?? ''),
    productId: match?.id ?? '',
    categoryId: match?.categoryId ?? defaultCategoryId,
    confidence: match ? 'matched' : 'review',
  };
}

export function parseInvoiceText(
  text: string,
  products: RwProduct[],
  defaultCategoryId: string
): RwParsedInvoiceLine[] {
  const found: RwParsedInvoiceLine[] = [];
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  let wrappedDesc = '';
  for (const line of lines) {
    if (line.startsWith('@@RWROW@@')) {
      try {
        const row = JSON.parse(line.slice(9)) as Record<string, unknown>;
        const description = String(row.description ?? '').trim();
        const qty = Number(row.quantity);
        const unitPrice = Number(row.unitPrice);
        if (!description || !Number.isFinite(qty) || qty <= 0 || !Number.isFinite(unitPrice) || unitPrice < 0) {
          continue;
        }
        found.push(
          makeParsedLine(
            description,
            String(Math.round(qty)),
            String(unitPrice),
            String(row.sku ?? '').trim(),
            String(row.barcode ?? '').trim(),
            row.sellingPrice != null && row.sellingPrice !== '' ? String(row.sellingPrice) : '',
            products,
            defaultCategoryId
          )
        );
      } catch {
        // leave malformed lines unimported
      }
      continue;
    }

    if (
      /^(sub\s*total|grand\s*total|total|tax|gst|cgst|sgst|discount|round\s*off|invoice\s*no|date|page\s+\d+|sku\b|item\b.*qty|product\b.*qty|description\b.*qty)/i.test(
        line
      )
    ) {
      wrappedDesc = '';
      continue;
    }

    const tokens: { value: number; start: number }[] = [];
    const numPattern = /(?<![a-z])(?:₹|rs\.?\s*)?((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?)(?![a-z])/gi;
    for (const m of line.matchAll(numPattern)) {
      if (!m[1]) continue;
      tokens.push({ value: Number(m[1].replace(/,/g, '')), start: m.index ?? 0 });
    }

    if (tokens.length < 2) {
      if (
        /[a-z]/i.test(line) &&
        !/^(invoice|supplier|bill to|ship to|phone|address|gstin|tax id|terms|thank you|payment|bank details|website|email)/i.test(
          line
        )
      ) {
        wrappedDesc = `${wrappedDesc} ${line}`.trim();
      }
      continue;
    }

    let qty = tokens[tokens.length - 2];
    let price = tokens[tokens.length - 1];
    if (tokens.length >= 3) {
      const q = tokens[tokens.length - 3];
      const rate = tokens[tokens.length - 2];
      const total = tokens[tokens.length - 1];
      if (
        Number.isSafeInteger(q.value) &&
        q.value > 0 &&
        Math.abs(q.value * rate.value - total.value) <= Math.max(0.05, Math.abs(total.value) * 0.001)
      ) {
        qty = q;
        price = rate;
      }
    }

    const descPart = line
      .slice(0, qty.start)
      .replace(/[|,;:_-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const description = `${wrappedDesc} ${descPart}`.trim();
    wrappedDesc = '';

    if (description.length >= 2 && /[a-z]/i.test(description) && qty.value > 0 && price.value >= 0) {
      found.push(
        makeParsedLine(
          description,
          String(Math.round(qty.value)),
          String(price.value),
          '',
          '',
          '',
          products,
          defaultCategoryId
        )
      );
    }
  }
  return found;
}

export async function extractStructuredLinesFromFile(file: File): Promise<string> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.txt')) {
    return file.text();
  }

  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) return '';
  const sheet = workbook.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  if (rows.length === 0) return '';

  const pickKey = (headers: string[], patterns: RegExp[]) =>
    headers.find((h) => patterns.some((re) => re.test(h.trim().toLowerCase())));

  const headers = Object.keys(rows[0] ?? {});
  const descKey = pickKey(headers, [/^product/, /^item/, /^description/, /^name/, /^particular/]);
  const skuKey = pickKey(headers, [/^sku/, /^code/, /^style/]);
  const barcodeKey = pickKey(headers, [/^barcode/, /^ean/, /^upc/, /^gtin/]);
  const qtyKey = pickKey(headers, [/^qty/, /^quantity/, /^units/, /^count/, /^meters/]);
  const costKey = pickKey(headers, [/unit.*cost/, /purchase.*price/, /cost.*price/, /^rate/, /^price/, /^cost/]);
  const sellKey = pickKey(headers, [/sell.*price/, /^mrp/, /retail.*price/]);

  if (!descKey || !qtyKey || !costKey) {
    return XLSX.utils.sheet_to_csv(sheet);
  }

  const normalizedLines: string[] = [];
  for (const row of rows) {
    const cleanNum = (v: unknown) =>
      Number(String(v ?? '').replace(/[₹$€£,\s]/g, ''));
    const description = String(row[descKey] ?? '').trim();
    const quantity = cleanNum(row[qtyKey]);
    const unitPrice = cleanNum(row[costKey]);
    if (!description || !Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(unitPrice) || unitPrice < 0) {
      continue;
    }
    const payload = {
      description,
      sku: skuKey ? String(row[skuKey] ?? '').trim() : '',
      barcode: barcodeKey ? String(row[barcodeKey] ?? '').trim() : '',
      quantity,
      unitPrice,
      sellingPrice: sellKey ? cleanNum(row[sellKey]) : '',
    };
    normalizedLines.push(`@@RWROW@@${JSON.stringify(payload)}`);
  }
  return normalizedLines.join('\n');
}

// Local deterministic rule-based insights engine (100% grounded in ROZZORWise data)
export function buildInsightsSnapshot(state: RwState) {
  const today = todayISO();
  const cutoff30 = daysAgoISO(29);
  const last14 = lastNDays(14);
  const recent30 = state.sales.filter((s) => s.saleDate >= cutoff30);

  const units30Map = new Map<string, number>();
  for (const sale of recent30) {
    for (const item of sale.items) {
      units30Map.set(item.productId, (units30Map.get(item.productId) ?? 0) + item.quantity);
    }
  }

  const todaySales = state.sales.filter((s) => s.saleDate === today);
  const sales14 = state.sales.filter((s) => s.saleDate >= last14[0]);
  const gp14 = grossProfit(sales14);
  const catMap = new Map(state.categories.map((c) => [c.id, c.name]));
  const supMap = new Map(state.suppliers.map((s) => [s.id, s.name]));

  return {
    currency: state.settings.currency,
    totals: {
      products: state.products.length,
      stockUnits: state.products.reduce((s, p) => s + p.quantity, 0),
      inventoryCostValue: inventoryValue(state.products),
      inventoryRetailValue: retailValue(state.products),
      todayRevenue: todaySales.reduce((s, x) => s + x.total, 0),
      todayCount: todaySales.length,
      last14: gp14,
      expensesTotal: state.expenses.reduce((s, e) => s + e.amount, 0),
    },
    products: state.products.map((p) => ({
      name: p.name,
      sku: p.sku,
      category: catMap.get(p.categoryId) ?? 'Uncategorized',
      supplier: supMap.get(p.supplierId) ?? 'Unassigned',
      qty: p.quantity,
      min: p.minStock,
      cost: p.purchasePrice,
      price: p.sellingPrice,
      status: stockStatus(p.quantity, p.minStock),
      sold30: units30Map.get(p.id) ?? 0,
      baseUnit: p.baseUnit,
    })),
    daily14: last14.map((date) => ({
      date,
      revenue: state.sales.filter((s) => s.saleDate === date).reduce((a, b) => a + b.total, 0),
    })),
    topSellers: topSelling(state.sales, 5),
    recentMovements: state.movements.slice(0, 12),
  };
}

export function answerInsightsQuestion(question: string, state: RwState): string {
  const s = buildInsightsSnapshot(state);
  const q = question.toLowerCase().trim();
  const m = (v: number) => formatMoney(v, s.currency);
  const lines: string[] = [];

  if (/^(hi|hello|hey|good morning|good afternoon|good evening)[!.\s]*$/.test(q)) {
    return 'Hello! Ask me about restocking priorities, out-of-stock SKUs, low-stock cover days, top-selling garments, category valuation, profit summaries, or 14-day sales trends.';
  }

  const needRestock = s.products.filter((p) => p.status !== 'healthy').sort((a, b) => a.qty - b.qty);
  const outItems = s.products.filter((p) => p.status === 'out');

  if (/out of stock|sold out|zero stock|unavailable/.test(q)) {
    if (!outItems.length) return 'No SKUs are out of stock right now.';
    lines.push(`${outItems.length} SKU(s) are out of stock:`);
    for (const p of outItems) {
      lines.push(`• ${p.name} (${p.sku}) · min ${p.min} ${p.baseUnit} · ${p.sold30} sold in 30d · supplier: ${p.supplier}`);
    }
    return lines.join('\n');
  }

  if (/low stock|low-stock|running out/.test(q)) {
    const low = needRestock.filter((p) => p.status === 'low');
    if (!low.length) return 'No SKUs are currently in the low-stock warning band.';
    lines.push(`${low.length} SKU(s) are running low:`);
    for (const p of low) {
      const cover = p.sold30 > 0 ? Math.round((p.qty / p.sold30) * 30) : null;
      lines.push(
        `• ${p.name} (${p.sku}) — ${p.qty}/${p.min} ${p.baseUnit}${
          cover !== null ? ` (~${cover} day(s) of cover)` : ' (no recent 30d sales)'
        }`
      );
    }
    return lines.join('\n');
  }

  if (/restock|reorder|purchase next|should i (buy|order|purchase)/.test(q)) {
    if (!needRestock.length) return 'All textile SKUs are currently above their minimum stock threshold.';
    lines.push(`${needRestock.length} SKU(s) recommended for restocking:`);
    for (const p of needRestock.slice(0, 10)) {
      const suggested = Math.max(p.min * 2 - p.qty, p.sold30 - p.qty, p.min);
      lines.push(
        `• ${p.name} (${p.sku}) — ${p.qty} ${p.baseUnit} left (min ${p.min}) · order ~${suggested} ${p.baseUnit} from ${p.supplier}`
      );
    }
    return lines.join('\n');
  }

  if (/today/.test(q)) {
    return `Today's counter sales: ${m(s.totals.todayRevenue)} across ${s.totals.todayCount} invoice(s).`;
  }

  if (/categor/.test(q)) {
    const map = new Map<string, { units: number; value: number }>();
    for (const p of s.products) {
      const cur = map.get(p.category) ?? { units: 0, value: 0 };
      cur.units += p.qty;
      cur.value += p.qty * p.cost;
      map.set(p.category, cur);
    }
    const sorted = [...map.entries()].sort((a, b) => b[1].value - a[1].value);
    lines.push('Inventory breakdown by category (sorted by cost value):');
    for (const [name, val] of sorted) {
      lines.push(`• ${name}: ${formatNumber(val.units)} units · ${m(val.value)}`);
    }
    return lines.join('\n');
  }

  if (/best|top|selling|perform/.test(q)) {
    if (!s.topSellers.length) return 'No sales recorded yet.';
    lines.push('Top-selling ROZZORWise products:');
    s.topSellers.forEach((t, i) => {
      lines.push(`${i + 1}. ${t.name} (${t.sku}) — ${t.units} units · ${m(t.revenue)}`);
    });
    return lines.join('\n');
  }

  if (/trend|week|sales|revenue|profit|margin|expense/.test(q)) {
    const prev7 = s.daily14.slice(0, 7).reduce((a, d) => a + d.revenue, 0);
    const curr7 = s.daily14.slice(7).reduce((a, d) => a + d.revenue, 0);
    const delta = prev7 > 0 ? Math.round(((curr7 - prev7) / prev7) * 100) : null;
    const netProfit = s.totals.last14.profit - s.totals.expensesTotal;
    lines.push(
      `7-day revenue: ${m(curr7)} vs previous 7 days ${m(prev7)}${
        delta !== null ? ` (${delta >= 0 ? '+' : ''}${delta}%)` : ''
      }.`
    );
    lines.push(
      `Last 14 days: Revenue ${m(s.totals.last14.revenue)} · COGS ${m(s.totals.last14.cost)} · Gross Profit ${m(
        s.totals.last14.profit
      )}.`
    );
    lines.push(`Recorded operating expenses: ${m(s.totals.expensesTotal)} · Estimated Net: ${m(netProfit)}.`);
    return lines.join('\n');
  }

  lines.push(
    `Inventory summary: ${s.totals.products} SKUs · ${formatNumber(s.totals.stockUnits)} units on hand.`
  );
  lines.push(
    `Cost value: ${m(s.totals.inventoryCostValue)} · Retail value: ${m(s.totals.inventoryRetailValue)} (potential margin ${m(
      s.totals.inventoryRetailValue - s.totals.inventoryCostValue
    )}).`
  );
  lines.push(
    `Health: ${s.products.filter((p) => p.status === 'healthy').length} healthy · ${
      needRestock.length - outItems.length
    } low · ${outItems.length} out of stock.`
  );
  return lines.join('\n');
}
