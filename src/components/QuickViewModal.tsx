import { useEffect, useState } from 'react';
import { ArrowRight, Heart, Minus, Plus, ShoppingCart, X } from 'lucide-react';
import { useRozzor } from '../context/RozzorContext.tsx';
import { CATEGORY_LABELS, formatInr, resolveProductDiscount } from '../shared/types.ts';
import { SafeImage } from './SafeImage.tsx';

export function QuickViewModal() {
  const {
    quickViewProduct,
    closeQuickView,
    promotions,
    addToCart,
    toggleWishlist,
    isWishlisted,
    setCartDrawerOpen,
    navigate,
  } = useRozzor();

  const [selectedImage, setSelectedImage] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState('');
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (!quickViewProduct) return;
    setSelectedImage(0);
    setQuantity(1);
    setSelectedVariantId(quickViewProduct.variants[0]?.id ?? '');
  }, [quickViewProduct]);

  useEffect(() => {
    if (!quickViewProduct) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeQuickView();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [quickViewProduct, closeQuickView]);

  if (!quickViewProduct) return null;

  const variant =
    quickViewProduct.variants.find((v) => v.id === selectedVariantId) ??
    quickViewProduct.variants[0];
  const basePrice = variant ? variant.priceInr : quickViewProduct.basePriceInr;
  const discount = resolveProductDiscount(basePrice, quickViewProduct.categorySlug, promotions);
  const availableStock = variant
    ? Math.max(0, variant.stockQuantity - (variant.reservedQuantity ?? 0))
    : quickViewProduct.stockQuantity;
  const saved = isWishlisted(quickViewProduct.id);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Quick view: ${quickViewProduct.name}`}
    >
      <button
        type="button"
        onClick={closeQuickView}
        className="fixed inset-0 bg-jet-deep/80 backdrop-blur-[3px] transition-opacity cursor-pointer"
        aria-label="Close quick view"
      />

      <div className="rozzor-modal-in rozzor-glass-surface rozzor-squircle relative z-10 grid max-h-[90vh] w-full max-w-4xl overflow-y-auto shadow-[0_32px_80px_-24px_rgba(0,0,0,0.9)] md:grid-cols-12">
        <button
          type="button"
          onClick={closeQuickView}
          className="rozzor-glass-btn absolute right-4 top-4 z-20 inline-flex h-10 w-10 items-center justify-center rounded-full shadow-sm cursor-pointer"
          aria-label="Close modal"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Image side */}
        <div className="space-y-3 bg-jet p-5 md:col-span-6">
          <div className="rozzor-squircle-md relative aspect-[4/3] overflow-hidden border border-charcoal bg-charcoal-dark">
            <SafeImage
              src={quickViewProduct.images[selectedImage] ?? quickViewProduct.images[0] ?? ''}
              alt={quickViewProduct.name}
              className="h-full w-full object-cover"
            />
            {discount && (
              <span className="rozzor-squircle-xs absolute left-3 top-3 bg-silver px-3 py-1 text-xs font-semibold text-jet shadow-sm">
                {discount.promotion.badgeText}
              </span>
            )}
          </div>

          {quickViewProduct.images.length > 1 && (
            <div className="flex gap-2.5 overflow-x-auto pb-1">
              {quickViewProduct.images.map((img, i) => (
                <button
                  key={`${quickViewProduct.id}-qv-${i}`}
                  type="button"
                  onClick={() => setSelectedImage(i)}
                  className={`h-16 w-20 shrink-0 overflow-hidden rounded-lg border cursor-pointer ${
                    i === selectedImage ? 'border-silver ring-2 ring-silver/30' : 'border-charcoal opacity-75 hover:opacity-100'
                  }`}
                >
                  <SafeImage src={img} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Details side */}
        <div className="flex flex-col p-6 md:col-span-6">
          <p className="text-xs text-silver-muted">
            {CATEGORY_LABELS[quickViewProduct.categorySlug]} · {quickViewProduct.subcategory}
          </p>
          <h2 className="mt-1.5 font-display text-2xl font-semibold text-platinum">
            {quickViewProduct.name}
          </h2>

          <div className="mt-3 flex flex-wrap items-baseline gap-2.5">
            <span className="font-mono-tabular text-2xl font-semibold text-platinum">
              {formatInr(discount ? discount.discountedPriceInr : basePrice)}
            </span>
            {discount && (
              <span className="font-mono-tabular text-sm text-silver-muted line-through">
                {formatInr(discount.originalPriceInr)}
              </span>
            )}
            <span className="text-xs text-silver-muted">{quickViewProduct.unitLabel}</span>
          </div>

          <p className="mt-3 text-sm leading-relaxed text-silver-bright">
            {quickViewProduct.description}
          </p>

          {quickViewProduct.variants.length > 0 && (
            <div className="mt-5">
              <p className="text-xs font-semibold text-platinum">Select Variant</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {quickViewProduct.variants.map((v) => {
                  const active = v.id === variant?.id;
                  const vAvail = Math.max(0, v.stockQuantity - (v.reservedQuantity ?? 0));
                  return (
                    <button
                      key={v.id}
                      type="button"
                      disabled={vAvail <= 0}
                      onClick={() => setSelectedVariantId(v.id)}
                      className={`rozzor-squircle-xs inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${
                        active ? 'rozzor-glass-btn-solid' : 'rozzor-glass-btn'
                      }`}
                    >
                      <span
                        className="h-3 w-3 rounded-full border border-silver/30"
                        style={{ backgroundColor: v.colorHex }}
                      />
                      <span>{v.label}{vAvail <= 0 ? ' (Out)' : ''}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-5 flex items-center justify-between border-t border-charcoal pt-4">
            <span className="text-xs text-silver-muted tabular-nums">
              {availableStock > 0 ? `${availableStock} available` : 'Out of stock'}
            </span>
            <div className="rozzor-squircle-xs inline-flex items-center border border-charcoal-light bg-jet">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="inline-flex h-8 w-8 items-center justify-center text-silver-light hover:bg-charcoal cursor-pointer"
                aria-label="Decrease quantity"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="w-8 text-center text-xs font-medium tabular-nums text-platinum">{quantity}</span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(Math.max(1, availableStock), q + 1))}
                className="inline-flex h-8 w-8 items-center justify-center text-silver-light hover:bg-charcoal cursor-pointer"
                aria-label="Increase quantity"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="mt-5 flex gap-2.5">
            <button
              type="button"
              disabled={availableStock <= 0}
              onClick={() => {
                addToCart(quickViewProduct.id, variant?.id, quantity);
                closeQuickView();
                setCartDrawerOpen(true);
              }}
              className="rozzor-glass-btn-solid rozzor-squircle-sm inline-flex flex-1 items-center justify-center gap-2 px-5 py-3 text-sm font-semibold disabled:opacity-45 cursor-pointer"
            >
              <ShoppingCart className="h-4 w-4" />
              <span>Add to Cart</span>
            </button>
            <button
              type="button"
              onClick={() => toggleWishlist(quickViewProduct.id)}
              className="rozzor-glass-btn rozzor-squircle-sm inline-flex items-center justify-center px-4 py-3 cursor-pointer"
              aria-label="Toggle wishlist"
            >
              <Heart className={`h-4 w-4 ${saved ? 'fill-silver text-silver' : ''}`} />
            </button>
          </div>

          <button
            type="button"
            onClick={() => navigate(`/product/${quickViewProduct.slug}`)}
            className="mt-4 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-silver hover:text-platinum cursor-pointer"
          >
            <span>Open full specifications</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
