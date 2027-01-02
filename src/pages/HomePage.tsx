import { useState, type FormEvent } from 'react';
import { ArrowRight, ArrowUpRight, Compass, HelpCircle, Search, Sparkles } from 'lucide-react';
import { useRozzor } from '../context/RozzorContext.tsx';
import { PromoTickerBar } from '../components/PromoTickerBar.tsx';
import { HeroCarousel } from '../components/HeroCarousel.tsx';
import { CuratedExpressionsStrip } from '../components/CuratedExpressionsStrip.tsx';
import { ProductCarousel } from '../components/ProductCarousel.tsx';
import { ProductCard } from '../components/ProductCard.tsx';
import { SafeImage } from '../components/SafeImage.tsx';
import { AmbientBackdrop } from '../components/AmbientBackdrop.tsx';
import { EditorialReveal } from '../components/EditorialReveal.tsx';
import { MenswearTagsShowcase } from '../components/MenswearTagsShowcase.tsx';
import { InteractiveOutfitFigure } from '../components/InteractiveOutfitFigure.tsx';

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
    setContactModalOpen,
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
          <div className="rozzor-skeleton rozzor-squircle min-h-[420px] lg:col-span-6" />
          <div className="flex flex-col justify-center space-y-5 lg:col-span-6">
            <div className="rozzor-skeleton rozzor-squircle-xs h-3 w-44" />
            <div className="rozzor-skeleton rozzor-squircle-sm h-16 w-4/5" />
            <div className="rozzor-skeleton rozzor-squircle-sm h-16 w-3/5" />
            <div className="rozzor-skeleton rozzor-squircle-sm h-12 w-52" />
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
          className="rozzor-squircle-sm mt-6 bg-silver px-6 py-3 text-sm font-medium text-jet hover:bg-platinum cursor-pointer"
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
    <main className="pb-8">
      {/* 1. 50/50 Split Hero */}
      <HeroCarousel banners={banners} promotions={promotions} onNavigate={navigate} />

      {/* Live Promotional Ticker */}
      <div className="pt-5">
        <PromoTickerBar />
      </div>

      {/* 2. New Arrival 3-Up Showcase */}
      {newArrivals.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-10 lg:py-20" aria-label="New arrivals">
          <EditorialReveal>
            <div className="mb-10 text-center">
              <p className="font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.2em] text-silver-dim">
                Just Off The Loom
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

      {/* 3. Monochrome 4-Up Category Squircle Cards */}
      {categories.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-10 lg:py-14" aria-label="Shop by category">
          <EditorialReveal>
            <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.2em] text-silver-dim">
                  Menswear Categories
                </p>
                <h2 className="mt-1 font-display text-3xl font-medium tracking-tight text-platinum sm:text-[38px]">
                  Cloth Bolts &amp; Ready Cuts
                </h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('/catalog')}
                className="rozzor-glass-btn-solid rozzor-squircle-sm inline-flex min-h-[42px] items-center gap-2 px-6 text-xs font-semibold whitespace-nowrap cursor-pointer"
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
                  className="rozzor-squircle group relative flex aspect-[3/4] flex-col justify-end overflow-hidden border border-charcoal bg-[#070707] p-5 text-left shadow-editorial transition-all duration-300 hover:-translate-y-1 hover:border-silver/60 cursor-pointer"
                >
                  <SafeImage
                    src={cat.imageUrl}
                    alt={cat.name}
                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070707]/95 via-[#070707]/35 to-transparent" />
                  <div className="relative z-10 text-center">
                    <p className="font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.2em] text-[#d4d4d4]">
                      0{idx + 1} · Menswear
                    </p>
                    <h3 className="mt-1.5 font-sans text-sm font-bold uppercase tracking-[0.06em] text-[#f2f2f2]">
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

      {/* 4. Monochrome Mill Statement Split */}
      <section className="relative my-14 overflow-hidden border-y border-charcoal bg-charcoal-dark" aria-label="Brand statement">
        <div className="mx-auto grid max-w-[1600px] lg:grid-cols-12">
          <div className="relative min-h-[380px] overflow-hidden bg-[#070707] lg:col-span-6 lg:min-h-[540px]">
            <SafeImage
              src={banners[1]?.imageUrl || banners[0]?.imageUrl || categories[0]?.imageUrl || ''}
              alt="ROZZOR monochrome shirting and tailoring"
              className="h-full w-full object-cover grayscale contrast-[1.18] transition-transform duration-700 hover:scale-[1.03]"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#070707]/45 via-transparent to-[#070707]/70" />
            <div className="absolute left-6 top-6 font-mono-tabular text-[10px] uppercase tracking-[0.2em] text-[#e5e5e5]/85">
              Combed Cotton · 310 GSM Twill · Boxy Cuts
            </div>
          </div>

          <div className="relative flex flex-col justify-between bg-charcoal-dark px-6 py-12 sm:px-10 lg:col-span-6 lg:px-14 lg:py-14">
            <div className="flex flex-wrap items-start justify-between gap-4 text-[10px] font-semibold uppercase tracking-[0.18em] text-silver-dim">
              <p className="max-w-[220px] leading-relaxed">
                Cut cleanly in black, optic white, and slate grey.
              </p>
              <p className="max-w-[220px] text-right leading-relaxed">
                Built to hold collar shape and knee structure after heavy wear.
              </p>
            </div>

            <div className="my-10 flex flex-col items-start gap-6 sm:flex-row sm:items-center sm:justify-between">
              <h2
                className="font-sans font-black uppercase leading-[0.88] tracking-[-0.04em] text-platinum lg:-ml-28 lg:relative lg:z-20"
                style={{ fontSize: 'clamp(2.8rem, 6vw, 5.2rem)' }}
              >
                <span className="lg:mix-blend-difference lg:text-[#f2f2f2]">Cut Straight.</span>
                <span className="block text-silver lg:text-[#c0c0c0]">Worn Hard.</span>
              </h2>

              <div className="rozzor-squircle-md h-32 w-32 shrink-0 overflow-hidden border border-charcoal-edge bg-[#0d0d0d] shadow-editorial sm:h-36 sm:w-36">
                <SafeImage
                  src={categories[1]?.imageUrl || banners[0]?.imageUrl || ''}
                  alt="Pure cotton weave close-up"
                  className="h-full w-full object-cover grayscale contrast-[1.18]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-charcoal pt-5">
              <p className="text-xs text-silver-muted">
                Read how we mill our cloth and find our showroom on OpenStreetMap.
              </p>
              <button
                type="button"
                onClick={() => navigate('/about')}
                className="rozzor-glass-btn rozzor-squircle-sm inline-flex min-h-[40px] items-center gap-2 px-5 text-xs font-semibold cursor-pointer"
              >
                <span>About &amp; Map</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Quick Search Strip */}
      <section className="mx-auto max-w-5xl px-4 pb-6 sm:px-6 lg:px-8" aria-label="Product search">
        <form
          onSubmit={handleSearch}
          className="ambient-glass-panel rozzor-squircle-md flex flex-col gap-2.5 p-2 shadow-editorial sm:flex-row sm:items-center"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-silver-muted" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search cotton poplin, heavyweight hoodies, utility cargos, kurtas..."
              className="h-11 w-full bg-transparent pl-11 pr-4 text-sm text-platinum placeholder:text-silver-dim focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="rozzor-glass-btn-solid rozzor-squircle-sm inline-flex h-11 items-center justify-center px-7 text-xs font-semibold uppercase tracking-[0.06em] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Search Catalog
          </button>
        </form>
      </section>

      {/* 6. Animated Menswear Tags & Label Craft Showcase */}
      <EditorialReveal>
        <MenswearTagsShowcase
          onExploreCatalog={() => navigate('/catalog')}
          onOpenContact={() => setContactModalOpen(true)}
        />
      </EditorialReveal>

      {/* 7. Interactive Monochrome Hoodie + Cargo Outfit Inspector */}
      <section
        className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-10"
        aria-label="Interactive ROZZOR outfit inspector"
      >
        <EditorialReveal>
          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-5">
              <p className="font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.2em] text-silver">
                5-Look Wardrobe · Tap To Sprint &amp; Fan Out
              </p>
              <h2 className="font-display text-3xl font-bold tracking-[0.03em] text-platinum sm:text-[40px]">
                Five Cuts. Click Center To Reveal Every Look.
              </h2>
              <p className="text-sm leading-relaxed text-silver-muted">
                Click the stage to sprint our character to center and fan out all five menswear looks — Formals, Casuals, Hoodie &amp; Cargo, Summer Linen, and Shorts. Tap any outfit or garment zone for GSM weave specs, sizing, and pricing.
              </p>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="rozzor-glass-surface rozzor-squircle-sm p-4">
                  <p className="font-mono-tabular text-[10px] uppercase tracking-[0.14em] text-silver-dim">
                    5 Signature Cuts
                  </p>
                  <p className="mt-1 text-xs font-semibold text-platinum">
                    Formals · Casuals · Hoodie · Summer · Shorts
                  </p>
                </div>
                <div className="rozzor-glass-surface rozzor-squircle-sm p-4">
                  <p className="font-mono-tabular text-[10px] uppercase tracking-[0.14em] text-silver-dim">
                    Theme Inversion
                  </p>
                  <p className="mt-1 text-xs font-semibold text-platinum">
                    Black / White Hoodie + Cargo Sync
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => navigate('/catalog?category=readymade-garments')}
                  className="rozzor-glass-btn-solid rozzor-squircle-sm inline-flex min-h-[42px] items-center gap-2 px-5 text-xs font-semibold uppercase tracking-[0.06em] cursor-pointer"
                >
                  <span>Shop Readymade Drops</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/account')}
                  className="rozzor-glass-btn rozzor-squircle-sm inline-flex min-h-[42px] items-center gap-2 px-5 text-xs font-semibold uppercase tracking-[0.06em] cursor-pointer"
                >
                  <span>Customer Login</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-7">
              <InteractiveOutfitFigure compact />
            </div>
          </div>
        </EditorialReveal>
      </section>

      {/* 8. Dedicated Pages Directory Strip (About & OpenMaps, Sizing FAQ, ROZZOR AI) */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-10" aria-label="Showroom, sizing FAQ, and AI desk">
        <EditorialReveal>
          <div className="grid gap-4 md:grid-cols-3">
            <button
              type="button"
              onClick={() => navigate('/about')}
              className="rozzor-glass-surface rozzor-squircle group flex flex-col justify-between p-6 text-left transition-all hover:-translate-y-0.5 hover:border-silver/50 cursor-pointer"
            >
              <div>
                <div className="rozzor-glass-btn rozzor-squircle-xs inline-flex h-10 w-10 items-center justify-center text-silver">
                  <Compass className="h-4 w-4" />
                </div>
                <h3 className="mt-4 font-display text-2xl font-semibold text-platinum">
                  About Us &amp; OpenMaps
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-silver-muted">
                  Read how our Tirunelveli mill weaves cotton bolts, see showroom hours, and open OpenStreetMap directions straight to our door.
                </p>
              </div>
              <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-platinum">
                <span>Open About Page</span>
                <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/faq')}
              className="rozzor-glass-surface rozzor-squircle group flex flex-col justify-between p-6 text-left transition-all hover:-translate-y-0.5 hover:border-silver/50 cursor-pointer"
            >
              <div>
                <div className="rozzor-glass-btn rozzor-squircle-xs inline-flex h-10 w-10 items-center justify-center text-silver">
                  <HelpCircle className="h-4 w-4" />
                </div>
                <h3 className="mt-4 font-display text-2xl font-semibold text-platinum">
                  Sizing, GSM &amp; Wash FAQ
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-silver-muted">
                  Check chest/waist measurement tables, cloth meterage math for tailored shirts, and 30°C cold wash instructions.
                </p>
              </div>
              <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-platinum">
                <span>Read Full FAQ</span>
                <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/rozzor-ai')}
              className="rozzor-glass-surface rozzor-squircle group flex flex-col justify-between p-6 text-left transition-all hover:-translate-y-0.5 hover:border-silver/50 cursor-pointer"
            >
              <div>
                <div className="rozzor-glass-btn rozzor-squircle-xs inline-flex h-10 w-10 items-center justify-center text-silver">
                  <Sparkles className="h-4 w-4" />
                </div>
                <h3 className="mt-4 font-display text-2xl font-semibold text-platinum">
                  ROZZOR AI Cloth &amp; OCR Desk
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-silver-muted">
                  Upload swatch photos, garment labels, or supplier PDF invoices via the Plus button to compare weaves and verify stock.
                </p>
              </div>
              <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-platinum">
                <span>Launch ROZZOR AI</span>
                <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </button>
          </div>
        </EditorialReveal>
      </section>

      {/* 9. Fabrics & Tailored Cuts Strip */}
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

      {/* 10. Spotlight Collection Carousel */}
      {featuredCollection && (
        <section className="relative my-8 overflow-hidden border-y border-charcoal bg-jet-deep py-16 text-platinum sm:py-20">
          <AmbientBackdrop variant="navy" />
          <div className="relative z-10">
            <EditorialReveal>
              <ProductCarousel
                eyebrow="Featured Cuts"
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

      {/* 11. Remaining Collections */}
      {secondaryCollections.length > 0 && (
        <div className="space-y-14 py-12">
          {secondaryCollections.map((collection, idx) => (
            <EditorialReveal key={collection.id} delayMs={idx * 40}>
              <ProductCarousel
                eyebrow={idx === 0 ? 'Just Landed' : 'Most Ordered'}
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
