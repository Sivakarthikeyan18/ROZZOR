import { useMemo, useState } from 'react';
import { ArrowLeft, Search, SlidersHorizontal } from 'lucide-react';
import { useRozzor } from '../context/RozzorContext.tsx';
import { ProductCard } from '../components/ProductCard.tsx';
import { AmbientBackdrop } from '../components/AmbientBackdrop.tsx';
import type { CategorySlug } from '../shared/types.ts';

type SortOption = 'featured' | 'price_asc' | 'price_desc' | 'newest';

export function CatalogPage() {
  const { categories, products, search, navigate, storeLoading, storeError, refreshStorefront } =
    useRozzor();

  const params = useMemo(() => new URLSearchParams(search), [search]);
  const initialCategory = (params.get('category') ?? 'all') as CategorySlug | 'all';
  const initialQuery = params.get('q') ?? '';

  const [selectedCategory, setSelectedCategory] = useState<CategorySlug | 'all'>(initialCategory);
  const [query, setQuery] = useState(initialQuery);
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [inStockOnly, setInStockOnly] = useState(false);

  const selectCategory = (slug: CategorySlug | 'all') => {
    setSelectedCategory(slug);
    const next = new URLSearchParams();
    if (slug !== 'all') next.set('category', slug);
    if (query.trim()) next.set('q', query.trim());
    const qs = next.toString();
    navigate(qs ? `/catalog?${qs}` : '/catalog');
  };

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = products.filter((p) => {
      if (selectedCategory !== 'all' && p.categorySlug !== selectedCategory) return false;
      if (inStockOnly && p.stockQuantity <= 0) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.subcategory.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q)
      );
    });

    if (sortBy === 'price_asc') {
      list = [...list].sort((a, b) => a.basePriceInr - b.basePriceInr);
    } else if (sortBy === 'price_desc') {
      list = [...list].sort((a, b) => b.basePriceInr - a.basePriceInr);
    } else if (sortBy === 'newest') {
      list = [...list].sort((a, b) => Number(b.isNewArrival) - Number(a.isNewArrival));
    } else {
      list = [...list].sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured));
    }
    return list;
  }, [products, selectedCategory, inStockOnly, query, sortBy]);

  if (storeLoading) {
    return (
      <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-8 space-y-3">
          <div className="rozzor-skeleton h-3 w-48 rounded-full" />
          <div className="rozzor-skeleton h-9 w-72 rounded-xl" />
        </div>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <div key={n} className="rozzor-skeleton h-80 rounded-2xl" />
          ))}
        </div>
      </main>
    );
  }

  if (storeError) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-semibold text-platinum">Catalogue unavailable</h1>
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

  const activeCategoryObj = categories.find((c) => c.slug === selectedCategory);

  return (
    <main className="relative overflow-x-clip">
      <section className="relative overflow-hidden border-b border-charcoal">
        <AmbientBackdrop variant="subtle" />
        <div className="relative z-10 mx-auto max-w-7xl px-4 pb-8 pt-8 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-silver-muted transition-colors hover:text-platinum cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Storefront</span>
          </button>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-silver">
            ROZZOR Catalogue · Placeholder demonstration data
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-platinum sm:text-5xl">
            {activeCategoryObj ? activeCategoryObj.name : 'All Products'}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-silver-muted">
            {activeCategoryObj
              ? activeCategoryObj.description
              : 'Browse confirmed categories spanning men’s clothing and fabrics, cotton fabrics, readymade garments, and dress materials.'}
          </p>

          <div className="mt-7 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="ambient-glass-panel flex flex-wrap items-center gap-1.5 rounded-2xl p-1.5">
              <button
                type="button"
                onClick={() => selectCategory('all')}
                className={`rounded-xl px-3.5 py-2 text-xs font-medium transition-all whitespace-nowrap cursor-pointer ${
                  selectedCategory === 'all'
                    ? 'bg-silver text-jet shadow-sm'
                    : 'text-silver-light hover:bg-charcoal'
                }`}
              >
                All Categories
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.slug}
                  type="button"
                  onClick={() => selectCategory(cat.slug)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-medium transition-all whitespace-nowrap cursor-pointer ${
                    selectedCategory === cat.slug
                      ? 'bg-silver text-jet shadow-sm'
                      : 'text-silver-light hover:bg-charcoal'
                  }`}
                >
                  {cat.shortName}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 sm:w-64 sm:flex-initial">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-silver-muted" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filter by name or SKU..."
                  className="h-10 w-full rounded-xl border border-charcoal-light bg-charcoal-dark pl-9 pr-3 text-sm text-platinum placeholder:text-silver-dim shadow-xs transition-colors focus:border-silver focus:outline-none"
                />
              </div>

              <div className="inline-flex h-10 items-center gap-2 rounded-xl border border-charcoal-light bg-charcoal-dark px-3 shadow-xs">
                <SlidersHorizontal className="h-3.5 w-3.5 text-silver-muted" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  aria-label="Sort products"
                  className="bg-charcoal-dark text-xs font-medium text-platinum focus:outline-none cursor-pointer"
                >
                  <option value="featured">Featured</option>
                  <option value="newest">New Arrivals</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                </select>
              </div>

              <label className="inline-flex h-10 items-center gap-2 rounded-xl border border-charcoal-light bg-charcoal-dark px-3 text-xs font-medium text-silver-light shadow-xs cursor-pointer whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={inStockOnly}
                  onChange={(e) => setInStockOnly(e.target.checked)}
                  className="accent-silver"
                />
                In stock only
              </label>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <p className="text-xs font-medium text-silver-muted tabular-nums">
          Showing {filteredProducts.length} {filteredProducts.length === 1 ? 'item' : 'items'}
        </p>

        {filteredProducts.length === 0 ? (
          <div className="editorial-card-surface mt-8 rounded-3xl p-12 text-center">
            <h2 className="font-display text-2xl font-semibold text-platinum">
              No matching products found
            </h2>
            <p className="mt-2 text-sm text-silver-muted">
              Try clearing your search term or switching to another confirmed category.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setInStockOnly(false);
                selectCategory('all');
              }}
              className="mt-6 rounded-xl bg-silver px-5 py-2.5 text-sm font-medium text-jet transition-colors hover:bg-platinum cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
