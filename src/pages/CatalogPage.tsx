import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useRozzor } from '../context/RozzorContext.tsx';
import { ProductCard } from '../components/ProductCard.tsx';
import { ProductCarousel } from '../components/ProductCarousel.tsx';
import { SafeImage } from '../components/SafeImage.tsx';
import { AmbientBackdrop } from '../components/AmbientBackdrop.tsx';
import { rozzorApi } from '../services/api.ts';
import { applySeoMeta } from '../lib/seo.ts';
import {
  CATEGORY_LABELS,
  formatInr,
  resolveEffectiveDiscount,
  type Category,
  type CategorySlug,
  type Product,
} from '../shared/types.ts';

type SortOption = 'recommended' | 'newest' | 'price_asc' | 'price_desc' | 'popularity';
type AvailabilityFilter = 'all' | 'in_stock' | 'low_stock' | 'out_of_stock';

interface FilterDraft {
  category: CategorySlug | 'all';
  minPrice: string;
  maxPrice: string;
  sizes: string[];
  colors: string[];
  availability: AvailabilityFilter;
  featuredOnly: boolean;
  discountedOnly: boolean;
}

const DEFAULT_DRAFT: FilterDraft = {
  category: 'all',
  minPrice: '',
  maxPrice: '',
  sizes: [],
  colors: [],
  availability: 'all',
  featuredOnly: false,
  discountedOnly: false,
};

function getEffectivePrice(product: Product, promotions: ReturnType<typeof useRozzor>['promotions']): number {
  const disc = resolveEffectiveDiscount(product.basePriceInr, product, promotions);
  return disc ? disc.discountedPriceInr : product.basePriceInr;
}

