import { Minus, Plus, Trash2, X } from 'lucide-react';
import { useRozzor } from '../context/RozzorContext.tsx';
import { computeShippingFee, formatInr } from '../shared/types.ts';
import { SafeImage } from './SafeImage.tsx';

export function CartDrawer() {
  const {
    cart,
    products,
    cartDrawerOpen,
    setCartDrawerOpen,
    cartSubtotal,
    cartDiscountTotal,
    cartTotal,
    shippingConfig,
    updateCartQuantity,
    removeFromCart,
    navigate,
  } = useRozzor();

  if (!cartDrawerOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Shopping cart">
      <button
        type="button"
        className="fixed inset-0 bg-jet-deep/75 backdrop-blur-[2px] transition-opacity cursor-pointer"
        onClick={() => setCartDrawerOpen(false)}
        aria-label="Close cart backdrop"
      />

      <aside className="rozzor-drawer-in rozzor-glass-surface relative z-10 flex h-full w-full max-w-md flex-col border-l border-charcoal shadow-[0_24px_60px_-16px_rgba(0,0,0,0.85)]">
        <div className="flex items-center justify-between border-b border-charcoal px-6 py-4">
          <h2 className="font-display text-xl font-semibold text-platinum">Your Cart</h2>
          <button
            type="button"
            onClick={() => setCartDrawerOpen(false)}
            className="rozzor-glass-btn inline-flex h-10 w-10 items-center justify-center rounded-full cursor-pointer"
            aria-label="Close cart"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {cart.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <p className="text-base font-medium text-platinum">Your cart is currently empty</p>
              <p className="mt-2 max-w-xs text-sm text-silver-muted">
                Browse tailored men’s shirting, combed cotton fabrics, readymade shirts &amp; kurtas, and suiting sets.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCartDrawerOpen(false);
                  navigate('/catalog');
                }}
                className="rozzor-glass-btn-solid mt-6 rounded-xl px-5 py-2.5 text-sm font-semibold cursor-pointer"
              >
                Explore Catalogue
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-charcoal">
              {cart.map((item) => {
                const product = products.find((p) => p.id === item.productId);
                if (!product) return null;
                const variant =
                  product.variants.find((v) => v.id === item.variantId) ?? product.variants[0];
                const unitPrice = variant ? variant.priceInr : product.basePriceInr;

                return (
                  <li key={item.id} className="flex gap-4 py-4">
                    <button
                      type="button"
                      onClick={() => {
                        setCartDrawerOpen(false);
                        navigate(`/product/${product.slug}`);
                      }}
                      className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-charcoal bg-charcoal-dark cursor-pointer"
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
                        onClick={() => {
                          setCartDrawerOpen(false);
                          navigate(`/product/${product.slug}`);
                        }}
                        className="block truncate text-left text-sm font-semibold text-platinum hover:underline cursor-pointer"
                      >
                        {product.name}
                      </button>
                      <p className="mt-0.5 text-xs text-silver-muted">
                        {variant ? variant.label : 'Standard'}
                      </p>
                      <p className="mt-1 font-mono-tabular text-sm font-medium text-silver-light">
                        {formatInr(unitPrice)}
                      </p>

                      <div className="mt-2.5 flex items-center justify-between">
                        <div className="inline-flex items-center rounded-lg border border-charcoal-light bg-charcoal-dark">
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
          )}
        </div>

        {cart.length > 0 && (() => {
          const shippingFee = computeShippingFee(cartTotal, shippingConfig);
          return (
            <div className="space-y-1.5 border-t border-charcoal bg-charcoal-dark px-6 py-5">
              <div className="flex items-center justify-between text-sm text-silver-muted">
                <span>Subtotal</span>
                <span className="font-mono-tabular text-silver-light">{formatInr(cartSubtotal)}</span>
              </div>
              {cartDiscountTotal > 0 && (
                <div className="flex items-center justify-between text-xs font-medium text-silver">
                  <span>Approved promotion</span>
                  <span className="font-mono-tabular">-{formatInr(cartDiscountTotal)}</span>
                </div>
              )}
              <div className="flex items-center justify-between text-xs text-silver-muted">
                <span>Shipping</span>
                <span className="font-mono-tabular text-silver-light">
                  {shippingFee === 0 ? 'Free' : formatInr(shippingFee)}
                </span>
              </div>
              <div className="flex items-center justify-between pt-1 text-sm font-semibold text-platinum">
                <span>Estimated total</span>
                <span className="font-mono-tabular text-lg">{formatInr(cartTotal + shippingFee)}</span>
              </div>
              <p className="pt-1 text-xs text-silver-muted">
                Coupons, Google Pay &amp; Cash on Delivery are completed at checkout.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCartDrawerOpen(false);
                  navigate('/cart');
                }}
                className="rozzor-glass-btn-solid mt-3 w-full rounded-xl px-5 py-3 text-sm font-semibold cursor-pointer"
              >
                Review Cart &amp; Place Order
              </button>
            </div>
          );
        })()}
      </aside>
    </div>
  );
}
