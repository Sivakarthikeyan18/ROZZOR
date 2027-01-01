import { useState, type FormEvent } from 'react';
import { ArrowRight, Layers, Lock, Scissors, Search, ShieldCheck, Store } from 'lucide-react';
import { useRozzor } from '../context/RozzorContext.tsx';
import { PromoTickerBar } from '../components/PromoTickerBar.tsx';
import { HeroCarousel } from '../components/HeroCarousel.tsx';
import { CuratedExpressionsStrip } from '../components/CuratedExpressionsStrip.tsx';
import { ProductCarousel } from '../components/ProductCarousel.tsx';
import { ProductCard } from '../components/ProductCard.tsx';
import { SafeImage } from '../components/SafeImage.tsx';
import { AmbientBackdrop } from '../components/AmbientBackdrop.tsx';
import { EditorialReveal } from '../components/EditorialReveal.tsx';

export function HomePage() {
  const {
    categories,
    promotions,
    banners,
    collections,
    products,
    storeLoading,
    storeError,
    refreshStorefront,
    navigate,
  } = useRozzor();
  const [searchQuery, setSearchQuery] = useState('');

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/catalog?q=${encodeURIComponent(q)}` : '/catalog');
  };

  if (storeLoading) {
    return (
      <main className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-10">
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="rozzor-skeleton min-h-[420px] rounded-2xl lg:col-span-6" />
          <div className="flex flex-col justify-center space-y-5 lg:col-span-6">
            <div className="rozzor-skeleton h-3 w-44 rounded-full" />
            <div className="rozzor-skeleton h-16 w-4/5 rounded-sm" />
            <div className="rozzor-skeleton h-16 w-3/5 rounded-sm" />
            <div className="rozzor-skeleton h-12 w-52 rounded-full" />
          </div>
        </div>
      </main>
    );
  }

  if (storeError) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-20 text-center sm:px-6">
        <h1 className="font-display text-3xl font-semibold text-platinum">
          Storefront temporarily unavailable
        </h1>
        <p className="mt-3 text-sm text-silver-muted">{storeError}</p>
        <button
          type="button"
          onClick={() => void refreshStorefront()}
          className="mt-6 rounded-full bg-silver px-6 py-3 text-sm font-medium text-jet hover:bg-platinum cursor-pointer"
        >
          Try Again
        </button>
      </main>
    );
  }

  const getCollectionProducts = (collectionSlug: string, productIds: string[]) => {
    const byId = productIds
      .map((id) => products.find((p) => p.id === id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));
    if (byId.length > 0) return byId;
    if (collectionSlug === 'featured-products') return products.filter((p) => p.isFeatured);
    if (collectionSlug === 'new-arrivals') return products.filter((p) => p.isNewArrival);
    if (collectionSlug === 'popular-collections') return products.filter((p) => p.isPopular);
    return products.slice(0, 8);
  };

  const newArrivals = (() => {
    const items = products.filter((p) => p.isNewArrival);
    return (items.length >= 3 ? items : products).slice(0, 3);
  })();

  const featuredCollection = collections.find((c) => c.slug === 'featured-products') ?? collections[0];
  const secondaryCollections = collections.filter((c) => c.id !== featuredCollection?.id);

  return (
    <main className="pb-6">
      {/* 1. 50/50 Editorial Split Hero (NobleNest + Luxury Watch style) */}
      <HeroCarousel banners={banners} promotions={promotions} onNavigate={navigate} />

      {/* Live Approved Promotional Ticker */}
      <div className="pt-5">
        <PromoTickerBar />
      </div>

      {/* 2. Centered Minimal "New Arrival" 3-Up Showcase (Watch Store style) */}
      {newArrivals.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-10 lg:py-20" aria-label="New arrivals">
          <EditorialReveal>
            <div className="mb-10 text-center">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-silver-dim">
                Fresh From The Loom
              </p>
              <h2 className="mt-2 font-display text-3xl font-medium tracking-tight text-platinum sm:text-[42px]">
                New Arrival
              </h2>
            </div>
            <div className="grid gap-6 md:grid-cols-3">
              {newArrivals.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </EditorialReveal>
        </section>
      )}

      {/* 3. High-Contrast 4-Up Portrait Pillars — "Find Your Signature Weave" */}
      {categories.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-10 lg:py-14" aria-label="Shop by category">
          <EditorialReveal>
            <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-silver-dim">
                  Four Core Pillars
                </p>
                <h2 className="mt-1 font-display text-3xl font-medium tracking-tight text-platinum sm:text-[38px]">
                  Find Your Signature Weave
                </h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('/catalog')}
                className="rozzor-glass-btn-solid inline-flex min-h-[42px] items-center gap-2 rounded-full px-6 text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                <span>View All Products</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {categories.map((cat, idx) => (
                <button
                  key={cat.slug}
                  type="button"
                  onClick={() => navigate(`/catalog?category=${cat.slug}`)}
                  className="group relative flex aspect-[3/4] flex-col justify-end overflow-hidden rounded-2xl border border-charcoal bg-[#070707] p-5 text-left shadow-editorial transition-all duration-300 hover:-translate-y-1 hover:border-silver/60 cursor-pointer"
                >
                  <SafeImage
                    src={cat.imageUrl}
                    alt={cat.name}
                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070707]/95 via-[#070707]/35 to-transparent" />
                  <div className="relative z-10 text-center">
                    <span className="inline-block rounded-full border border-[#c0c0c0]/40 bg-[#0d0d0d]/70 px-3 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#e5e5e5]">
                      0{idx + 1}
                    </span>
                    <h3 className="mt-2.5 font-sans text-sm font-bold uppercase tracking-[0.06em] text-[#f2f2f2]">
                      {cat.name}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-[11px] text-[#c0c0c0]">
                      {cat.description}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </EditorialReveal>
        </section>
      )}

      {/* 4. Stark Monochrome Split Statement Interlude (NEIGHBORHOOD style) */}
      <section className="relative my-14 overflow-hidden border-y border-charcoal bg-charcoal-dark" aria-label="Brand statement">
        <div className="mx-auto grid max-w-[1600px] lg:grid-cols-12">
          <div className="relative min-h-[380px] overflow-hidden bg-[#070707] lg:col-span-6 lg:min-h-[540px]">
            <SafeImage
              src={banners[1]?.imageUrl || banners[0]?.imageUrl || categories[0]?.imageUrl || ''}
              alt="ROZZOR monochrome fashion craftsmanship"
              className="h-full w-full object-cover grayscale contrast-110 transition-transform duration-700 hover:scale-[1.03]"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#070707]/35 via-transparent to-[#070707]/65" />
            <div className="absolute left-6 top-6 flex flex-col gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-[#e5e5e5]/85">
              <span>[01] Craft</span>
              <span>[02] Precision</span>
              <span>[03] Longevity</span>
            </div>
          </div>

          <div className="relative flex flex-col justify-between bg-charcoal-dark px-6 py-12 sm:px-10 lg:col-span-6 lg:px-14 lg:py-14">
            <div className="flex flex-wrap items-start justify-between gap-4 text-[10px] font-semibold uppercase tracking-[0.18em] text-silver-dim">
              <p className="max-w-[200px] leading-relaxed">
                We weave garments for those who move with certainty.
              </p>
              <p className="max-w-[200px] text-right leading-relaxed">
                Built around presence, pure fiber, and lasting structure.
              </p>
            </div>

            <div className="my-10 flex flex-col items-start gap-6 sm:flex-row sm:items-center sm:justify-between">
              <h2
                className="font-sans font-black uppercase leading-[0.88] tracking-[-0.04em] text-platinum lg:-ml-28 lg:relative lg:z-20"
                style={{ fontSize: 'clamp(2.8rem, 6vw, 5.2rem)' }}
              >
                <span className="lg:mix-blend-difference lg:text-[#f2f2f2]">Built With</span>
                <span className="block text-silver lg:text-[#c0c0c0]">Intent.</span>
              </h2>

              <div className="h-32 w-32 shrink-0 overflow-hidden border border-charcoal-edge bg-[#0d0d0d] shadow-editorial sm:h-36 sm:w-36">
                <SafeImage
                  src={categories[1]?.imageUrl || banners[0]?.imageUrl || ''}
                  alt="Detail textile weave"
                  className="h-full w-full object-cover grayscale"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-charcoal pt-5">
              <p className="text-xs text-silver-muted">
                Compare weaves, check sizes, or analyze fabric photos with ROZZOR AI.
              </p>
              <button
                type="button"
                onClick={() => navigate('/rozzor-ai')}
                className="rozzor-glass-btn inline-flex min-h-[40px] items-center gap-2 rounded-full px-5 text-xs font-semibold cursor-pointer"
              >
                <span>Open ROZZOR AI</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Floating Search Strip */}
      <section className="mx-auto max-w-5xl px-4 pb-6 sm:px-6 lg:px-8" aria-label="Product search">
        <form
          onSubmit={handleSearch}
          className="ambient-glass-panel flex flex-col gap-2.5 rounded-full p-2 shadow-editorial sm:flex-row sm:items-center"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-silver-muted" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search men's shirting, cotton fabrics, readymade garments, dress materials..."
              className="h-11 w-full bg-transparent pl-11 pr-4 text-sm text-platinum placeholder:text-silver-dim focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="rozzor-glass-btn-solid inline-flex h-11 items-center justify-center rounded-full px-7 text-xs font-semibold tracking-[0.04em] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Search Catalogue
          </button>
        </form>
      </section>

      {/* 6. Bento Craftsmanship Grid — "Crafted for Style and Performance" (Watch Store style) */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-10 lg:py-16" aria-label="Craftsmanship highlights">
        <EditorialReveal>
          <div className="mb-10 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-silver-dim">
              The ROZZOR Standard
            </p>
            <h2 className="mt-2 font-display text-3xl font-medium tracking-tight text-platinum sm:text-[40px]">
              Crafted for Style and Performance
            </h2>
          </div>

          <div className="grid gap-4 md:grid-cols-12">
            {/* Row 1 */}
            <div className="rozzor-glass-surface relative overflow-hidden rounded-2xl p-6 md:col-span-5">
              <AmbientBackdrop variant="subtle" />
              <div className="relative z-10 flex h-full flex-col justify-between gap-6">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-silver-dim">01 · Heritage</p>
                  <h3 className="mt-1.5 text-lg font-semibold text-platinum">Crafted for Everyday Wear</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-silver-muted">
                    Balanced drape, breathable long-staple cottons, and crisp tailoring silhouettes.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/catalog')}
                  className="rozzor-glass-btn-solid inline-flex w-fit items-center gap-1.5 rounded-full px-4 py-2 text-[11px] font-semibold cursor-pointer"
                >
                  <span>More Details</span>
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>
            </div>

            <div className="rozzor-glass-surface rounded-2xl p-6 md:col-span-4">
              <div className="rozzor-glass-btn inline-flex h-10 w-10 items-center justify-center rounded-xl text-silver">
                <Layers className="h-4 w-4" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-platinum">Pure Textile Materials</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-silver-muted">
                Confirmed categories only: menswear fabrics, cotton bolts, readymade garments, and unstitched dress sets.
              </p>
            </div>

            <div className="rozzor-glass-surface rounded-2xl p-6 md:col-span-3">
              <div className="rozzor-glass-btn inline-flex h-10 w-10 items-center justify-center rounded-xl text-silver">
                <Scissors className="h-4 w-4" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-platinum">Precision Finishing</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-silver-muted">
                Clean specifications and honest stock tracking across every SKU.
              </p>
            </div>

            {/* Row 2 */}
            <div className="rozzor-glass-surface rounded-2xl p-6 md:col-span-4">
              <div className="rozzor-glass-btn inline-flex h-10 w-10 items-center justify-center rounded-xl text-silver">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-platinum">Honest Offer Governance</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-silver-muted">
                Discount badges and ticker messages appear only after explicit CEO approval and activation.
              </p>
            </div>

            <div className="rozzor-glass-surface rounded-2xl p-6 md:col-span-4">
              <div className="rozzor-glass-btn inline-flex h-10 w-10 items-center justify-center rounded-xl text-silver">
                <Store className="h-4 w-4" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-platinum">ROZZOR AI Styling Concierge</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-silver-muted">
                Upload fabric photos, compare cotton weaves, and inspect garment care specs with our dedicated AI.
              </p>
            </div>

            <div className="rozzor-glass-surface rounded-2xl p-6 md:col-span-4">
              <div className="rozzor-glass-btn inline-flex h-10 w-10 items-center justify-center rounded-xl text-silver">
                <Lock className="h-4 w-4" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-platinum">Dedicated Account Portals</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-silver-muted">
                Protected customer order tracking alongside role-scoped team operations.
              </p>
            </div>
          </div>
        </EditorialReveal>
      </section>

      {/* 7. Curated Visual Expressions Strip */}
      <div className="relative overflow-hidden">
        <AmbientBackdrop variant="subtle" />
        <div className="relative z-10">
          <EditorialReveal>
            <CuratedExpressionsStrip
              categories={categories}
              products={products}
              onNavigate={navigate}
            />
          </EditorialReveal>
        </div>
      </div>

      {/* 8. Spotlight Collection Carousel */}
      {featuredCollection && (
        <section className="relative my-8 overflow-hidden border-y border-charcoal bg-jet-deep py-16 text-platinum sm:py-20">
          <AmbientBackdrop variant="navy" />
          <div className="relative z-10">
            <EditorialReveal>
              <ProductCarousel
                eyebrow="Editorial Spotlight"
                title={featuredCollection.title}
                subtitle={featuredCollection.subtitle}
                products={getCollectionProducts(featuredCollection.slug, featuredCollection.productIds)}
                viewAllLabel="Explore featured"
                tone="dark"
                onViewAll={() =>
                  navigate(
                    featuredCollection.categorySlug
                      ? `/catalog?category=${featuredCollection.categorySlug}`
                      : '/catalog'
                  )
                }
              />
            </EditorialReveal>
          </div>
        </section>
      )}

      {/* 9. Remaining Collections */}
      {secondaryCollections.length > 0 && (
        <div className="space-y-14 py-12">
          {secondaryCollections.map((collection, idx) => (
            <EditorialReveal key={collection.id} delayMs={idx * 40}>
              <ProductCarousel
                eyebrow={idx === 0 ? 'Just Landed' : 'Most Explored'}
                title={collection.title}
                subtitle={collection.subtitle}
                products={getCollectionProducts(collection.slug, collection.productIds)}
                onViewAll={() =>
                  navigate(
                    collection.categorySlug
                      ? `/catalog?category=${collection.categorySlug}`
                      : '/catalog'
                  )
                }
              />
            </EditorialReveal>
          ))}
        </div>
      )}
    </main>
  );
}