export function CatalogPage() {
  const {
    categories,
    products,
    promotions,
    popularityCounts,
    recentlyViewedIds,
    search,
    navigate,
    storeLoading,
    storeError,
    refreshStorefront,
  } = useRozzor();

  const params = useMemo(() => new URLSearchParams(search), [search]);
  const urlCategory = (params.get('category') ?? 'all') as CategorySlug | 'all';
  const urlQuery = params.get('q') ?? '';
  const urlSort = (params.get('sort') ?? '') as SortOption;
  const urlFilter = params.get('filter') ?? '';

  const [selectedCategory, setSelectedCategory] = useState<CategorySlug | 'all'>(urlCategory);
  const [query, setQuery] = useState(urlQuery);
  const [sortBy, setSortBy] = useState<SortOption>(
    urlSort === 'newest' || urlSort === 'price_asc' || urlSort === 'price_desc' ? urlSort : 'recommended'
  );
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [selectedSizes, setSelectedSizes] = useState<string[]>([]);
  const [selectedColors, setSelectedColors] = useState<string[]>([]);
  const [availability, setAvailability] = useState<AvailabilityFilter>('all');
  const [featuredOnly, setFeaturedOnly] = useState(urlFilter === 'featured');
  const [discountedOnly, setDiscountedOnly] = useState(urlFilter === 'discounted');

  // Mobile filter drawer state
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [draft, setDraft] = useState<FilterDraft>(DEFAULT_DRAFT);

  // Live search suggestions
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<{
    products: Array<{
      id: string;
      slug: string;
      name: string;
      categorySlug: CategorySlug;
      subcategory: string;
      basePriceInr: number;
      discountPriceInr: number | null;
      image: string;
    }>;
    categories: Category[];
  }>({ products: [], categories: [] });

  useEffect(() => {
    applySeoMeta({
      title: urlCategory !== 'all' ? `${CATEGORY_LABELS[urlCategory] ?? 'Shop'} — ROZZOR` : 'Shop All Garments & Fabrics — ROZZOR',
      description: 'Browse ROZZOR menswear fabrics, cotton weaves, readymade shirts, hoodies, cargos, and suiting sets.',
    });
  }, [urlCategory]);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions({ products: [], categories: [] });
      return;
    }
    const timer = window.setTimeout(() => {
      rozzorApi
        .getSearchSuggestions(trimmed)
        .then((res) => setSuggestions(res))
        .catch(() => {});
    }, 180);
    return () => window.clearTimeout(timer);
  }, [query]);

  // Sync URL changes (e.g. clicking category link from header or homepage)
  useEffect(() => {
    setSelectedCategory(urlCategory);
    setQuery(urlQuery);
    if (urlFilter === 'featured') setFeaturedOnly(true);
    if (urlFilter === 'discounted') setDiscountedOnly(true);
  }, [urlCategory, urlQuery, urlFilter]);

  useEffect(() => {
    if (!mobileDrawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileDrawerOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileDrawerOpen]);

  const hasGenuinePopularity = useMemo(
    () => Object.values(popularityCounts).some((count) => count > 0),
    [popularityCounts]
  );

  // Derived catalog facets
  const priceBounds = useMemo(() => {
    if (products.length === 0) return { min: 0, max: 5000 };
    const vals = products.map((p) => getEffectivePrice(p, promotions));
    return {
      min: Math.floor(Math.min(...vals) / 100) * 100,
      max: Math.ceil(Math.max(...vals) / 100) * 100,
    };
  }, [products, promotions]);

  const availableSizes = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) {
      for (const v of p.variants) {
        const s = v.size.trim();
        if (s) set.add(s);
      }
    }
    const order = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL', '28', '30', '32', '34', '36', '38', '40', '42', 'Free Size'];
    return Array.from(set).sort((a, b) => {
      const ia = order.indexOf(a);
      const ib = order.indexOf(b);
      if (ia >= 0 && ib >= 0) return ia - ib;
      if (ia >= 0) return -1;
      if (ib >= 0) return 1;
      return a.localeCompare(b);
    });
  }, [products]);

  const availableColors = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of products) {
      for (const v of p.variants) {
        const name = v.colorName.trim();
        if (!name) continue;
        if (!map.has(name)) map.set(name, v.colorHex || '#111111');
      }
    }
    return Array.from(map.entries())
      .map(([name, hex]) => ({ name, hex }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [products]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: products.length };
    for (const p of products) {
      counts[p.categorySlug] = (counts[p.categorySlug] ?? 0) + 1;
    }
    return counts;
  }, [products]);

  const selectCategory = (slug: CategorySlug | 'all') => {
    setSelectedCategory(slug);
    const next = new URLSearchParams();
    if (slug !== 'all') next.set('category', slug);
    if (query.trim()) next.set('q', query.trim());
    const qs = next.toString();
    navigate(qs ? `/catalog?${qs}` : '/catalog');
  };

  const toggleSize = (size: string) => {
    setSelectedSizes((prev) =>
      prev.includes(size) ? prev.filter((s) => s !== size) : [...prev, size]
    );
  };

  const toggleColor = (color: string) => {
    setSelectedColors((prev) =>
      prev.includes(color) ? prev.filter((c) => c !== color) : [...prev, color]
    );
  };

  const clearAllFilters = () => {
    setQuery('');
    setMinPrice('');
    setMaxPrice('');
    setSelectedSizes([]);
    setSelectedColors([]);
    setAvailability('all');
    setFeaturedOnly(false);
    setDiscountedOnly(false);
    setSortBy('recommended');
    selectCategory('all');
  };

  const openMobileDrawer = () => {
    setDraft({
      category: selectedCategory,
      minPrice,
      maxPrice,
      sizes: [...selectedSizes],
      colors: [...selectedColors],
      availability,
      featuredOnly,
      discountedOnly,
    });
    setMobileDrawerOpen(true);
  };

  const applyMobileDrawer = () => {
    setSelectedCategory(draft.category);
    setMinPrice(draft.minPrice);
    setMaxPrice(draft.maxPrice);
    setSelectedSizes(draft.sizes);
    setSelectedColors(draft.colors);
    setAvailability(draft.availability);
    setFeaturedOnly(draft.featuredOnly);
    setDiscountedOnly(draft.discountedOnly);
    setMobileDrawerOpen(false);
    const next = new URLSearchParams();
    if (draft.category !== 'all') next.set('category', draft.category);
    if (query.trim()) next.set('q', query.trim());
    const qs = next.toString();
    window.history.replaceState({}, '', qs ? `/catalog?${qs}` : '/catalog');
  };

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    const minP = minPrice.trim() !== '' && Number.isFinite(Number(minPrice)) ? Number(minPrice) : null;
    const maxP = maxPrice.trim() !== '' && Number.isFinite(Number(maxPrice)) ? Number(maxPrice) : null;

    let list = products.filter((p) => {
      if (selectedCategory !== 'all' && p.categorySlug !== selectedCategory) return false;

      if (availability === 'in_stock' && p.stockQuantity <= 0) return false;
      if (
        availability === 'low_stock' &&
        !(p.stockQuantity > 0 && p.stockQuantity <= p.lowStockThreshold)
      ) {
        return false;
      }
      if (availability === 'out_of_stock' && p.stockQuantity > 0) return false;

      if (featuredOnly && !p.isFeatured) return false;

      const discount = resolveEffectiveDiscount(p.basePriceInr, p, promotions);
      if (discountedOnly && !discount) return false;

      const effPrice = discount ? discount.discountedPriceInr : p.basePriceInr;
      if (minP !== null && effPrice < minP) return false;
      if (maxP !== null && effPrice > maxP) return false;

      if (selectedSizes.length > 0) {
        const hasSize = p.variants.some((v) => selectedSizes.includes(v.size.trim()));
        if (!hasSize) return false;
      }

      if (selectedColors.length > 0) {
        const hasColor = p.variants.some((v) => selectedColors.includes(v.colorName.trim()));
        if (!hasColor) return false;
      }

      if (!q) return true;
      const categoryLabel = (CATEGORY_LABELS[p.categorySlug] ?? '').toLowerCase();
      const variantMatch = p.variants.some(
        (v) =>
          v.size.toLowerCase().includes(q) ||
          v.colorName.toLowerCase().includes(q) ||
          v.label.toLowerCase().includes(q)
      );
      const specMatch = p.specifications.some(
        (s) => s.label.toLowerCase().includes(q) || s.value.toLowerCase().includes(q)
      );
      return (
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.subcategory.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        categoryLabel.includes(q) ||
        variantMatch ||
        specMatch
      );
    });

    if (sortBy === 'price_asc') {
      list = [...list].sort(
        (a, b) => getEffectivePrice(a, promotions) - getEffectivePrice(b, promotions)
      );
    } else if (sortBy === 'price_desc') {
      list = [...list].sort(
        (a, b) => getEffectivePrice(b, promotions) - getEffectivePrice(a, promotions)
      );
    } else if (sortBy === 'newest') {
      list = [...list].sort((a, b) => {
        const diff = Number(b.isNewArrival) - Number(a.isNewArrival);
        if (diff !== 0) return diff;
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });
    } else if (sortBy === 'popularity' && hasGenuinePopularity) {
      list = [...list].sort((a, b) => {
        const popDiff = (popularityCounts[b.id] ?? 0) - (popularityCounts[a.id] ?? 0);
        if (popDiff !== 0) return popDiff;
        return Number(b.isPopular) - Number(a.isPopular);
      });
    } else {
      list = [...list].sort((a, b) => {
        const scoreA =
          (a.isFeatured ? 4 : 0) +
          (a.isPopular ? 2 : 0) +
          (popularityCounts[a.id] ? 1 : 0) +
          (a.stockQuantity > 0 ? 1 : 0);
        const scoreB =
          (b.isFeatured ? 4 : 0) +
          (b.isPopular ? 2 : 0) +
          (popularityCounts[b.id] ? 1 : 0) +
          (b.stockQuantity > 0 ? 1 : 0);
        return scoreB - scoreA;
      });
    }

    return list;
  }, [
    products,
    promotions,
    popularityCounts,
    hasGenuinePopularity,
    selectedCategory,
    availability,
    featuredOnly,
    discountedOnly,
    minPrice,
    maxPrice,
    selectedSizes,
    selectedColors,
    query,
    sortBy,
  ]);

  // Active filter chips
  const activeChips = useMemo(() => {
    const chips: Array<{ key: string; label: string; onRemove: () => void }> = [];
    if (selectedCategory !== 'all') {
      chips.push({
        key: 'category',
        label: CATEGORY_LABELS[selectedCategory] ?? selectedCategory,
        onRemove: () => selectCategory('all'),
      });
    }
    if (query.trim()) {
      chips.push({
        key: 'query',
        label: `Search: "${query.trim()}"`,
        onRemove: () => setQuery(''),
      });
    }
    if (minPrice.trim() || maxPrice.trim()) {
      const label =
        minPrice && maxPrice
          ? `${formatInr(Number(minPrice))} – ${formatInr(Number(maxPrice))}`
          : minPrice
            ? `From ${formatInr(Number(minPrice))}`
            : `Up to ${formatInr(Number(maxPrice))}`;
      chips.push({
        key: 'price',
        label,
        onRemove: () => {
          setMinPrice('');
          setMaxPrice('');
        },
      });
    }
    for (const s of selectedSizes) {
      chips.push({
        key: `size-${s}`,
        label: `Size: ${s}`,
        onRemove: () => toggleSize(s),
      });
    }
    for (const c of selectedColors) {
      chips.push({
        key: `color-${c}`,
        label: `Colour: ${c}`,
        onRemove: () => toggleColor(c),
      });
    }
    if (availability !== 'all') {
      const labels: Record<AvailabilityFilter, string> = {
        all: 'All',
        in_stock: 'In Stock',
        low_stock: 'Low Stock',
        out_of_stock: 'Out of Stock',
      };
      chips.push({
        key: 'availability',
        label: labels[availability],
        onRemove: () => setAvailability('all'),
      });
    }
    if (featuredOnly) {
      chips.push({
        key: 'featured',
        label: 'Featured',
        onRemove: () => setFeaturedOnly(false),
      });
    }
    if (discountedOnly) {
      chips.push({
        key: 'discounted',
        label: 'On Discount',
        onRemove: () => setDiscountedOnly(false),
      });
    }
    return chips;
  }, [
    selectedCategory,
    query,
    minPrice,
    maxPrice,
    selectedSizes,
    selectedColors,
    availability,
    featuredOnly,
    discountedOnly,
  ]);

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
  const filterCount = activeChips.filter((c) => c.key !== 'query').length;

  const renderFilterSections = (mode: 'desktop' | 'mobile') => {
    const curCategory = mode === 'desktop' ? selectedCategory : draft.category;
    const curMin = mode === 'desktop' ? minPrice : draft.minPrice;
    const curMax = mode === 'desktop' ? maxPrice : draft.maxPrice;
    const curSizes = mode === 'desktop' ? selectedSizes : draft.sizes;
    const curColors = mode === 'desktop' ? selectedColors : draft.colors;
    const curAvail = mode === 'desktop' ? availability : draft.availability;
    const curFeatured = mode === 'desktop' ? featuredOnly : draft.featuredOnly;
    const curDiscounted = mode === 'desktop' ? discountedOnly : draft.discountedOnly;

    const setCat = (val: CategorySlug | 'all') =>
      mode === 'desktop' ? selectCategory(val) : setDraft((d) => ({ ...d, category: val }));
    const setMin = (val: string) =>
      mode === 'desktop' ? setMinPrice(val) : setDraft((d) => ({ ...d, minPrice: val }));
    const setMax = (val: string) =>
      mode === 'desktop' ? setMaxPrice(val) : setDraft((d) => ({ ...d, maxPrice: val }));
    const onToggleSize = (size: string) =>
      mode === 'desktop'
        ? toggleSize(size)
        : setDraft((d) => ({
            ...d,
            sizes: d.sizes.includes(size) ? d.sizes.filter((s) => s !== size) : [...d.sizes, size],
          }));
    const onToggleColor = (color: string) =>
      mode === 'desktop'
        ? toggleColor(color)
        : setDraft((d) => ({
            ...d,
            colors: d.colors.includes(color)
              ? d.colors.filter((c) => c !== color)
              : [...d.colors, color],
          }));
    const setAvail = (val: AvailabilityFilter) =>
      mode === 'desktop' ? setAvailability(val) : setDraft((d) => ({ ...d, availability: val }));
    const setFeat = (val: boolean) =>
      mode === 'desktop' ? setFeaturedOnly(val) : setDraft((d) => ({ ...d, featuredOnly: val }));
    const setDisc = (val: boolean) =>
      mode === 'desktop' ? setDiscountedOnly(val) : setDraft((d) => ({ ...d, discountedOnly: val }));

    return (
      <div className="space-y-6">
        {/* Category */}
        <div>
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-silver">
            Category
          </h3>
          <div className="mt-2.5 flex flex-col gap-1">
            <button
              type="button"
              onClick={() => setCat('all')}
              className={`flex items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                curCategory === 'all'
                  ? 'bg-silver text-jet font-semibold'
                  : 'text-silver-light hover:bg-charcoal'
              }`}
            >
              <span>All Categories</span>
              <span className="font-mono-tabular opacity-75">{categoryCounts.all ?? 0}</span>
            </button>
            {categories.map((cat) => (
              <button
                key={cat.slug}
                type="button"
                onClick={() => setCat(cat.slug)}
                className={`flex items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                  curCategory === cat.slug
                    ? 'bg-silver text-jet font-semibold'
                    : 'text-silver-light hover:bg-charcoal'
                }`}
              >
                <span className="truncate">{cat.shortName}</span>
                <span className="font-mono-tabular opacity-75">
                  {categoryCounts[cat.slug] ?? 0}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Price Range */}
        <div className="border-t border-charcoal pt-5">
          <div className="flex items-center justify-between">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-silver">
              Price Range (INR)
            </h3>
            <span className="font-mono-tabular text-[11px] text-silver-dim">
              Max {formatInr(curMax ? Number(curMax) : priceBounds.max)}
            </span>
          </div>
          <input
            type="range"
            min={priceBounds.min}
            max={Math.max(priceBounds.min + 100, priceBounds.max)}
            step={100}
            value={curMax ? Number(curMax) : priceBounds.max}
            onChange={(e) => setMax(e.target.value)}
            aria-label="Maximum price filter"
            className="mt-3 w-full accent-silver cursor-pointer"
          />
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div>
              <label className="sr-only" htmlFor={`${mode}-min-price`}>
                Minimum price
              </label>
              <input
                id={`${mode}-min-price`}
                type="number"
                min={0}
                value={curMin}
                onChange={(e) => setMin(e.target.value)}
                placeholder={`Min (${priceBounds.min})`}
                className="h-9 w-full rounded-lg border border-charcoal-light bg-jet px-2.5 font-mono-tabular text-xs text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
              />
            </div>
            <div>
              <label className="sr-only" htmlFor={`${mode}-max-price`}>
                Maximum price
              </label>
              <input
                id={`${mode}-max-price`}
                type="number"
                min={0}
                value={curMax}
                onChange={(e) => setMax(e.target.value)}
                placeholder={`Max (${priceBounds.max})`}
                className="h-9 w-full rounded-lg border border-charcoal-light bg-jet px-2.5 font-mono-tabular text-xs text-platinum placeholder:text-silver-dim focus:border-silver focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Sizes */}
        {availableSizes.length > 0 && (
          <div className="border-t border-charcoal pt-5">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-silver">
              Sizes &amp; Cuts
            </h3>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {availableSizes.map((size) => {
                const active = curSizes.includes(size);
                return (
                  <button
                    key={size}
                    type="button"
                    onClick={() => onToggleSize(size)}
                    className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors cursor-pointer ${
                      active
                        ? 'border-silver bg-silver text-jet font-semibold'
                        : 'border-charcoal-light bg-jet text-silver-light hover:bg-charcoal'
                    }`}
                  >
                    {size}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Colours */}
        {availableColors.length > 0 && (
          <div className="border-t border-charcoal pt-5">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-silver">
              Colours
            </h3>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {availableColors.map((col) => {
                const active = curColors.includes(col.name);
                return (
                  <button
                    key={col.name}
                    type="button"
                    onClick={() => onToggleColor(col.name)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors cursor-pointer ${
                      active
                        ? 'border-silver bg-silver text-jet font-semibold'
                        : 'border-charcoal-light bg-jet text-silver-light hover:bg-charcoal'
                    }`}
                  >
                    <span
                      className="inline-flex h-3 w-3 shrink-0 items-center justify-center rounded-full border border-silver/50"
                      style={{ backgroundColor: col.hex }}
                      aria-hidden="true"
                    >
                      {active && <Check className="h-2 w-2 text-white mix-blend-difference" strokeWidth={3} />}
                    </span>
                    <span>{col.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Availability */}
        <div className="border-t border-charcoal pt-5">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-silver">
            Availability
          </h3>
          <div className="mt-2.5 flex flex-col gap-1.5 text-xs">
            {(
              [
                ['all', 'All Items'],
                ['in_stock', 'In Stock Only'],
                ['low_stock', 'Low Stock (Last Few)'],
                ['out_of_stock', 'Out of Stock'],
              ] as const
            ).map(([val, label]) => (
              <label
                key={val}
                className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-silver-light hover:bg-charcoal cursor-pointer"
              >
                <input
                  type="radio"
                  name={`${mode}-availability`}
                  checked={curAvail === val}
                  onChange={() => setAvail(val)}
                  className="accent-silver"
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Highlights */}
        <div className="border-t border-charcoal pt-5">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-silver">
            Collections &amp; Offers
          </h3>
          <div className="mt-2.5 flex flex-col gap-2 text-xs">
            <label className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-silver-light hover:bg-charcoal cursor-pointer">
              <input
                type="checkbox"
                checked={curFeatured}
                onChange={(e) => setFeat(e.target.checked)}
                className="accent-silver"
              />
              <span>Featured products</span>
            </label>
            <label className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-silver-light hover:bg-charcoal cursor-pointer">
              <input
                type="checkbox"
                checked={curDiscounted}
                onChange={(e) => setDisc(e.target.checked)}
                className="accent-silver"
              />
              <span>Discounted items only</span>
            </label>
          </div>
        </div>
      </div>
    );
  };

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
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-silver-dim">
            ROZZOR Menswear Archive
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-platinum sm:text-5xl">
            {activeCategoryObj ? activeCategoryObj.name : 'All Garments & Cloth'}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-silver-muted">
            {activeCategoryObj
              ? activeCategoryObj.description
              : 'Tailored cotton shirting, raw yardage bolts, hoodies, cargos, shirts, and unstitched menswear suiting.'}
          </p>

          {/* Search + Sort + Mobile Filter Button */}
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-silver-muted" />
              <input
                type="search"
                value={query}
                onFocus={() => setSuggestionsOpen(true)}
                onBlur={() => window.setTimeout(() => setSuggestionsOpen(false), 180)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSuggestionsOpen(true);
                }}
                placeholder="Search by name, SKU, fabric, size, or colour..."
                aria-label="Search products"
                className="h-11 w-full rounded-xl border border-charcoal-light bg-charcoal-dark pl-10 pr-9 text-sm text-platinum placeholder:text-silver-dim shadow-xs transition-colors focus:border-silver focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setSuggestions({ products: [], categories: [] });
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-silver-muted hover:text-platinum cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="h-4 w-4" />
                </button>
              )}

              {suggestionsOpen &&
                query.trim().length >= 2 &&
                (suggestions.products.length > 0 || suggestions.categories.length > 0) && (
                  <div className="rozzor-glass-surface absolute left-0 right-0 top-[calc(100%+6px)] z-40 overflow-hidden rounded-2xl border border-charcoal-light shadow-2xl">
                    {suggestions.categories.length > 0 && (
                      <div className="border-b border-charcoal px-3 py-2">
                        <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-silver-dim">
                          Categories
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {suggestions.categories.map((cat) => (
                            <button
                              key={cat.slug}
                              type="button"
                              onMouseDown={() => {
                                setSuggestionsOpen(false);
                                selectCategory(cat.slug);
                              }}
                              className="rounded-lg border border-charcoal-light bg-jet px-2.5 py-1 text-xs text-platinum hover:border-silver cursor-pointer"
                            >
                              {cat.name}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    {suggestions.products.length > 0 && (
                      <ul className="divide-y divide-charcoal">
                        {suggestions.products.map((sp) => (
                          <li key={sp.id}>
                            <button
                              type="button"
                              onMouseDown={() => {
                                setSuggestionsOpen(false);
                                navigate(`/product/${sp.slug}`);
                              }}
                              className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left hover:bg-charcoal cursor-pointer"
                            >
                              <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-jet">
                                <SafeImage src={sp.image} alt={sp.name} className="h-full w-full object-cover" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-semibold text-platinum">{sp.name}</p>
                                <p className="text-[11px] text-silver-muted">{sp.subcategory}</p>
                              </div>
                              <span className="font-mono-tabular text-xs font-semibold text-platinum">
                                {formatInr(sp.discountPriceInr ?? sp.basePriceInr)}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
            </div>

            <button
              type="button"
              onClick={openMobileDrawer}
              className="rozzor-glass-btn inline-flex h-11 items-center gap-2 rounded-xl px-4 text-xs font-semibold lg:hidden cursor-pointer"
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span>Filters{filterCount > 0 ? ` (${filterCount})` : ''}</span>
            </button>

            <div className="inline-flex h-11 items-center gap-2 rounded-xl border border-charcoal-light bg-charcoal-dark px-3.5 shadow-xs">
              <span className="text-[11px] font-medium text-silver-muted">Sort</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Sort products"
                className="bg-charcoal-dark text-xs font-semibold text-platinum focus:outline-none cursor-pointer"
              >
                <option value="recommended">Recommended</option>
                <option value="newest">Newest Arrivals</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                {hasGenuinePopularity && (
                  <option value="popularity">Popularity (Sales)</option>
                )}
              </select>
            </div>
          </div>

          {/* Active filter chips */}
          {activeChips.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {activeChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={chip.onRemove}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-silver/40 bg-charcoal-dark px-2.5 py-1 text-xs font-medium text-platinum transition-colors hover:bg-charcoal cursor-pointer"
                >
                  <span>{chip.label}</span>
                  <X className="h-3 w-3 opacity-75" />
                </button>
              ))}
              <button
                type="button"
                onClick={clearAllFilters}
                className="ml-1 text-xs font-semibold text-silver underline decoration-silver/50 underline-offset-2 hover:text-platinum cursor-pointer"
              >
                Clear all
              </button>
            </div>
          )}
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-[260px_1fr] lg:items-start">
          {/* Desktop Left Filter Sidebar */}
          <aside
            aria-label="Product filters"
            className="editorial-card-surface rozzor-squircle sticky top-24 hidden p-5 lg:block"
          >
            <div className="mb-4 flex items-center justify-between border-b border-charcoal pb-3">
              <div className="inline-flex items-center gap-2 text-sm font-semibold text-platinum">
                <SlidersHorizontal className="h-4 w-4 text-silver" />
                <span>Filters</span>
              </div>
              {activeChips.length > 0 && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="text-[11px] font-semibold text-silver hover:text-platinum cursor-pointer"
                >
                  Clear All
                </button>
              )}
            </div>
            {renderFilterSections('desktop')}
          </aside>

          {/* Product Grid Column */}
          <div>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium text-silver-muted tabular-nums">
                Showing <strong className="text-platinum">{filteredProducts.length}</strong> of{' '}
                {products.length} {products.length === 1 ? 'product' : 'products'}
              </p>
              {!hasGenuinePopularity && (
                <p className="text-[11px] text-silver-dim">
                  Popularity sort unlocks automatically as orders are recorded.
                </p>
              )}
            </div>

            {filteredProducts.length === 0 ? (
              <div className="editorial-card-surface rozzor-squircle rounded-3xl p-12 text-center">
                <h2 className="font-display text-2xl font-semibold text-platinum">
                  No matching products found
                </h2>
                <p className="mx-auto mt-2 max-w-md text-sm text-silver-muted">
                  None of our catalog items match this exact combination of search and filters. Try broadening your price range, clearing selected sizes or colours, or resetting all filters.
                </p>
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="rozzor-glass-btn-solid rozzor-squircle-sm mt-6 px-5 py-2.5 text-sm font-semibold cursor-pointer"
                >
                  Clear All Filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {filteredProducts.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {recentlyViewedIds.length > 0 && (() => {
        const recent = recentlyViewedIds
          .map((id) => products.find((p) => p.id === id))
          .filter((p): p is Product => Boolean(p))
          .slice(0, 8);
        if (recent.length === 0) return null;
        return (
          <div className="mt-10 border-t border-charcoal pt-8">
            <ProductCarousel
              eyebrow="Your History"
              title="Recently Viewed"
              subtitle="Pick up where you left off across fabrics and menswear drops."
              products={recent}
              onViewAll={() => navigate('/catalog')}
            />
          </div>
        );
      })()}

      {/* Mobile Slide-Over Filter Drawer */}
      {mobileDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile product filters"
        >
          <button
            type="button"
            className="fixed inset-0 bg-jet-deep/75 backdrop-blur-[2px] cursor-pointer"
            onClick={() => setMobileDrawerOpen(false)}
            aria-label="Close filter drawer backdrop"
          />

          <aside className="rozzor-drawer-in relative z-10 flex h-full w-full max-w-sm flex-col border-l border-charcoal bg-jet shadow-2xl">
            <div className="flex items-center justify-between border-b border-charcoal px-5 py-4">
              <div className="inline-flex items-center gap-2 font-display text-lg font-semibold text-platinum">
                <SlidersHorizontal className="h-4 w-4 text-silver" />
                <span>Filter Products</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="rozzor-squircle-xs inline-flex h-9 w-9 items-center justify-center text-silver-light hover:bg-charcoal cursor-pointer"
                aria-label="Close filters"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-5">
              {renderFilterSections('mobile')}
            </div>

            <div className="grid grid-cols-2 gap-3 border-t border-charcoal bg-charcoal-dark p-4">
              <button
                type="button"
                onClick={() => {
                  setDraft(DEFAULT_DRAFT);
                  clearAllFilters();
                  setMobileDrawerOpen(false);
                }}
                className="rozzor-glass-btn rozzor-squircle-sm min-h-[44px] px-4 text-xs font-semibold cursor-pointer"
              >
                Clear All
              </button>
              <button
                type="button"
                onClick={applyMobileDrawer}
                className="rozzor-glass-btn-solid rozzor-squircle-sm min-h-[44px] px-4 text-xs font-semibold cursor-pointer"
              >
                Apply Filters
              </button>
            </div>
          </aside>
        </div>
      )}
    </main>
  );
}
