import { useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, CheckCircle2, Minus, Plus, Trash2 } from 'lucide-react';
import { useRozzor } from '../context/RozzorContext.tsx';
import { rozzorApi } from '../services/api.ts';
import { formatInr, type EmailNotificationRecord, type Order } from '../shared/types.ts';
import { SafeImage } from '../components/SafeImage.tsx';
import { AmbientBackdrop } from '../components/AmbientBackdrop.tsx';

function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `rzr-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function CartPage() {
  const {
    cart,
    products,
    cartSubtotal,
    cartDiscountTotal,
    cartTotal,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    refreshStorefront,
    user,
    navigate,
    showToast,
  } = useRozzor();

  const [customerName, setCustomerName] = useState(user?.fullName ?? '');
  const [customerEmail, setCustomerEmail] = useState(user?.email ?? '');
  const [customerPhone, setCustomerPhone] = useState(user?.phone ?? '');
  const [shippingAddress, setShippingAddress] = useState(user?.address ?? '');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedOrder, setSubmittedOrder] = useState<Order | null>(null);
  const [orderEmail, setOrderEmail] = useState<EmailNotificationRecord | null>(null);
  const idempotencyRef = useRef<string>(createIdempotencyKey());

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const { order, duplicate, emailNotification } = await rozzorApi.submitOrder({
        idempotencyKey: idempotencyRef.current,
        customerName,
        customerEmail,
        customerPhone,
        shippingAddress,
        notes,
        items: cart.map((item) => ({
          productId: item.productId,
          variantId: item.variantId,
          quantity: item.quantity,
        })),
      });
      setSubmittedOrder(order);
      if (emailNotification) {
        setOrderEmail(emailNotification);
      }
      clearCart();
      idempotencyRef.current = createIdempotencyKey();
      await refreshStorefront();
      showToast(
        duplicate
          ? `Order ${order.orderNumber} was already recorded.`
          : `Order ${order.orderNumber} placed — confirmation email logged to ${order.customerEmail}.`,
        'success'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit order request.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedOrder) {
    const emailCopyMailto = orderEmail
      ? `mailto:${encodeURIComponent(orderEmail.recipientEmail)}?subject=${encodeURIComponent(
          orderEmail.subject
        )}&body=${encodeURIComponent(orderEmail.summary)}`
      : `mailto:${encodeURIComponent(submittedOrder.customerEmail)}?subject=${encodeURIComponent(
          `ROZZOR Order Confirmed · ${submittedOrder.orderNumber}`
        )}`;

    return (
      <main className="relative overflow-x-clip px-4 py-16 sm:px-6">
        <AmbientBackdrop variant="subtle" />
        <div className="editorial-card-surface rozzor-squircle relative z-10 mx-auto max-w-2xl p-8 text-center sm:p-10">
          <CheckCircle2 className="mx-auto h-11 w-11 text-silver" strokeWidth={1.75} />
          <h1 className="mt-4 font-display text-3xl font-semibold text-platinum">
            Order request recorded
          </h1>
          <p className="mt-2 font-mono-tabular text-sm font-medium text-silver-bright">
            Reference: {submittedOrder.orderNumber}
          </p>
          <p className="mt-3 text-sm leading-relaxed text-silver-muted">
            Inventory has been reserved cleanly and your order confirmation email has been triggered for{' '}
            <span className="font-semibold text-platinum">{submittedOrder.customerEmail}</span>.
          </p>

          <div className="mt-6 space-y-2 rounded-2xl border border-charcoal bg-jet p-5 text-left text-sm">
            <div className="flex justify-between text-silver-light">
              <span>Subtotal</span>
              <span className="font-mono-tabular">{formatInr(submittedOrder.subtotalInr)}</span>
            </div>
            {submittedOrder.discountInr > 0 && (
              <div className="flex justify-between text-silver-bright">
                <span>Approved promotion discount</span>
                <span className="font-mono-tabular">-{formatInr(submittedOrder.discountInr)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-charcoal pt-2 font-semibold text-platinum">
              <span>Estimated total</span>
              <span className="font-mono-tabular">{formatInr(submittedOrder.totalInr)}</span>
            </div>
          </div>

          {orderEmail && (
            <div className="rozzor-glass-surface rozzor-squircle-md mt-4 p-4 text-left text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-platinum">
                  Confirmation Email ({orderEmail.status === 'dispatched' ? 'Dispatched' : 'Recorded'})
                </p>
                <a
                  href={emailCopyMailto}
                  className="rozzor-glass-btn rozzor-squircle-xs px-2.5 py-1 text-[11px] font-semibold"
                >
                  Open Email Copy
                </a>
              </div>
              <p className="mt-1 font-mono-tabular text-silver-light">To: {orderEmail.recipientEmail}</p>
              <p className="mt-0.5 text-silver-muted">{orderEmail.subject}</p>
              <p className="mt-1.5 text-silver-dim">{orderEmail.summary}</p>
            </div>
          )}

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/orders')}
              className="rounded-xl bg-silver px-5 py-2.5 text-sm font-medium text-jet hover:bg-platinum cursor-pointer"
            >
              Track Orders
            </button>
            <button
              type="button"
              onClick={() => navigate('/catalog')}
              className="rounded-xl border border-charcoal-light px-5 py-2.5 text-sm font-medium text-silver-light hover:bg-charcoal cursor-pointer"
            >
              Continue Browsing
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="relative overflow-x-clip">
      <section className="relative overflow-hidden border-b border-charcoal">
        <AmbientBackdrop variant="subtle" />
        <div className="relative z-10 mx-auto max-w-7xl px-4 pb-7 pt-8 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-silver-muted transition-colors hover:text-platinum cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Storefront</span>
          </button>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-silver">
            Inventory-validated checkout · Payment provider pending
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-semibold tracking-tight text-platinum sm:text-4xl">
            Shopping Cart
          </h1>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {cart.length === 0 ? (
        <div className="editorial-card-surface mt-4 rounded-3xl p-14 text-center">
          <h2 className="font-display text-2xl font-semibold text-platinum">Your cart is empty</h2>
          <p className="mt-2 text-sm text-silver-muted">
            Explore ROZZOR’s tailored menswear fabrics, ready shirts &amp; kurtas, and suiting sets to add items.
          </p>
          <button
            type="button"
            onClick={() => navigate('/catalog')}
            className="mt-6 rounded-xl bg-silver px-6 py-3 text-sm font-medium text-jet transition-colors hover:bg-platinum cursor-pointer"
          >
            Browse Catalogue
          </button>
        </div>
      ) : (
        <div className="mt-2 grid items-start gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <ul className="editorial-card-surface divide-y divide-charcoal rounded-3xl">
              {cart.map((item) => {
                const product = products.find((p) => p.id === item.productId);
                if (!product) return null;
                const variant =
                  product.variants.find((v) => v.id === item.variantId) ?? product.variants[0];
                const unitPrice = variant ? variant.priceInr : product.basePriceInr;

                return (
                  <li key={item.id} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
                    <button
                      type="button"
                      onClick={() => navigate(`/product/${product.slug}`)}
                      className="h-24 w-28 shrink-0 overflow-hidden rounded-xl bg-charcoal-mid cursor-pointer"
                    >
                      <SafeImage
                        src={product.images[0] ?? ''}
                        alt={product.name}
                        className="h-full w-full object-cover"
                      />
                    </button>

                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => navigate(`/product/${product.slug}`)}
                        className="text-left text-base font-semibold text-platinum hover:underline cursor-pointer"
                      >
                        {product.name}
                      </button>
                      <p className="mt-0.5 text-xs text-silver-muted">
                        {variant ? variant.label : 'Standard'} · {product.unitLabel}
                      </p>
                      <p className="mt-1 font-mono-tabular text-sm text-silver-light">
                        {formatInr(unitPrice)} each
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
                      <p className="font-mono-tabular text-base font-semibold text-platinum">
                        {formatInr(unitPrice * item.quantity)}
                      </p>

                      <div className="flex items-center gap-2">
                        <div className="inline-flex items-center rounded-lg border border-charcoal-light bg-jet">
                          <button
                            type="button"
                            onClick={() => updateCartQuantity(item.id, item.quantity - 1)}
                            className="inline-flex h-8 w-8 items-center justify-center text-silver-light hover:bg-charcoal cursor-pointer"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-8 text-center text-xs font-medium tabular-nums text-platinum">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateCartQuantity(item.id, item.quantity + 1)}
                            className="inline-flex h-8 w-8 items-center justify-center text-silver-light hover:bg-charcoal cursor-pointer"
                            aria-label="Increase quantity"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => removeFromCart(item.id)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-silver-muted hover:bg-charcoal hover:text-platinum cursor-pointer"
                          aria-label={`Remove ${product.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <form
            onSubmit={handleSubmit}
            className="editorial-card-surface space-y-4 rounded-3xl p-6 sm:p-7 lg:col-span-5"
          >
            <h2 className="font-display text-xl font-semibold text-platinum">
              Submit Order Request
            </h2>
            <p className="text-xs leading-relaxed text-silver-muted">
              No online payment is charged yet. Duplicate submissions are prevented automatically, and stock is validated on the server before reserving items.
            </p>

            {error && (
              <div className="rounded-lg border border-silver/40 bg-charcoal px-3 py-2 text-xs text-platinum">
                {error}
              </div>
            )}

            <div>
              <label htmlFor="cart-name" className="block text-xs font-medium text-silver-light">
                Full name
              </label>
              <input
                id="cart-name"
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum focus:border-silver focus:outline-none"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="cart-email" className="block text-xs font-medium text-silver-light">
                  Email address
                </label>
                <input
                  id="cart-email"
                  type="email"
                  required
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum focus:border-silver focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="cart-phone" className="block text-xs font-medium text-silver-light">
                  Phone number
                </label>
                <input
                  id="cart-phone"
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum focus:border-silver focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="cart-address" className="block text-xs font-medium text-silver-light">
                Delivery address
              </label>
              <textarea
                id="cart-address"
                required
                rows={3}
                value={shippingAddress}
                onChange={(e) => setShippingAddress(e.target.value)}
                className="mt-1 w-full rounded-lg border border-charcoal-light bg-jet px-3 py-2 text-sm text-platinum focus:border-silver focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="cart-notes" className="block text-xs font-medium text-silver-light">
                Optional inquiry note
              </label>
              <input
                id="cart-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g., preferred fabric length or contact timing"
                className="mt-1 h-10 w-full rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
              />
            </div>

            <div className="space-y-1.5 border-t border-charcoal pt-4 text-sm">
              <div className="flex items-center justify-between text-silver-muted">
                <span>Subtotal</span>
                <span className="font-mono-tabular">{formatInr(cartSubtotal)}</span>
              </div>
              {cartDiscountTotal > 0 && (
                <div className="flex items-center justify-between text-silver-bright">
                  <span>Approved offer discount</span>
                  <span className="font-mono-tabular">-{formatInr(cartDiscountTotal)}</span>
                </div>
              )}
              <div className="flex items-center justify-between pt-1 font-semibold text-platinum">
                <span>Estimated total</span>
                <span className="font-mono-tabular text-lg">{formatInr(cartTotal)}</span>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="mt-3 w-full rounded-xl bg-silver px-5 py-3 text-sm font-semibold text-jet transition-colors hover:bg-platinum disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Validating stock & submitting...' : 'Submit Order Request'}
              </button>
            </div>
          </form>
        </div>
      )}
      </div>
    </main>
  );
}
