import { Printer, X } from 'lucide-react';
import type { RwSale, RwSettings } from '../types.ts';
import { formatMoney } from '../utils.ts';

interface ReceiptModalProps {
  sale: RwSale;
  settings: RwSettings;
  onClose: () => void;
}

export function ReceiptModal({ sale, settings, onClose }: ReceiptModalProps) {
  const m = (v: number) => formatMoney(v, settings.currency);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Receipt ${sale.reference}`}
    >
      <button
        type="button"
        onClick={onClose}
        className="fixed inset-0 bg-[#070707]/80 backdrop-blur-sm cursor-pointer print:hidden"
        aria-label="Close receipt"
      />
      <div className="rozzor-modal-in relative z-10 max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-charcoal-light bg-charcoal-dark p-6 text-silver-light shadow-editorial print:max-h-none print:rounded-none print:border-0 print:bg-white print:text-black print:shadow-none">
        <div className="flex items-start justify-between gap-3 border-b border-charcoal pb-4 print:border-neutral-300">
          <div>
            <p className="font-display text-xl font-bold text-platinum print:text-black">
              {settings.shopName}
            </p>
            <p className="mt-0.5 text-xs text-silver-muted print:text-neutral-600">{settings.address}</p>
            <p className="text-xs text-silver-muted print:text-neutral-600">
              {settings.contactPhone} · {settings.contactEmail}
            </p>
            {settings.gstin && (
              <p className="mt-0.5 font-mono text-[11px] text-silver-dim print:text-neutral-500">
                GSTIN: {settings.gstin}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-silver-muted hover:bg-charcoal hover:text-platinum print:hidden cursor-pointer"
            aria-label="Close receipt modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
          <div>
            <p className="text-silver-dim print:text-neutral-500">Bill Reference</p>
            <p className="font-mono font-semibold text-platinum print:text-black">{sale.reference}</p>
          </div>
          <div className="text-right">
            <p className="text-silver-dim print:text-neutral-500">Date</p>
            <p className="font-mono text-platinum print:text-black">
              {new Date(sale.createdAt).toLocaleString('en-IN')}
            </p>
          </div>
          <div>
            <p className="text-silver-dim print:text-neutral-500">Customer</p>
            <p className="font-medium text-platinum print:text-black">{sale.customerName}</p>
          </div>
          <div className="text-right">
            <p className="text-silver-dim print:text-neutral-500">Phone</p>
            <p className="font-mono text-platinum print:text-black">{sale.customerPhone || '—'}</p>
          </div>
        </div>

        <table className="mt-5 w-full text-xs">
          <thead>
            <tr className="border-y border-charcoal text-left text-silver-dim print:border-neutral-300 print:text-neutral-600">
              <th className="py-2 font-medium">Item</th>
              <th className="py-2 text-right font-medium">Qty</th>
              <th className="py-2 text-right font-medium">GST</th>
              <th className="py-2 text-right font-medium">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-charcoal/70 print:divide-neutral-200">
            {sale.items.map((item) => (
              <tr key={item.id}>
                <td className="py-2 pr-2">
                  <p className="font-medium text-platinum print:text-black">{item.productName}</p>
                  <p className="font-mono text-[10px] text-silver-dim print:text-neutral-500">
                    {item.sku} · {m(item.unitPrice)}/base
                  </p>
                </td>
                <td className="py-2 text-right tabular-nums text-silver-light print:text-black">
                  {item.displayQuantity} {item.unitName}
                </td>
                <td className="py-2 text-right tabular-nums text-silver-muted print:text-neutral-600">
                  {item.gstRate}%
                </td>
                <td className="py-2 text-right font-mono tabular-nums text-platinum print:text-black">
                  {m(item.lineTotal)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-4 space-y-1.5 border-t border-charcoal pt-3 text-xs print:border-neutral-300">
          <div className="flex justify-between text-silver-muted print:text-neutral-600">
            <span>Subtotal</span>
            <span className="font-mono tabular-nums">{m(sale.subtotal)}</span>
          </div>
          {sale.discountAmount > 0 && (
            <div className="flex justify-between text-silver-muted print:text-neutral-600">
              <span>Discount</span>
              <span className="font-mono tabular-nums">- {m(sale.discountAmount)}</span>
            </div>
          )}
          <div className="flex justify-between text-silver-muted print:text-neutral-600">
            <span>GST Total</span>
            <span className="font-mono tabular-nums">{m(sale.gstTotal)}</span>
          </div>
          <div className="flex justify-between border-t border-charcoal pt-2 text-sm font-bold text-platinum print:border-neutral-300 print:text-black">
            <span>Grand Total</span>
            <span className="font-mono tabular-nums">{m(sale.total)}</span>
          </div>
        </div>

        <p className="mt-4 text-center text-[11px] text-silver-dim print:text-neutral-500">
          Invoice record created locally · Thank you for choosing {settings.shopName}.
        </p>

        <div className="mt-5 flex gap-2 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex flex-1 min-h-[42px] items-center justify-center gap-2 rounded-xl bg-silver px-4 text-xs font-semibold text-jet hover:bg-platinum cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            <span>Print Receipt</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-charcoal-edge bg-jet px-4 text-xs font-medium text-silver-light hover:bg-charcoal cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
