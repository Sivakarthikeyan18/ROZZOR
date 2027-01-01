import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Heart, Minus, Plus, ShoppingBag } from 'lucide-react';
import { useRozzor } from '../context/RozzorContext.tsx';
import { CATEGORY_LABELS, formatInr, resolveProductDiscount } from '../shared/types.ts';
import { SafeImage } from '../components/SafeImage.tsx';
import { ProductCarousel } from '../components/ProductCarousel.tsx';
import { AmbientBackdrop } from '../components/AmbientBackdrop.tsx';
import { FabricCalculator } from '../components/FabricCalculator.tsx';

interface ProductDetailPageProps {
  slug: string;
}

export function ProductDetailPage({ slug }: ProductDetailPageProps) {
  const {
    products,
    promotions,
    storeLoading,
    navigate,
    addToCart,
    toggleWishlist,
    isWishlisted,
    setCartDrawerOpen,
  } = useRozzor();

  const product = useMemo(() => products.find((p) => p.slug === slug), [products, slug]);
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    setSelectedImageIdx(0);
    setQuantity(1);
    setSelectedVariantId(product?.variants[0]?.id ?? '');
  }, [product?.id]);

  if (storeLoading) {
    return (
      <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-2">
          <div className="rozzor-skeleton aspect-[4/3] rounded-3xl" />
          <div className="space-y-4 pt-2">
            <div className="rozzor-skeleton h-8 w-2/3 rounded-xl" />
            <div className="rozzor-skeleton h-6 w-1/4 rounded-lg" />
            <div className="rozzor-skeleton h-32 w-full rounded-2xl" />
          </div>
        </div>
      </main>
    );
  }

  if (!product) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="font-display text-3xl font-semibold text-platinum">Product not found</h1>
        <p className="mt-2 text-sm text-silver-muted">
          This item may have been archived or moved.
        </p>
        <button
          type="button"
          onClick={() => navigate('/catalog')}
          className="mt-6 rounded-lg bg-silver px-5 py-2.5 text-sm font-medium text-jet hover:bg-platinum cursor-pointer"
        >
          Back to Catalogue
        </button>
      </main>
    );
  }

  const activeVariant =
    product.variants.find((v) => v.id === selectedVariantId) ?? product.variants[0];
  const displayPrice = activeVariant ? activeVariant.priceInr : product.basePriceInr;
  const discount = resolveProductDiscount(displayPrice, product.categorySlug, promotions);
  const availableStock = activeVariant ? activeVariant.stockQuantity : product.stockQuantity;
  const saved = isWishlisted(product.id);
  const related = products.filter(
    (p) => p.categorySlug === product.categorySlug && p.id !== product.id
  );

  const handleAdd = (openDrawer = false) => {
    addToCart(product.id, activeVariant?.id, quantity);
    if (openDrawer) setCartDrawerOpen(true);
  };

  return (
    <main className="relative overflow-x-clip pb-20 pt-6">
      <div className="relative">
        <AmbientBackdrop variant="subtle" />
        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-silver-muted">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="inline-flex items-center gap-1.5 transition-colors hover:text-platinum cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Storefront</span>
            </button>
            <span className="text-charcoal-edge" aria-hidden="true">/</span>
            <button
              type="button"
              onClick={() => navigate(`/catalog?category=${product.categorySlug}`)}
              className="transition-colors hover:text-platinum cursor-pointer"
            >
              {CATEGORY_LABELS[product.categorySlug]}
            </button>
          </div>

          <div className="mt-6 grid items-start gap-10 lg:grid-cols-12">
            {/* Left: Multi-Image Gallery */}
            <div className="space-y-4 lg:col-span-7 lg:sticky lg:top-24">
              <div className="editorial-card-surface group aspect-[4/3] overflow-hidden rounded-3xl">
                <SafeImage
                  src={product.images[selectedImageIdx] ?? product.images[0] ?? ''}
                  alt={product.name}
                  className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                />
              </div>

            {product.images.length > 1 && (
              <div className="grid grid-cols-4 gap-3 sm:grid-cols-5">
                {product.images.map((img, idx) => (
                  <button
                    key={`${product.id}-img-${idx}`}
                    type="button"
                    onClick={() => setSelectedImageIdx(idx)}
                    className={`aspect-[4/3] overflow-hidden rounded-lg border transition-all cursor-pointer ${
                      idx === selectedImageIdx
                        ? 'border-silver ring-2 ring-silver/35'
                        : 'border-charcoal-light opacity-75 hover:opacity-100'
                    }`}
                    aria-label={`Preview image ${idx + 1}`}
                  >
                    <SafeImage
                      src={img}
                      alt={`${product.name} view ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right: Contiguous Purchase Module */}
          <div className="editorial-card-surface space-y-6 rounded-3xl p-6 sm:p-8 lg:col-span-5">
            <div>
              <p className="text-xs text-silver-muted">
                {CATEGORY_LABELS[product.categorySlug]}
                <span aria-hidden="true"> · </span>
                {product.subcategory}
                <span aria-hidden="true"> · </span>
                <span className="font-mono-tabular">{product.sku}</span>
              </p>
              <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-platinum">
                {product.name}
              </h1>

              <div className="mt-4 flex flex-wrap items-baseline gap-3">
                <span className="font-mono-tabular text-2xl font-semibold text-platinum">
                  {formatInr(discount ? discount.discountedPriceInr : displayPrice)}
                </span>
                {discount && (
                  <>
                    <span className="font-mono-tabular text-sm text-silver-dim line-through">
                      {formatInr(discount.originalPriceInr)}
                    </span>
                    <span className="rounded-md bg-silver px-2 py-0.5 text-xs font-semibold text-jet">
                      {discount.discountPercent}% OFF
                    </span>
                  </>
                )}
                <span className="text-xs text-silver-muted">{product.unitLabel}</span>
              </div>

              <p className="mt-2 text-xs text-silver">
                Placeholder demonstration product — pricing, trade unit, and stock pending confirmation.
              </p>
            </div>

            <p className="text-sm leading-relaxed text-silver-soft">{product.description}</p>

            {/* Variant Selector */}
            {product.variants.length > 0 && (
              <div className="border-t border-charcoal pt-5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-platinum">Available Variants</span>
                  <span className="text-silver-muted">
                    {activeVariant?.fabricDetail}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {product.variants.map((variant) => {
                    const active = variant.id === activeVariant?.id;
                    return (
                      <button
                        key={variant.id}
                        type="button"
                        onClick={() => setSelectedVariantId(variant.id)}
                        className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? 'border-silver bg-silver text-jet'
                            : 'border-charcoal-light bg-jet text-silver-light hover:bg-charcoal'
                        }`}
                      >
                        <span
                          className="h-3 w-3 rounded-full border border-silver/40"
                          style={{ backgroundColor: variant.colorHex }}
                          aria-hidden="true"
                        />
                        <span>{variant.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Availability & Quantity */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-charcoal pt-5">
              <div>
                <p className="text-xs font-medium text-silver-muted">Availability (placeholder)</p>
                <p className="mt-0.5 text-sm font-semibold text-platinum tabular-nums">
                  {availableStock > 0
                    ? `${availableStock} units available`
                    : 'Currently out of stock'}
                </p>
              </div>

              <div className="inline-flex items-center rounded-lg border border-charcoal-light bg-jet">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="inline-flex h-10 w-10 items-center justify-center text-silver-light hover:bg-charcoal cursor-pointer"
                  aria-label="Decrease quantity"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-10 text-center text-sm font-medium tabular-nums text-platinum">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(Math.max(1, availableStock), q + 1))}
                  className="inline-flex h-10 w-10 items-center justify-center text-silver-light hover:bg-charcoal cursor-pointer"
                  aria-label="Increase quantity"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Primary Actions */}
            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                disabled={availableStock <= 0}
                onClick={() => handleAdd(true)}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-silver px-5 py-3 text-sm font-semibold text-jet transition-colors hover:bg-platinum disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
              >
                <ShoppingBag className="h-4 w-4" />
                <span>Add to Cart</span>
              </button>
              <button
                type="button"
                onClick={() => toggleWishlist(product.id)}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-charcoal-edge px-4 py-3 text-sm font-medium text-silver-light transition-colors hover:bg-charcoal cursor-pointer"
              >
                <Heart
                  className={`h-4 w-4 ${saved ? 'fill-silver text-silver' : ''}`}
                />
                <span>{saved ? 'Saved' : 'Wishlist'}</span>
              </button>
            </div>

            {/* Specifications Table */}
            <div className="border-t border-charcoal pt-5">
              <h2 className="text-sm font-semibold text-platinum">Product Specifications</h2>
              <dl className="mt-3 divide-y divide-charcoal text-sm">
                {product.specifications.map((spec) => (
                  <div key={spec.label} className="flex justify-between gap-4 py-2.5">
                    <dt className="text-silver-muted">{spec.label}</dt>
                    <dd className="text-right font-medium text-platinum">{spec.value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="border-t border-charcoal pt-6">
              <FabricCalculator
                variants={product.variants}
                basePriceInr={product.basePriceInr}
                unitLabel={product.unitLabel}
              />
            </div>
          </div>
        </div>
        </div>
      </div>

      {related.length > 0 && (
        <div className="mt-16">
          <ProductCarousel
            title="More in this category"
            subtitle={`Explore additional placeholder items from ${CATEGORY_LABELS[product.categorySlug]}.`}
            products={related}
            onViewAll={() => navigate(`/catalog?category=${product.categorySlug}`)}
          />
        </div>
      )}

      {/* Sticky mobile purchase bar */}
      <div className="fixed bottom-0 left-0 right-0 z-30 flex items-center justify-between gap-4 border-t border-charcoal bg-jet/95 px-4 py-3 backdrop-blur-sm lg:hidden">
        <div>
          <p className="text-[11px] text-silver-muted truncate max-w-[160px]">{product.name}</p>
          <p className="font-mono-tabular text-base font-semibold text-platinum">
            {formatInr(discount ? discount.discountedPriceInr : displayPrice)}
          </p>
        </div>
        <button
          type="button"
          disabled={availableStock <= 0}
          onClick={() => handleAdd(true)}
          className="rounded-lg bg-silver px-5 py-2.5 text-sm font-semibold text-jet hover:bg-platinum cursor-pointer disabled:opacity-45"
        >
          Add to Cart
        </button>
      </div>
    </main>
  );
}
