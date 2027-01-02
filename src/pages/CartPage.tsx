import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Banknote,
  CheckCircle2,
  ExternalLink,
  MapPin,
  Minus,
  Plus,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Tag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { useRozzor } from '../context/RozzorContext.tsx';
import { rozzorApi } from '../services/api.ts';
import {
  computeShippingFee,
  formatInr,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  type CustomerAddress,
  type EmailNotificationRecord,
  type Order,
  type PaymentMethod,
} from '../shared/types.ts';
import { SafeImage } from '../components/SafeImage.tsx';
import { AmbientBackdrop } from '../components/AmbientBackdrop.tsx';
import { applySeoMeta } from '../lib/seo.ts';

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
    shippingConfig,
    paymentConfig,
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
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');

  // Saved addresses
  const [savedAddresses, setSavedAddresses] = useState<CustomerAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>('');

  // Coupon
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    description: string;
    discountInr: number;
  } | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [validatingCoupon, setValidatingCoupon] = useState(false);

  // Submission
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedOrder, setSubmittedOrder] = useState<Order | null>(null);
  const [orderEmail, setOrderEmail] = useState<EmailNotificationRecord | null>(null);

  // GPay reference claim
  const [paymentRef, setPaymentRef] = useState('');
  const [claimingRef, setClaimingRef] = useState(false);
  const [claimError, setClaimError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);

  const idempotencyRef = useRef<string>(createIdempotencyKey());

  const gpayAvailable = Boolean(
    paymentConfig?.gpayEnabled &&
      (paymentConfig.gpayMerchantPhoneConfigured || paymentConfig.gpayUpiId)
  );

  useEffect(() => {
    applySeoMeta({
      title: 'Cart & Checkout — ROZZOR',
      description: 'Review your ROZZOR cart and place your order with Google Pay or Cash on Delivery.',
    });
  }, []);

  useEffect(() => {
    if (user) {
      setCustomerName((prev) => prev || user.fullName);
      setCustomerEmail((prev) => prev || user.email);
      setCustomerPhone((prev) => prev || user.phone);
      setShippingAddress((prev) => prev || user.address);
      rozzorApi
        .getAddresses()
        .then((res) => {
          setSavedAddresses(res.addresses);
          const def = res.addresses.find((a) => a.isDefault) ?? res.addresses[0];
          if (def) {
            setSelectedAddressId(def.id);
            setCustomerName((prev) => prev || def.recipientName);
            setCustomerPhone((prev) => prev || def.phone);
            setShippingAddress((prev) =>
              prev || `${def.addressLine}, ${def.city}, ${def.state} - ${def.pincode}`
            );
          }
        })
        .catch(() => {
          // Ignore when offline or unauthenticated
        });
    }
  }, [user]);

  const applySavedAddress = (addr: CustomerAddress) => {
    setSelectedAddressId(addr.id);
    setCustomerName(addr.recipientName);
    setCustomerPhone(addr.phone);
    setShippingAddress(`${addr.addressLine}, ${addr.city}, ${addr.state} - ${addr.pincode}`);
  };

  const couponDiscountInr = appliedCoupon?.discountInr ?? 0;
  const subtotalAfterDiscounts = Math.max(0, cartTotal - couponDiscountInr);
  const shippingFeeInr = computeShippingFee(subtotalAfterDiscounts, shippingConfig);
  const freeShippingThreshold = shippingConfig?.freeShippingAboveInr ?? 1999;
  const amountToFreeShipping = Math.max(0, freeShippingThreshold - subtotalAfterDiscounts);
  const grandTotal = subtotalAfterDiscounts + shippingFeeInr;

  const handleApplyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    setCouponError(null);
    setValidatingCoupon(true);
    try {
      const res = await rozzorApi.validateCoupon({
        code,
        subtotalInr: cartTotal,
        email: customerEmail.trim() || undefined,
      });
      if (!res.valid) {
        setAppliedCoupon(null);
        setCouponError('This coupon code is not valid for your cart.');
      } else {
        setAppliedCoupon({
          code: res.code,
          description: res.description,
          discountInr: res.discountInr,
        });
        showToast(`Coupon ${res.code} applied (-${formatInr(res.discountInr)})`, 'success');
      }
    } catch (err) {
      setAppliedCoupon(null);
      setCouponError(err instanceof Error ? err.message : 'Coupon could not be validated.');
    } finally {
      setValidatingCoupon(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (paymentMethod === 'gpay' && !gpayAvailable) {
      setError('Google Pay is not currently configured by the store. Please choose Cash on Delivery.');
      return;
    }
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
        paymentMethod,
        couponCode: appliedCoupon?.code,
        items: cart.map((item) => ({
          productId: item.productId,
          variantId: item.variantId,
          quantity: item.quantity,
        })),
      });
      clearCart();
      setAppliedCoupon(null);
      setCouponInput('');
      idempotencyRef.current = createIdempotencyKey();
      await refreshStorefront();

      if (paymentMethod === 'cod') {
        showToast(
          duplicate
            ? `Order ${order.orderNumber} was already placed.`
            : `Order ${order.orderNumber} placed with Cash on Delivery.`,
          'success'
        );
        if (user) {
          navigate('/orders');
          return;
        }
      }

      setSubmittedOrder(order);
      if (emailNotification) {
        setOrderEmail(emailNotification);
      }
      if (paymentMethod === 'gpay') {
        showToast(
          `Order ${order.orderNumber} reserved. Complete your Google Pay transfer and submit the reference ID.`,
          'info'
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not place order.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClaimPaymentRef = async (e: FormEvent) => {
    e.preventDefault();
    if (!submittedOrder || !paymentRef.trim() || claimingRef) return;
    setClaimError(null);
    setClaimingRef(true);
    try {
      const res = await rozzorApi.submitPaymentClaim(submittedOrder.id, {
        reference: paymentRef.trim(),
        customerEmail: submittedOrder.customerEmail,
      });
      setSubmittedOrder(res.order);
      setPaymentRef('');
      showToast('Payment reference submitted for verification. Our team will verify and confirm shortly.', 'success');
    } catch (err) {
      setClaimError(err instanceof Error ? err.message : 'Could not submit payment reference.');
    } finally {
      setClaimingRef(false);
    }
  };

  const handleRetryPayment = async () => {
    if (!submittedOrder || retrying) return;
    setRetrying(true);
    try {
      const res = await rozzorApi.retryOrderPayment(submittedOrder.id);
      setSubmittedOrder(res.order);
      showToast('Payment reservation refreshed. Please complete Google Pay transfer.', 'info');
    } catch (err) {
      setClaimError(err instanceof Error ? err.message : 'Could not retry payment.');
    } finally {
      setRetrying(false);
    }
  };

  if (submittedOrder) {
    const isGpay = submittedOrder.paymentMethod === 'gpay';
    const upiLink =
      isGpay && paymentConfig?.gpayUpiId
        ? `upi://pay?pa=${encodeURIComponent(paymentConfig.gpayUpiId)}&pn=${encodeURIComponent(
            paymentConfig.gpayMerchantName || 'ROZZOR'
          )}&am=${encodeURIComponent(String(submittedOrder.totalInr))}&cu=INR&tn=${encodeURIComponent(
            `ROZZOR ${submittedOrder.orderNumber}`
          )}`
        : null;

    const emailCopyMailto = orderEmail
      ? `mailto:${encodeURIComponent(orderEmail.recipientEmail)}?subject=${encodeURIComponent(
          orderEmail.subject
        )}&body=${encodeURIComponent(orderEmail.summary)}`
      : `mailto:${encodeURIComponent(submittedOrder.customerEmail)}?subject=${encodeURIComponent(
          `ROZZOR Order ${submittedOrder.orderNumber}`
        )}`;

    return (
      <main className="relative overflow-x-clip px-4 py-14 sm:px-6">
        <AmbientBackdrop variant="subtle" />
        <div className="editorial-card-surface rozzor-squircle relative z-10 mx-auto max-w-2xl p-7 sm:p-10">
          <div className="text-center">
            <CheckCircle2 className="mx-auto h-11 w-11 text-silver" strokeWidth={1.75} />
            <h1 className="mt-4 font-display text-3xl font-semibold text-platinum">
              {isGpay && submittedOrder.paymentStatus !== 'paid'
                ? 'Order reserved — complete Google Pay'
                : 'Order placed successfully'}
            </h1>
            <p className="mt-2 font-mono-tabular text-sm font-medium text-silver-bright">
              Order ID: {submittedOrder.orderNumber}
            </p>
            <div className="mt-3 inline-flex flex-wrap items-center justify-center gap-2 text-xs">
              <span className="rounded-full border border-charcoal-light bg-charcoal-dark px-3 py-1 text-silver-light">
                {PAYMENT_METHOD_LABELS[submittedOrder.paymentMethod ?? 'cod']}
              </span>
              <span className="rounded-full border border-silver/40 bg-charcoal px-3 py-1 font-semibold text-platinum">
                Payment: {PAYMENT_STATUS_LABELS[submittedOrder.paymentStatus]}
              </span>
            </div>
          </div>

          {isGpay && submittedOrder.paymentStatus !== 'paid' && (
            <div className="rozzor-glass-surface rozzor-squircle-md mt-6 space-y-4 p-5">
              <div className="flex items-start gap-3">
                <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-platinum" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-platinum">
                    Send exact amount via Google Pay (Phone Number)
                  </p>
                  <p className="mt-1 text-xs text-silver-muted">
                    Open Google Pay and transfer the exact payable amount below to the store&apos;s verified phone number. No QR code is required.
                  </p>
                </div>
              </div>

              <div className="grid gap-3 rounded-xl border border-charcoal-light bg-jet p-4 sm:grid-cols-2">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-silver-dim">Merchant Phone</p>
                  <p className="mt-0.5 font-mono-tabular text-lg font-bold text-platinum">
                    {paymentConfig?.gpayMerchantPhone || 'Configured on store dashboard'}
                  </p>
                  {paymentConfig?.gpayMerchantName && (
                    <p className="text-xs text-silver-muted">{paymentConfig.gpayMerchantName}</p>
                  )}
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-silver-dim">Exact Payable Amount</p>
                  <p className="mt-0.5 font-mono-tabular text-lg font-bold text-platinum">
                    {formatInr(submittedOrder.totalInr)}
                  </p>
                  <p className="text-[11px] text-silver-dim">Include note: {submittedOrder.orderNumber}</p>
                </div>
              </div>

              {upiLink && (
                <a
                  href={upiLink}
                  className="rozzor-glass-btn inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-platinum"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Open in Google Pay / UPI App</span>
                </a>
              )}

              {submittedOrder.paymentStatus === 'verification_required' ? (
                <div className="rounded-xl border border-silver/40 bg-charcoal p-4 text-xs">
                  <p className="font-semibold text-platinum">Reference Submitted — Verification Required</p>
                  <p className="mt-1 text-silver-muted">
                    Reference ID: <span className="font-mono-tabular text-platinum">{submittedOrder.paymentReference}</span>.
                    Your payment is <strong className="text-platinum">not yet marked paid</strong>. Once our team verifies the transfer, your order will move to Confirmed automatically.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleClaimPaymentRef} className="space-y-3 border-t border-charcoal pt-4">
                  <label htmlFor="gpay-ref-input" className="block text-xs font-semibold text-platinum">
                    Already paid? Enter your Google Pay transaction / UTR reference ID
                  </label>
                  {claimError && (
                    <p className="rounded-lg border border-silver/40 bg-charcoal px-3 py-2 text-xs text-platinum">
                      {claimError}
                    </p>
                  )}
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      id="gpay-ref-input"
                      type="text"
                      required
                      minLength={6}
                      value={paymentRef}
                      onChange={(e) => setPaymentRef(e.target.value)}
                      placeholder="e.g. 401234567890"
                      className="h-10 flex-1 rounded-lg border border-charcoal-light bg-jet px-3 font-mono-tabular text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={claimingRef}
                      className="rozzor-glass-btn-solid rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      {claimingRef ? 'Submitting...' : 'Submit Reference'}
                    </button>
                  </div>
                </form>
              )}

              {(submittedOrder.paymentStatus === 'failed' || submittedOrder.paymentStatus === 'cancelled') && (
                <button
                  type="button"
                  onClick={handleRetryPayment}
                  disabled={retrying}
                  className="rozzor-glass-btn inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>{retrying ? 'Refreshing...' : 'Retry Payment'}</span>
                </button>
              )}
            </div>
          )}

          <div className="mt-6 space-y-2 rounded-2xl border border-charcoal bg-jet p-5 text-left text-sm">
            <div className="flex justify-between text-silver-light">
              <span>Subtotal</span>
              <span className="font-mono-tabular">{formatInr(submittedOrder.subtotalInr)}</span>
            </div>
            {submittedOrder.discountInr > 0 && (
              <div className="flex justify-between text-silver-bright">
                <span>Promotion discount</span>
                <span className="font-mono-tabular">-{formatInr(submittedOrder.discountInr)}</span>
              </div>
            )}
            {(submittedOrder.couponDiscountInr ?? 0) > 0 && (
              <div className="flex justify-between text-silver-bright">
                <span>Coupon ({submittedOrder.couponCode})</span>
                <span className="font-mono-tabular">-{formatInr(submittedOrder.couponDiscountInr ?? 0)}</span>
              </div>
            )}
            <div className="flex justify-between text-silver-light">
              <span>Shipping</span>
              <span className="font-mono-tabular">
                {(submittedOrder.shippingFeeInr ?? 0) === 0
                  ? 'Free'
                  : formatInr(submittedOrder.shippingFeeInr ?? 0)}
              </span>
            </div>
            <div className="flex justify-between border-t border-charcoal pt-2 font-semibold text-platinum">
              <span>Total payable</span>
              <span className="font-mono-tabular">{formatInr(submittedOrder.totalInr)}</span>
            </div>
          </div>

          {orderEmail && (
            <div className="rozzor-glass-surface rozzor-squircle-md mt-4 p-4 text-left text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-platinum">
                  Order Email ({orderEmail.status === 'dispatched' ? 'Dispatched' : 'Recorded'})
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
            Server-validated totals · Google Pay &amp; Cash on Delivery
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-semibold tracking-tight text-platinum sm:text-4xl">
            Cart &amp; Checkout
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
            {/* Left column: Items + Coupon */}
            <div className="space-y-6 lg:col-span-7">
              {freeShippingThreshold > 0 && (
                <div className="rozzor-glass-surface rozzor-squircle-md flex items-center gap-3 px-5 py-3.5 text-xs">
                  <Truck className="h-4 w-4 shrink-0 text-platinum" />
                  {amountToFreeShipping === 0 ? (
                    <span className="font-medium text-platinum">
                      Free shipping unlocked on this order.{' '}
                      {shippingConfig?.estimatedDeliveryNote && (
                        <span className="text-silver-muted">· {shippingConfig.estimatedDeliveryNote}</span>
                      )}
                    </span>
                  ) : (
                    <span className="text-silver-light">
                      Add <strong className="font-mono-tabular text-platinum">{formatInr(amountToFreeShipping)}</strong> more for free shipping
                      (flat {formatInr(shippingConfig?.shippingFeeInr ?? 99)} otherwise).
                    </span>
                  )}
                </div>
              )}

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

              {/* Coupon box */}
              <div className="editorial-card-surface rounded-3xl p-5 sm:p-6">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-silver">
                  <Tag className="h-3.5 w-3.5" />
                  <span>Promo / Coupon Code</span>
                </div>
                {appliedCoupon ? (
                  <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-silver/40 bg-charcoal px-4 py-3 text-xs">
                    <div>
                      <p className="font-mono-tabular font-bold text-platinum">
                        {appliedCoupon.code} applied (-{formatInr(appliedCoupon.discountInr)})
                      </p>
                      <p className="mt-0.5 text-silver-muted">{appliedCoupon.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAppliedCoupon(null);
                        setCouponInput('');
                      }}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-silver-muted hover:bg-jet hover:text-platinum cursor-pointer"
                      aria-label="Remove coupon"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => {
                        setCouponInput(e.target.value.toUpperCase());
                        setCouponError(null);
                      }}
                      placeholder="Enter coupon code (e.g. ROZZOR10)"
                      className="h-10 flex-1 rounded-lg border border-charcoal-light bg-jet px-3 font-mono-tabular text-sm uppercase text-platinum placeholder:normal-case placeholder:text-silver-dim focus:border-silver focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={validatingCoupon || !couponInput.trim()}
                      onClick={handleApplyCoupon}
                      className="rozzor-glass-btn rounded-lg px-5 py-2 text-xs font-semibold text-platinum disabled:opacity-45 cursor-pointer"
                    >
                      {validatingCoupon ? 'Checking...' : 'Apply Coupon'}
                    </button>
                  </div>
                )}
                {couponError && <p className="mt-2 text-xs text-silver-bright">{couponError}</p>}
              </div>
            </div>

            {/* Right column: Delivery + Payment + Place Order */}
            <form
              onSubmit={handleSubmit}
              className="editorial-card-surface space-y-5 rounded-3xl p-6 sm:p-7 lg:col-span-5"
            >
              <div>
                <h2 className="font-display text-xl font-semibold text-platinum">Place Order</h2>
                <p className="mt-1 text-xs leading-relaxed text-silver-muted">
                  All prices, coupon discounts, and shipping fees are recalculated on the server before your order is created.
                </p>
              </div>

              {error && (
                <div className="rounded-lg border border-silver/40 bg-charcoal px-3 py-2 text-xs text-platinum">
                  {error}
                </div>
              )}

              {/* Saved address picker */}
              {savedAddresses.length > 0 && (
                <div>
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-silver-light">
                    <MapPin className="h-3.5 w-3.5" />
                    <span>Saved Addresses</span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {savedAddresses.map((addr) => {
                      const active = selectedAddressId === addr.id;
                      return (
                        <button
                          key={addr.id}
                          type="button"
                          onClick={() => applySavedAddress(addr)}
                          className={`rounded-lg border px-3 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                            active
                              ? 'border-platinum bg-platinum text-jet font-semibold'
                              : 'border-charcoal-light bg-jet text-silver-light hover:border-silver'
                          }`}
                        >
                          {addr.label} · {addr.city}
                        </button>
                      );
                    })}
                  </div>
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
                  Delivery note (optional)
                </label>
                <input
                  id="cart-notes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g., preferred delivery window"
                  className="mt-1 h-10 w-full rounded-lg border border-charcoal-light bg-jet px-3 text-sm text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                />
              </div>

              {/* Payment method selection: Google Pay (phone-based) & COD ONLY */}
              <div className="border-t border-charcoal pt-4">
                <p className="mb-2.5 text-xs font-semibold uppercase tracking-[0.12em] text-silver">
                  Payment Method
                </p>
                <div className="space-y-2.5">
                  <label
                    className={`flex items-start gap-3 rounded-xl border p-3.5 transition-colors cursor-pointer ${
                      paymentMethod === 'cod'
                        ? 'border-platinum bg-charcoal'
                        : 'border-charcoal-light bg-jet hover:border-silver/60'
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="cod"
                      checked={paymentMethod === 'cod'}
                      onChange={() => setPaymentMethod('cod')}
                      className="mt-0.5 accent-white"
                    />
                    <Banknote className="mt-0.5 h-4 w-4 shrink-0 text-platinum" />
                    <div className="min-w-0 flex-1 text-xs">
                      <p className="font-semibold text-platinum">Cash on Delivery (COD)</p>
                      <p className="mt-0.5 text-silver-muted">
                        Pay in cash when your order arrives at your doorstep. Stock is reserved immediately.
                      </p>
                    </div>
                  </label>

                  <label
                    className={`flex items-start gap-3 rounded-xl border p-3.5 transition-colors ${
                      !gpayAvailable ? 'opacity-55 cursor-not-allowed' : 'cursor-pointer'
                    } ${
                      paymentMethod === 'gpay'
                        ? 'border-platinum bg-charcoal'
                        : 'border-charcoal-light bg-jet hover:border-silver/60'
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="gpay"
                      disabled={!gpayAvailable}
                      checked={paymentMethod === 'gpay'}
                      onChange={() => setPaymentMethod('gpay')}
                      className="mt-0.5 accent-white"
                    />
                    <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-platinum" />
                    <div className="min-w-0 flex-1 text-xs">
                      <p className="font-semibold text-platinum">Google Pay (Phone Number Transfer)</p>
                      {gpayAvailable ? (
                        <p className="mt-0.5 text-silver-muted">
                          Send the exact payable amount to the store&apos;s Google Pay number after placing your order, then submit your reference ID for verification.
                        </p>
                      ) : (
                        <p className="mt-0.5 text-silver-muted">
                          Temporarily unavailable — merchant Google Pay phone number is not configured yet. Please use Cash on Delivery.
                        </p>
                      )}
                    </div>
                  </label>
                </div>
              </div>

              {/* Totals summary */}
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
                {couponDiscountInr > 0 && (
                  <div className="flex items-center justify-between text-silver-bright">
                    <span>Coupon ({appliedCoupon?.code})</span>
                    <span className="font-mono-tabular">-{formatInr(couponDiscountInr)}</span>
                  </div>
                )}
                <div className="flex items-center justify-between text-silver-muted">
                  <span>Shipping</span>
                  <span className="font-mono-tabular">
                    {shippingFeeInr === 0 ? 'Free' : formatInr(shippingFeeInr)}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-charcoal pt-2 font-semibold text-platinum">
                  <span>Total payable</span>
                  <span className="font-mono-tabular text-lg">{formatInr(grandTotal)}</span>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-silver px-5 py-3 text-sm font-semibold text-jet transition-colors hover:bg-platinum disabled:opacity-50 cursor-pointer"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>
                    {submitting
                      ? 'Validating stock & placing order...'
                      : `Place Order · ${formatInr(grandTotal)}`}
                  </span>
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </main>
  );
}
