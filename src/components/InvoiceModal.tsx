import { useState } from 'react';
import { Check, Copy, Download, Printer, ShieldCheck, X } from 'lucide-react';
import { formatInr, type Order } from '../shared/types.ts';

interface InvoiceModalProps {
  order: Order;
  onClose: () => void;
}

export function InvoiceModal({ order, onClose }: InvoiceModalProps) {
  const [copied, setCopied] = useState(false);

  const handlePrint = () => {
    window.print();
  };

  const handleCopySummary = () => {
    const text = `ROZZOR TAX INVOICE\nOrder No: ${order.orderNumber}\nDate: ${new Date(order.createdAt).toLocaleDateString()}\nCustomer: ${order.customerName} (${order.customerEmail})\nShipping: ${order.shippingAddress}\nTotal: ${formatInr(order.totalInr)}`;
    void navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Printable Tax Invoice"
    >
      <button
        type="button"
        onClick={onClose}
        className="fixed inset-0 bg-jet-deep/75 backdrop-blur-[3px] transition-opacity print:hidden cursor-pointer"
        aria-label="Close invoice modal"
      />

      <div className="rozzor-modal-in rozzor-squircle relative z-10 max-h-[90vh] w-full max-w-2xl overflow-y-auto border border-charcoal-light bg-charcoal-dark p-8 shadow-[0_32px_80px_-24px_rgba(0,0,0,0.8)] print:max-h-none print:rounded-none print:border-0 print:bg-white print:text-black print:shadow-none sm:p-10">
        <div className="flex items-center justify-between border-b border-charcoal pb-5 print:border-neutral-300">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display text-2xl font-bold tracking-[0.04em] text-platinum print:text-black">
                ROZZOR<span className="text-silver print:text-neutral-600">.</span>
              </span>
              <span className="rozzor-squircle-xs border border-silver/30 bg-charcoal px-2.5 py-0.5 text-[10px] font-semibold text-silver-bright uppercase tracking-wider print:border-neutral-400 print:bg-neutral-100 print:text-black">
                Tax Invoice
              </span>
            </div>
            <p className="mt-1 text-xs text-silver-muted font-mono-tabular print:text-neutral-600">
              Reference: {order.orderNumber}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-charcoal-light bg-jet text-silver-light hover:bg-charcoal print:hidden cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-6 grid gap-6 sm:grid-cols-2 text-xs text-silver-muted space-y-2 sm:space-y-0 print:text-neutral-700">
          <div>
            <p className="font-semibold text-platinum uppercase tracking-wider print:text-black">Billed To:</p>
            <p className="mt-1 font-medium text-platinum print:text-black">{order.customerName}</p>
            <p>{order.customerEmail}</p>
            <p>{order.customerPhone}</p>
            <p className="mt-1 text-silver-muted print:text-neutral-600">{order.shippingAddress}</p>
          </div>
          <div className="sm:text-right">
            <p className="font-semibold text-platinum uppercase tracking-wider print:text-black">Invoice Details:</p>
            <p className="mt-1">Date: {new Date(order.createdAt).toLocaleDateString('en-IN', { dateStyle: 'medium' })}</p>
            <p>Fulfillment: {order.status.replace(/_/g, ' ').toUpperCase()}</p>
            <p className="mt-1 font-semibold text-silver-bright print:text-black">STOCKWISE™ ERP Ref: SWR-{order.orderNumber}</p>
          </div>
        </div>

        <div className="mt-8 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-charcoal text-silver-muted uppercase tracking-wider print:border-neutral-300 print:text-neutral-600">
                <th className="pb-3 font-semibold">Item & Variant</th>
                <th className="pb-3 text-center font-semibold">Qty</th>
                <th className="pb-3 text-right font-semibold">Unit Price</th>
                <th className="pb-3 text-right font-semibold">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-charcoal print:divide-neutral-200">
              {order.items.map((item, idx) => (
                <tr key={`${order.id}-inv-${idx}`}>
                  <td className="py-3.5 pr-3">
                    <p className="font-medium text-platinum print:text-black">{item.productName}</p>
                    <p className="text-[11px] text-silver-muted print:text-neutral-600">{item.variantLabel}</p>
                  </td>
                  <td className="py-3.5 text-center font-mono-tabular text-silver-light print:text-black">{item.quantity}</td>
                  <td className="py-3.5 text-right font-mono-tabular text-silver-light print:text-black">{formatInr(item.unitPriceInr)}</td>
                  <td className="py-3.5 text-right font-mono-tabular font-semibold text-platinum print:text-black">{formatInr(item.lineTotalInr)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-6 space-y-2 border-t border-charcoal pt-5 text-xs print:border-neutral-300">
          <div className="flex justify-between text-silver-muted print:text-neutral-700">
            <span>Subtotal</span>
            <span className="font-mono-tabular">{formatInr(order.subtotalInr)}</span>
          </div>
          {order.discountInr > 0 && (
            <div className="flex justify-between text-silver-bright print:text-black">
              <span>Approved Promotion Discount</span>
              <span className="font-mono-tabular">-{formatInr(order.discountInr)}</span>
            </div>
          )}
          <div className="flex justify-between pt-2 font-display text-base font-bold text-platinum print:text-black">
            <span>Total Payable</span>
            <span className="font-mono-tabular text-lg">{formatInr(order.totalInr ?? order.subtotalInr)}</span>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-charcoal pt-6 print:border-neutral-300">
          <div className="flex items-center gap-1.5 text-xs text-silver-muted print:text-neutral-600">
            <ShieldCheck className="h-4 w-4 text-silver print:text-black" />
            <span>Verified by STOCKWISE™ Inventory System</span>
          </div>
          <div className="flex items-center gap-2.5 print:hidden">
            <button
              type="button"
              onClick={handleCopySummary}
              className="rozzor-squircle-sm inline-flex items-center gap-1.5 border border-charcoal-light bg-jet px-4 py-2 text-xs font-medium text-silver-light hover:bg-charcoal cursor-pointer"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-silver-bright" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="rozzor-squircle-sm inline-flex items-center gap-1.5 bg-silver px-5 py-2 text-xs font-semibold text-jet hover:bg-platinum cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print Invoice</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
