import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ArrowRight, ArrowUpRight, Moon, Search, Sun, X } from 'lucide-react';
import { useRozzor } from '../context/RozzorContext.tsx';
import { HeroCarousel } from '../components/HeroCarousel.tsx';
import { PromoTickerBar } from '../components/PromoTickerBar.tsx';
import { InteractiveOutfitFigure } from '../components/InteractiveOutfitFigure.tsx';
import { ProductCarousel } from '../components/ProductCarousel.tsx';
import { CuratedExpressionsStrip } from '../components/CuratedExpressionsStrip.tsx';
import { MenswearTagsShowcase } from '../components/MenswearTagsShowcase.tsx';
import { EditorialReveal } from '../components/EditorialReveal.tsx';
import { SafeImage } from '../components/SafeImage.tsx';
import { resolveEffectiveDiscount, type Product } from '../shared/types.ts';
import { applySeoMeta } from '../lib/seo.ts';

export function HomePage() {
  const {
    banners,
    promotions,
    categories,
    collections,
    products,
    announcements,
    recentlyViewedIds,
    popularityCounts,
    storeLoading,
    storeError,
    refreshStorefront,
    navigate,
    setContactModalOpen,
    theme,
    toggleTheme,
  } = useRozzor();
  const isDark = theme === 'dark';
  const [searchTerm, setSearchTerm] = useState('');
  const [dismissedIds, setDismissedIds] = useState<string[]>(() => {
    try {
      const raw = window.sessionStorage.getItem('rozzor_dismissed_announcements');
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    applySeoMeta({
      title: 'ROZZOR — Premium Menswear & Textile Storefront',
      description: 'Shop ROZZOR cotton shirting, suiting fabrics, readymade shirts, hoodies, and cargo trousers from Tirunelveli.',
    });
  }, []);

  const activeAnnouncement = useMemo(
    () => announcements.find((a) => a.isActive && !dismissedIds.includes(a.id)) ?? null,
    [announcements, dismissedIds]
  );

  const dismissAnnouncement = (id: string) => {
    const next = [...dismissedIds, id];
    setDismissedIds(next);
    try {
      window.sessionStorage.setItem('rozzor_dismissed_announcements', JSON.stringify(next));
    } catch {
      // Ignore storage failures
    }
  };

  const recentlyViewedProducts = useMemo(
    () =>
      recentlyViewedIds
        .map((id) => products.find((p) => p.id === id))
        .filter((p): p is Product => Boolean(p))
        .slice(0, 8),
    [recentlyViewedIds, products]
  );

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = searchTerm.trim();
    navigate(trimmed ? `/catalog?q=${encodeURIComponent(trimmed)}` : '/catalog');
  };

  const featuredProducts = useMemo(
    () => products.filter((p) => p.isFeatured),
    [products]
  );

  const newArrivals = useMemo(
    () => products.filter((p) => p.isNewArrival),
    [products]
  );

  const trendingProducts = useMemo(() => {
    const withSales = products.filter((p) => (popularityCounts[p.id] ?? 0) > 0);
    if (withSales.length > 0) {
      return [...withSales].sort(
        (a, b) => (popularityCounts[b.id] ?? 0) - (popularityCounts[a.id] ?? 0)
      );
    }
    return products.filter((p) => p.isPopular);
  }, [products, popularityCounts]);

  const discountedProducts = useMemo(
    () => products.filter((p) => Boolean(resolveEffectiveDiscount(p.basePriceInr, p, promotions))),
    [products, promotions]
  );

  if (storeLoading) {
    return (
      <main className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-10">
        <div className="rozzor-skeleton h-[420px] rounded-3xl" />
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="rozzor-skeleton h-80 rounded-2xl" />
          ))}
        </div>
      </main>
    );
  }

  if (storeError) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-semibold text-platinum">Storefront unavailable</h1>
        <p className="mt-2 text-sm text-silver-muted">{storeError}</p>
        <button
          type="button"
          onClick={() => void refreshStorefront()}
          className="mt-6 rounded-xl bg-silver px-5 py-2.5 text-sm font-medium text-jet hover:bg-platinum cursor-pointer"
        >
          Retry
        </button>
      </main>
    );
  }

  return (
    <main className="overflow-x-clip">
      {activeAnnouncement && (
        <div className="border-b border-charcoal-light bg-platinum text-jet">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2 text-xs font-medium sm:px-6 lg:px-10">
            <div className="flex flex-wrap items-center gap-2">
              <span>{activeAnnouncement.message}</span>
              {activeAnnouncement.linkLabel && activeAnnouncement.linkTarget && (
                <button
                  type="button"
                  onClick={() => navigate(activeAnnouncement.linkTarget!)}
                  className="font-bold underline underline-offset-2 cursor-pointer"
                >
                  {activeAnnouncement.linkLabel}
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissAnnouncement(activeAnnouncement.id)}
              className="rounded p-1 hover:bg-black/10 cursor-pointer"
              aria-label="Dismiss announcement"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <PromoTickerBar />

      <HeroCarousel banners={banners} promotions={promotions} onNavigate={navigate} />

      {/* Prominent Storefront Search Bar */}
      <section className="border-b border-charcoal/70 bg-jet/90 px-4 py-4 sm:px-6 lg:px-10">
        <form
          onSubmit={handleSearch}
          className="mx-auto flex max-w-4xl items-center gap-2"
          role="search"
          aria-label="Search ROZZOR catalog"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-silver-muted" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search cotton fabrics, hoodies, cargos, shirts, or SKU..."
              className="h-11 w-full rounded-xl border border-charcoal-light bg-charcoal-dark pl-10 pr-4 text-sm text-platinum placeholder:text-silver-dim transition-colors focus:border-silver focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="rozzor-glass-btn-solid rozzor-squircle-sm h-11 shrink-0 px-5 text-xs font-semibold uppercase tracking-[0.06em] cursor-pointer"
          >
            Search
          </button>
        </form>
      </section>

      {/* Vertical Alternating Category Rows (Real Live Inventory Counts) */}
      <section
        className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-10 lg:py-20"
        aria-label="Shop by category rows"
      >
        <EditorialReveal>
          <div className="mb-12 text-center">
            <p className="font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.2em] text-silver-dim">
              Artisan Collections
            </p>
            <h2 className="mt-2 font-display text-3xl font-medium tracking-tight text-platinum sm:text-[42px]">
              Explore By Category
            </h2>
            <p className="mt-2 text-sm text-silver-muted">
              Direct loom drops and ready-to-wear tailored fits with live showroom stock counts.
            </p>
          </div>

          <div className="space-y-6 lg:space-y-8">
            {categories.map((cat, idx) => {
              const isEven = idx % 2 === 0;
              const bgTone =
                idx % 2 === 0
                  ? 'bg-charcoal-dark/70 border-charcoal'
                  : 'bg-charcoal-mid/60 border-charcoal-light';
              const categoryProducts = products.filter((p) => p.categorySlug === cat.slug);
              const totalUnits = categoryProducts.reduce((sum, p) => sum + p.stockQuantity, 0);
              const lowStockCount = categoryProducts.filter(
                (p) => p.stockQuantity > 0 && p.stockQuantity <= p.lowStockThreshold
              ).length;

              return (
                <div
                  key={cat.slug}
                  className={`rozzor-squircle group relative overflow-hidden border p-6 shadow-editorial transition-all duration-300 hover:border-silver/60 sm:p-8 lg:p-10 ${bgTone}`}
                >
                  <div
                    className={`grid items-center gap-8 lg:grid-cols-12 ${
                      isEven ? '' : 'lg:grid-flow-dense'
                    }`}
                  >
                    <div
                      className={`relative aspect-[16/10] overflow-hidden rounded-2xl bg-charcoal lg:col-span-6 ${
                        isEven ? '' : 'lg:col-start-7'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => navigate(`/catalog?category=${cat.slug}`)}
                        className="block h-full w-full cursor-pointer"
                        aria-label={`Browse ${cat.name}`}
                      >
                        <SafeImage
                          src={cat.imageUrl}
                          alt={cat.name}
                          className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                        />
                      </button>
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                      <div className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-jet/90 px-3 py-1 font-mono-tabular text-[10px] font-bold uppercase tracking-wider text-platinum backdrop-blur-sm">
                        <span className="h-1.5 w-1.5 rounded-full bg-platinum" />
                        <span>
                          {totalUnits > 0
                            ? `${totalUnits} Units in Stock`
                            : 'Currently Restocking'}
                        </span>
                      </div>
                    </div>

                    <div
                      className={`space-y-4 lg:col-span-6 ${
                        isEven ? '' : 'lg:col-start-1'
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.2em] text-silver-dim">
                          0{idx + 1} · ROZZOR Collection
                        </span>
                        <span className="rounded-md bg-silver/10 px-2 py-0.5 font-mono-tabular text-[9px] font-semibold text-silver">
                          {categoryProducts.length} {categoryProducts.length === 1 ? 'Style' : 'Styles'}
                        </span>
                      </div>

                      <h3 className="font-display text-2xl font-bold text-platinum sm:text-3xl">
                        {cat.name}
                      </h3>

                      <p className="text-sm leading-relaxed text-silver-muted">
                        {cat.description}
                      </p>

                      <div className="flex flex-wrap items-center gap-4 pt-2">
                        <button
                          type="button"
                          onClick={() => navigate(`/catalog?category=${cat.slug}`)}
                          className="rozzor-glass-btn-solid rozzor-squircle-sm inline-flex min-h-[44px] items-center gap-2 px-6 text-xs font-semibold uppercase tracking-[0.06em] cursor-pointer"
                        >
                          <span>Shop {cat.shortName}</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>

                        {lowStockCount > 0 && (
                          <span className="font-mono-tabular text-xs font-medium text-silver">
                            {lowStockCount} {lowStockCount === 1 ? 'style' : 'styles'} running low
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </EditorialReveal>
      </section>

      {featuredProducts.length > 0 && (
        <ProductCarousel
          eyebrow="Selected Archive"
          title="Featured Products"
          subtitle="Handpicked fabrics and flagship garments ready for immediate dispatch."
          products={featuredProducts}
          onViewAll={() => navigate('/catalog?filter=featured')}
        />
      )}

      {discountedProducts.length > 0 && (
        <ProductCarousel
          eyebrow="Live Savings"
          title="Special Offers"
          subtitle="Active product markdowns and approved storefront promotions."
          products={discountedProducts}
          onViewAll={() => navigate('/catalog?filter=discounted')}
          tone="dark"
        />
      )}

      {newArrivals.length > 0 && (
        <ProductCarousel
          eyebrow="Latest Drops"
          title="New Arrivals"
          subtitle="Newly added weaves, cuts, and tailored silhouettes."
          products={newArrivals}
          onViewAll={() => navigate('/catalog?sort=newest')}
        />
      )}

      {trendingProducts.length > 0 && (
        <ProductCarousel
          eyebrow="Popular Selection"
          title="Trending Now"
          subtitle="Customer favorites based on live showroom demand and catalogue curation."
          products={trendingProducts}
          onViewAll={() => navigate('/catalog')}
          tone="dark"
        />
      )}

      {collections
        .filter((col) => col.isActive)
        .map((col) => {
          const items =
            col.productIds.length > 0
              ? products.filter((p) => col.productIds.includes(p.id))
              : col.categorySlug
                ? products.filter((p) => p.categorySlug === col.categorySlug)
                : [];
          if (items.length === 0) return null;
          return (
            <ProductCarousel
              key={col.id}
              title={col.title}
              subtitle={col.subtitle}
              products={items}
              onViewAll={() =>
                navigate(col.categorySlug ? `/catalog?category=${col.categorySlug}` : '/catalog')
              }
            />
          );
        })}

      {recentlyViewedProducts.length > 0 && (
        <ProductCarousel
          eyebrow="Picked Up Recently"
          title="Recently Viewed"
          subtitle="Return to items you explored across our storefront."
          products={recentlyViewedProducts}
          onViewAll={() => navigate('/catalog')}
        />
      )}

      {/* Framed B&W Monochrome Palette & Interactive 5-Figure Runway Section */}
      <section
        className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-10 lg:py-20"
        aria-label="Monochrome palette and interactive standing outfit lineup"
      >
        <EditorialReveal>
          <div className="grid items-stretch gap-6 lg:grid-cols-12">
            <div className="editorial-card-surface rozzor-squircle flex flex-col justify-between gap-8 border border-charcoal p-6 sm:p-8 lg:col-span-5 lg:p-10">
              <div>
                <p className="font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.2em] text-silver-dim">
                  Monochrome Atelier · B&amp;W Edition
                </p>
                <h2 className="mt-3 font-display text-3xl font-semibold leading-tight text-platinum sm:text-4xl">
                  Jet Black &amp; White,{' '}
                  <span className="italic font-normal text-silver">inverted live.</span>
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-silver-muted">
                  Switch between our deep jet-black studio palette and crisp platinum light mode. Every standing look in the lineup flips its garment colorway in sync with the storefront theme.
                </p>

                <div className="mt-6 grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl border border-charcoal-light bg-[#0d0d0d] p-3.5 text-[#f2f2f2]">
                    <p className="font-mono-tabular text-[10px] uppercase tracking-[0.14em] text-[#a1a1aa]">
                      Dark Mode
                    </p>
                    <p className="mt-1 font-semibold">Jet Black #0D0D0D</p>
                  </div>
                  <div className="rounded-xl border border-charcoal-light bg-[#f2f2f2] p-3.5 text-[#0d0d0d]">
                    <p className="font-mono-tabular text-[10px] uppercase tracking-[0.14em] text-[#525252]">
                      Light Mode
                    </p>
                    <p className="mt-1 font-semibold">Platinum #F2F2F2</p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 border-t border-charcoal pt-6">
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="rozzor-glass-btn-solid rozzor-squircle-sm inline-flex min-h-[44px] items-center gap-2 px-5 text-xs font-semibold cursor-pointer"
                >
                  {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                  <span>{isDark ? 'Switch to White Mode' : 'Switch to Jet Black Mode'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/catalog')}
                  className="rozzor-glass-btn rozzor-squircle-sm inline-flex min-h-[44px] items-center gap-1.5 px-4 text-xs font-semibold cursor-pointer"
                >
                  <span>Browse Shop</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-7">
              <InteractiveOutfitFigure compact className="h-full" />
            </div>
          </div>
        </EditorialReveal>
      </section>

      <CuratedExpressionsStrip
        categories={categories}
        products={products}
        onNavigate={navigate}
      />

      <MenswearTagsShowcase
        onExploreCatalog={() => navigate('/catalog')}
        onOpenContact={() => setContactModalOpen(true)}
      />
    </main>
  );
}