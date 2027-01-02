import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ArrowLeft, Heart, Minus, Plus, ShoppingCart, Star, CheckCircle2 } from 'lucide-react';
import { useRozzor } from '../context/RozzorContext.tsx';
import { rozzorApi } from '../services/api.ts';
import {
  CATEGORY_LABELS,
  formatInr,
  resolveEffectiveDiscount,
  type ProductReview,
} from '../shared/types.ts';
import { SafeImage } from '../components/SafeImage.tsx';
import { ProductCarousel } from '../components/ProductCarousel.tsx';
import { AmbientBackdrop } from '../components/AmbientBackdrop.tsx';
import { FabricCalculator } from '../components/FabricCalculator.tsx';
import { applySeoMeta } from '../lib/seo.ts';

interface ProductDetailPageProps {
  slug: string;
}

export function ProductDetailPage({ slug }: ProductDetailPageProps) {
  const {
    products,
    promotions,
    user,
    storeLoading,
    navigate,
    addToCart,
    toggleWishlist,
    isWishlisted,
    setCartDrawerOpen,
    trackProductView,
    showToast,
  } = useRozzor();

  const product = useMemo(() => products.find((p) => p.slug === slug), [products, slug]);
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [quantity, setQuantity] = useState(1);

  // Reviews
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [avgRating, setAvgRating] = useState(0);
  const [reviewCount, setReviewCount] = useState(0);
  const [newRating, setNewRating] = useState(5);
  const [newTitle, setNewTitle] = useState('');
  const [newComment, setNewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    setSelectedImageIdx(0);
    setQuantity(1);
    if (!product) return;
    const firstInStock = product.variants.find(
      (v) => v.stockQuantity - (v.reservedQuantity ?? 0) > 0
    );
    setSelectedVariantId(firstInStock?.id ?? product.variants[0]?.id ?? '');
    trackProductView(product.id);

    rozzorApi
      .getProductReviews(product.slug)
      .then((res) => {
        setReviews(res.reviews);
        setAvgRating(res.averageRating);
        setReviewCount(res.count);
      })
      .catch(() => {
        setReviews([]);
        setAvgRating(0);
        setReviewCount(0);
      });
  }, [product?.id]);

  useEffect(() => {
    if (!product) return;
    const price = product.discountPriceInr ?? product.basePriceInr;
    applySeoMeta({
      title: `${product.name} — ROZZOR`,
      description: product.description.slice(0, 155),
      image: product.images[0] ?? undefined,
      type: 'product',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: product.name,
        sku: product.sku,
        description: product.description,
        image: product.images,
        brand: { '@type': 'Brand', name: 'ROZZOR' },
        offers: {
          '@type': 'Offer',
          priceCurrency: 'INR',
          price,
          availability:
            product.stockQuantity > 0
              ? 'https://schema.org/InStock'
              : 'https://schema.org/OutOfStock',
        },
        ...(reviewCount > 0
          ? {
              aggregateRating: {
                '@type': 'AggregateRating',
                ratingValue: avgRating,
                reviewCount,
              },
            }
          : {}),
      },
    });
  }, [product, avgRating, reviewCount]);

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
  const discount = resolveEffectiveDiscount(displayPrice, product, promotions);
  const availableStock = activeVariant
    ? Math.max(0, activeVariant.stockQuantity - (activeVariant.reservedQuantity ?? 0))
    : product.stockQuantity;
  const saved = isWishlisted(product.id);
  const related = products.filter(
    (p) => p.categorySlug === product.categorySlug && p.id !== product.id
  );

  const handleAdd = (openDrawer = false) => {
    if (availableStock <= 0) return;
    addToCart(product.id, activeVariant?.id, quantity);
    if (openDrawer) setCartDrawerOpen(true);
  };

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !newComment.trim() || submittingReview) return;
    setSubmittingReview(true);
    try {
      const res = await rozzorApi.submitProductReview(product.id, {
        rating: newRating,
        title: newTitle.trim() || undefined,
        comment: newComment.trim(),
      });
      setReviews((prev) => [res.review, ...prev]);
      setNewTitle('');
      setNewComment('');
      setNewRating(5);
      showToast('Review submitted. Thank you for your feedback!', 'success');
      rozzorApi
        .getProductReviews(product.slug)
        .then((r) => {
          setReviews(r.reviews);
          setAvgRating(r.averageRating);
          setReviewCount(r.count);
        })
        .catch(() => {});
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not submit review.', 'error');
    } finally {
      setSubmittingReview(false);
    }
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
              <div className="editorial-card-surface rozzor-squircle group aspect-[4/3] overflow-hidden">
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
                      className={`rozzor-squircle-xs aspect-[4/3] overflow-hidden border transition-all cursor-pointer ${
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
            <div className="editorial-card-surface rozzor-squircle space-y-6 p-6 sm:p-8 lg:col-span-5">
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

                {reviewCount > 0 && (
                  <a
                    href="#reviews-section"
                    className="mt-2 inline-flex items-center gap-1.5 text-xs text-silver-light hover:text-platinum"
                  >
                    <Star className="h-3.5 w-3.5 fill-platinum text-platinum" />
                    <span className="font-mono-tabular font-semibold">{avgRating.toFixed(1)}</span>
                    <span className="text-silver-muted">
                      ({reviewCount} {reviewCount === 1 ? 'review' : 'reviews'})
                    </span>
                  </a>
                )}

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

                <p className="mt-2 text-xs text-silver-muted">
                  Live stock checked directly against our Tirunelveli showroom floor.
                </p>
              </div>

              <p className="text-sm leading-relaxed text-silver-soft">{product.description}</p>

              {/* Variant Selector */}
              {product.variants.length > 0 && (
                <div className="border-t border-charcoal pt-5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-platinum">Available Variants</span>
                    <span className="text-silver-muted">{activeVariant?.fabricDetail}</span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {product.variants.map((variant) => {
                      const active = variant.id === activeVariant?.id;
                      const vAvail = Math.max(0, variant.stockQuantity - (variant.reservedQuantity ?? 0));
                      const out = vAvail <= 0;
                      return (
                        <button
                          key={variant.id}
                          type="button"
                          disabled={out}
                          onClick={() => {
                            setSelectedVariantId(variant.id);
                            setQuantity(1);
                          }}
                          className={`rozzor-squircle-xs inline-flex items-center gap-2 border px-3 py-2 text-xs font-medium transition-colors ${
                            out
                              ? 'cursor-not-allowed border-charcoal bg-jet text-silver-dim line-through opacity-50'
                              : active
                                ? 'cursor-pointer border-silver bg-silver text-jet'
                                : 'cursor-pointer border-charcoal-light bg-jet text-silver-light hover:bg-charcoal'
                          }`}
                        >
                          <span
                            className="h-3 w-3 rounded-full border border-silver/40"
                            style={{ backgroundColor: variant.colorHex }}
                            aria-hidden="true"
                          />
                          <span>
                            {variant.label}
                            {out ? ' (Out)' : ''}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Availability & Quantity */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-charcoal pt-5">
                <div>
                  <p className="text-xs font-medium text-silver-muted">Available Stock</p>
                  <p className="mt-0.5 text-sm font-semibold text-platinum tabular-nums">
                    {availableStock > 0
                      ? `${availableStock} units available`
                      : 'Currently out of stock'}
                  </p>
                </div>

                <div className="rozzor-squircle-xs inline-flex items-center border border-charcoal-light bg-jet">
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
                  className="rozzor-glass-btn-solid rozzor-squircle-sm inline-flex flex-1 items-center justify-center gap-2 px-5 py-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
                >
                  <ShoppingCart className="h-4 w-4" />
                  <span>{availableStock > 0 ? 'Add to Cart' : 'Out of Stock'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleWishlist(product.id)}
                  aria-pressed={saved}
                  className={`rozzor-squircle-sm inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium transition-colors cursor-pointer ${
                    saved ? 'rozzor-glass-btn-solid' : 'rozzor-glass-btn'
                  }`}
                >
                  <Heart
                    className={`h-4 w-4 ${saved ? 'fill-current' : ''}`}
                    strokeWidth={1.85}
                  />
                  <span>{saved ? 'Saved in Wishlist' : 'Add to Wishlist'}</span>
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

          {/* Customer Reviews & Ratings */}
          <section id="reviews-section" className="mt-16 border-t border-charcoal pt-12">
            <div className="grid gap-10 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <h2 className="font-display text-2xl font-semibold text-platinum">
                  Customer Reviews
                </h2>
                <div className="mt-3 flex items-baseline gap-3">
                  <span className="font-mono-tabular text-4xl font-bold text-platinum">
                    {reviewCount > 0 ? avgRating.toFixed(1) : '—'}
                  </span>
                  <span className="text-xs text-silver-muted">
                    {reviewCount > 0
                      ? `Based on ${reviewCount} approved ${reviewCount === 1 ? 'review' : 'reviews'}`
                      : 'No reviews yet — be the first to review this item.'}
                  </span>
                </div>

                {user ? (
                  <form
                    onSubmit={handleReviewSubmit}
                    className="editorial-card-surface rozzor-squircle mt-6 space-y-3 p-5"
                  >
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-silver">
                      Write a Review
                    </p>
                    <div className="flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setNewRating(star)}
                          className="cursor-pointer p-0.5"
                          aria-label={`Rate ${star} star${star > 1 ? 's' : ''}`}
                        >
                          <Star
                            className={`h-5 w-5 ${
                              star <= newRating ? 'fill-platinum text-platinum' : 'text-silver-dim'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      placeholder="Headline (optional)"
                      className="h-9 w-full rounded-lg border border-charcoal-light bg-jet px-3 text-xs text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                    />
                    <textarea
                      required
                      rows={3}
                      value={newComment}
                      onChange={(e) => setNewComment(e.target.value)}
                      placeholder="Share your honest thoughts on fabric quality, fit, and finish..."
                      className="w-full rounded-lg border border-charcoal-light bg-jet px-3 py-2 text-xs text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={submittingReview}
                      className="rozzor-glass-btn-solid rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      {submittingReview ? 'Submitting...' : 'Submit Review'}
                    </button>
                  </form>
                ) : (
                  <div className="editorial-card-surface rozzor-squircle mt-6 p-5 text-xs text-silver-muted">
                    <p>Sign in to post a review. Verified buyers display a Verified Purchase badge.</p>
                    <button
                      type="button"
                      onClick={() => navigate('/account')}
                      className="rozzor-glass-btn mt-3 rounded-lg px-4 py-2 text-xs font-semibold text-platinum cursor-pointer"
                    >
                      Sign In
                    </button>
                  </div>
                )}
              </div>

              <div className="space-y-4 lg:col-span-7">
                {reviews.length === 0 ? (
                  <div className="editorial-card-surface rozzor-squircle p-8 text-center text-sm text-silver-muted">
                    No customer reviews published for this product yet.
                  </div>
                ) : (
                  reviews.map((rev) => (
                    <article
                      key={rev.id}
                      className="editorial-card-surface rozzor-squircle space-y-2 p-5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <div className="flex items-center gap-0.5">
                            {[1, 2, 3, 4, 5].map((s) => (
                              <Star
                                key={s}
                                className={`h-3.5 w-3.5 ${
                                  s <= rev.rating ? 'fill-platinum text-platinum' : 'text-silver-dim'
                                }`}
                              />
                            ))}
                          </div>
                          <span className="text-xs font-semibold text-platinum">{rev.authorName}</span>
                          {rev.isVerifiedPurchase && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-charcoal px-2 py-0.5 text-[10px] font-medium text-silver-light">
                              <CheckCircle2 className="h-3 w-3" />
                              Verified Purchase
                            </span>
                          )}
                        </div>
                        <span className="font-mono-tabular text-[11px] text-silver-dim">
                          {new Date(rev.createdAt).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                      </div>
                      {rev.title && <h3 className="text-sm font-semibold text-platinum">{rev.title}</h3>}
                      <p className="text-xs leading-relaxed text-silver-soft">{rev.comment}</p>
                    </article>
                  ))
                )}
              </div>
            </div>
          </section>
        </div>
      </div>

      {related.length > 0 && (
        <div className="mt-16">
          <ProductCarousel
            title="More in this category"
            subtitle={`More options from ${CATEGORY_LABELS[product.categorySlug]}.`}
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
          {availableStock > 0 ? 'Add to Cart' : 'Out of Stock'}
        </button>
      </div>
    </main>
  );
}
