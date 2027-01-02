import { useMemo, useState } from 'react';
import { ArrowLeft, Eye, Heart, ShoppingCart, Trash2 } from 'lucide-react';
import { useRozzor } from '../context/RozzorContext.tsx';
import { CATEGORY_LABELS, formatInr, resolveEffectiveDiscount } from '../shared/types.ts';
import { AmbientBackdrop } from '../components/AmbientBackdrop.tsx';
import { SafeImage } from '../components/SafeImage.tsx';

export function WishlistPage() {
  const {
    wishlist,
    products,
    promotions,
    user,
    navigate,
    addToCart,
    removeFromWishlist,
    openQuickView,
    setCartDrawerOpen,
    showToast,
  } = useRozzor();

  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({});

  const savedProducts = useMemo(
    () => products.filter((p) => wishlist.includes(p.id)),
    [products, wishlist]
  );

  const inStockSavedCount = useMemo(
    () => savedProducts.filter((p) => p.stockQuantity > 0).length,
    [savedProducts]
  );

  const handleMoveToCart = (productId: string) => {
    const product = savedProducts.find((p) => p.id === productId);
    if (!product) return;
    const chosenVariantId = selectedVariants[product.id] ?? product.variants[0]?.id;
    const chosenVariant =
      product.variants.find((v) => v.id === chosenVariantId) ?? product.variants[0];
    const maxStock = chosenVariant ? chosenVariant.stockQuantity : product.stockQuantity;
    if (maxStock <= 0) {
      showToast(`${product.name} is currently out of stock.`, 'error');
      return;
    }
    addToCart(product.id, chosenVariant?.id, 1);
    removeFromWishlist(product.id);
    setCartDrawerOpen(true);
  };

  const handleMoveAllToCart = () => {
    let moved = 0;
    for (const product of savedProducts) {
      const chosenVariantId = selectedVariants[product.id] ?? product.variants[0]?.id;
      const chosenVariant =
        product.variants.find((v) => v.id === chosenVariantId) ?? product.variants[0];
      const maxStock = chosenVariant ? chosenVariant.stockQuantity : product.stockQuantity;
      if (maxStock > 0) {
        addToCart(product.id, chosenVariant?.id, 1);
        removeFromWishlist(product.id);
        moved += 1;
      }
    }
    if (moved > 0) {
      showToast(`Moved ${moved} ${moved === 1 ? 'item' : 'items'} to your cart.`, 'success');
      setCartDrawerOpen(true);
    } else {
      showToast('No in-stock wishlist items could be moved to cart.', 'error');
    }
  };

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

          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-silver">
                {user ? 'Synced to your ROZZOR account' : 'Saved on this device · Sign in to sync'}
              </p>
              <h1 className="mt-1.5 font-display text-3xl font-semibold tracking-tight text-platinum sm:text-4xl">
                Wishlist
              </h1>
              <p className="mt-1.5 text-sm text-silver-muted tabular-nums">
                {savedProducts.length}{' '}
                {savedProducts.length === 1 ? 'saved product' : 'saved products'}
                {!user && savedProducts.length > 0 && (
                  <>
                    {' · '}
                    <button
                      type="button"
                      onClick={() => navigate('/account')}
                      className="underline decoration-silver/60 underline-offset-2 hover:text-platinum cursor-pointer"
                    >
                      Sign in to save across devices
                    </button>
                  </>
                )}
              </p>
            </div>

            {savedProducts.length > 0 && inStockSavedCount > 0 && (
              <button
                type="button"
                onClick={handleMoveAllToCart}
                className="rozzor-glass-btn-solid rozzor-squircle-sm inline-flex min-h-[42px] items-center gap-2 px-5 py-2.5 text-xs font-semibold cursor-pointer"
              >
                <ShoppingCart className="h-4 w-4" />
                <span>Move All In-Stock to Cart ({inStockSavedCount})</span>
              </button>
            )}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {savedProducts.length === 0 ? (
          <div className="editorial-card-surface rozzor-squircle mx-auto mt-6 max-w-xl p-12 text-center sm:p-14">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-charcoal-light bg-charcoal-dark">
              <Heart className="h-7 w-7 text-silver" strokeWidth={1.6} />
            </div>
            <h2 className="mt-6 font-display text-2xl font-semibold text-platinum">
              Your wishlist is empty
            </h2>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-silver-muted">
              Tap the heart icon on any garment or textile bolt to bookmark it here for quick comparison and one-tap checkout.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => navigate('/catalog')}
                className="rozzor-glass-btn-solid rozzor-squircle-sm min-h-[44px] px-6 py-2.5 text-sm font-semibold cursor-pointer"
              >
                Explore Shop
              </button>
              <button
                type="button"
                onClick={() => navigate('/')}
                className="rozzor-glass-btn rozzor-squircle-sm min-h-[44px] px-5 py-2.5 text-sm font-medium cursor-pointer"
              >
                Back to Home
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {savedProducts.map((product) => {
              const selectedVariantId =
                selectedVariants[product.id] ?? product.variants[0]?.id ?? '';
              const activeVariant =
                product.variants.find((v) => v.id === selectedVariantId) ?? product.variants[0];
              const displayPrice = activeVariant ? activeVariant.priceInr : product.basePriceInr;
              const discount = resolveEffectiveDiscount(displayPrice, product, promotions);
              const availableStock = activeVariant
                ? activeVariant.stockQuantity
                : product.stockQuantity;
              const inStock = availableStock > 0;
              const lowStock = inStock && availableStock <= product.lowStockThreshold;

              return (
                <article
                  key={product.id}
                  className="editorial-card-surface rozzor-squircle group flex h-full flex-col overflow-hidden transition-all duration-300 hover:-translate-y-0.5 hover:border-silver/50"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-charcoal">
                    <button
                      type="button"
                      onClick={() => navigate(`/product/${product.slug}`)}
                      className="block h-full w-full cursor-pointer"
                      aria-label={`View ${product.name}`}
                    >
                      <SafeImage
                        src={product.images[0] ?? ''}
                        alt={product.name}
                        className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                      />
                    </button>

                    {discount && (
                      <span className="rozzor-garment-tag rozzor-squircle-xs absolute left-3 top-3 px-2.5 py-1 font-mono-tabular text-[10px] font-bold">
                        {discount.discountPercent}% OFF
                      </span>
                    )}

                    <div className="absolute right-3 top-3 flex flex-col gap-2">
                      <button
                        type="button"
                        onClick={() => removeFromWishlist(product.id)}
                        className="rozzor-glass-btn-solid rozzor-squircle-xs inline-flex h-9 w-9 items-center justify-center shadow-sm transition-transform hover:scale-105 cursor-pointer"
                        aria-label={`Remove ${product.name} from wishlist`}
                        title="Remove from wishlist"
                      >
                        <Heart className="h-4 w-4 fill-current" strokeWidth={1.75} />
                      </button>
                      <button
                        type="button"
                        onClick={() => openQuickView(product)}
                        className="rozzor-glass-btn rozzor-squircle-xs inline-flex h-9 w-9 items-center justify-center shadow-sm transition-transform hover:scale-105 cursor-pointer"
                        aria-label={`Quick view ${product.name}`}
                        title="Quick view"
                      >
                        <Eye className="h-4 w-4" strokeWidth={1.75} />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col p-4 sm:p-5">
                    <p className="truncate text-[11px] text-silver-muted">
                      <span className="font-medium text-silver">
                        {CATEGORY_LABELS[product.categorySlug] ?? product.categorySlug}
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span>{product.subcategory}</span>
                    </p>

                    <button
                      type="button"
                      onClick={() => navigate(`/product/${product.slug}`)}
                      className="mt-1.5 line-clamp-2 text-left text-base font-semibold leading-snug text-platinum transition-colors hover:text-silver cursor-pointer"
                    >
                      {product.name}
                    </button>

                    <div className="mt-3 flex items-baseline justify-between gap-2">
                      <div className="flex items-baseline gap-2">
                        <span className="font-mono-tabular text-lg font-semibold text-platinum">
                          {formatInr(discount ? discount.discountedPriceInr : displayPrice)}
                        </span>
                        {discount && (
                          <span className="font-mono-tabular text-xs text-silver-muted line-through">
                            {formatInr(discount.originalPriceInr)}
                          </span>
                        )}
                      </div>
                      <span className="text-xs font-medium text-silver-soft">
                        {!inStock
                          ? 'Out of stock'
                          : lowStock
                            ? `${availableStock} left`
                            : 'In stock'}
                      </span>
                    </div>

                    {product.variants.length > 1 && (
                      <div className="mt-3">
                        <label
                          htmlFor={`wish-variant-${product.id}`}
                          className="sr-only"
                        >
                          Select variant for {product.name}
                        </label>
                        <select
                          id={`wish-variant-${product.id}`}
                          value={selectedVariantId}
                          onChange={(e) =>
                            setSelectedVariants((prev) => ({
                              ...prev,
                              [product.id]: e.target.value,
                            }))
                          }
                          className="h-9 w-full rounded-lg border border-charcoal-light bg-jet px-2.5 text-xs font-medium text-platinum focus:border-silver focus:outline-none cursor-pointer"
                        >
                          {product.variants.map((variant) => (
                            <option key={variant.id} value={variant.id}>
                              {variant.label} ({variant.stockQuantity > 0 ? `${variant.stockQuantity} in stock` : 'Out of stock'})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="mt-auto flex items-center gap-2 pt-4">
                      <button
                        type="button"
                        disabled={!inStock}
                        onClick={() => handleMoveToCart(product.id)}
                        className="rozzor-glass-btn-solid rozzor-squircle-sm inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
                      >
                        <ShoppingCart className="h-3.5 w-3.5" />
                        <span>{inStock ? 'Move to Cart' : 'Unavailable'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => removeFromWishlist(product.id)}
                        className="rozzor-glass-btn rozzor-squircle-sm inline-flex h-[40px] w-[40px] shrink-0 items-center justify-center cursor-pointer"
                        aria-label={`Remove ${product.name}`}
                        title="Remove from wishlist"
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
