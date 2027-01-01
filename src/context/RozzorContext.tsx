import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  CartItem,
  Category,
  HeroBanner,
  HomeCollection,
  Product,
  Promotion,
  SiteSettings,
  StorageMode,
  TickerMessage,
  UserProfile,
} from '../shared/types.ts';
import { resolveProductDiscount } from '../shared/types.ts';
import { rozzorApi, setAuthToken } from '../services/api.ts';

const CART_STORAGE_KEY = 'rozzor_cart_v1';
const WISHLIST_STORAGE_KEY = 'rozzor_wishlist_v1';
const THEME_STORAGE_KEY = 'rozzor_theme_v1';

export type RozzorTheme = 'dark' | 'light';

interface ToastState {
  message: string;
  tone: 'info' | 'success' | 'error';
}

interface RozzorContextValue {
  pathname: string;
  search: string;
  navigate: (to: string) => void;
  user: UserProfile | null;
  setSession: (token: string | null, user: UserProfile | null) => void;
  signOut: () => void;
  categories: Category[];
  tickerMessages: TickerMessage[];
  promotions: Promotion[];
  banners: HeroBanner[];
  collections: HomeCollection[];
  products: Product[];
  settings: SiteSettings | null;
  storageMode: StorageMode;
  storeLoading: boolean;
  storeError: string | null;
  refreshStorefront: () => Promise<void>;
  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  cartDiscountTotal: number;
  cartTotal: number;
  addToCart: (productId: string, variantId?: string, quantity?: number) => void;
  updateCartQuantity: (itemId: string, quantity: number) => void;
  removeFromCart: (itemId: string) => void;
  clearCart: () => void;
  cartDrawerOpen: boolean;
  setCartDrawerOpen: (open: boolean) => void;
  contactModalOpen: boolean;
  setContactModalOpen: (open: boolean) => void;
  wishlist: string[];
  toggleWishlist: (productId: string) => void;
  isWishlisted: (productId: string) => boolean;
  quickViewProduct: Product | null;
  openQuickView: (product: Product) => void;
  closeQuickView: () => void;
  toast: ToastState | null;
  showToast: (message: string, tone?: ToastState['tone']) => void;
  dismissToast: () => void;
  theme: RozzorTheme;
  toggleTheme: () => void;
}

const RozzorContext = createContext<RozzorContextValue | null>(null);

function loadStoredArray<T>(key: string): T[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function RozzorProvider({ children }: { children: React.ReactNode }) {
  const [pathname, setPathname] = useState<string>(() => window.location.pathname || '/');
  const [search, setSearch] = useState<string>(() => window.location.search || '');

  const [user, setUser] = useState<UserProfile | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [tickerMessages, setTickerMessages] = useState<TickerMessage[]>([]);
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [banners, setBanners] = useState<HeroBanner[]>([]);
  const [collections, setCollections] = useState<HomeCollection[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [storageMode, setStorageMode] = useState<StorageMode>('dev_preview_memory');
  const [storeLoading, setStoreLoading] = useState<boolean>(true);
  const [storeError, setStoreError] = useState<string | null>(null);

  const [cart, setCart] = useState<CartItem[]>(() => loadStoredArray<CartItem>(CART_STORAGE_KEY));
  const [wishlist, setWishlist] = useState<string[]>(() => loadStoredArray<string>(WISHLIST_STORAGE_KEY));
  const [cartDrawerOpen, setCartDrawerOpen] = useState<boolean>(false);
  const [contactModalOpen, setContactModalOpen] = useState<boolean>(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [theme, setTheme] = useState<RozzorTheme>(() => {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      return saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });
  const skipNextCartSyncRef = useRef(false);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore quota error
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setPathname(window.location.pathname || '/');
      setSearch(window.location.search || '');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore quota error
    }
    if (user && !skipNextCartSyncRef.current) {
      void rozzorApi.saveCart(cart).catch(() => {
        // non-blocking sync failure
      });
    }
    skipNextCartSyncRef.current = false;
  }, [cart, user]);

  useEffect(() => {
    try {
      window.localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlist));
    } catch {
      // ignore quota error
    }
  }, [wishlist]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3400);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = useCallback((message: string, tone: ToastState['tone'] = 'info') => {
    setToast({ message, tone });
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  const navigate = useCallback((to: string) => {
    const [nextPath, nextQuery] = to.split('?');
    const normalizedPath = nextPath || '/';
    const normalizedSearch = nextQuery ? `?${nextQuery}` : '';
    if (window.location.pathname !== normalizedPath || window.location.search !== normalizedSearch) {
      window.history.pushState({}, '', `${normalizedPath}${normalizedSearch}`);
    }
    setPathname(normalizedPath);
    setSearch(normalizedSearch);
    setQuickViewProduct(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const refreshStorefront = useCallback(async () => {
    try {
      setStoreError(null);
      const data = await rozzorApi.getStorefront();
      setCategories(data.categories);
      setTickerMessages(data.tickerMessages);
      setPromotions(data.promotions);
      setBanners(data.banners);
      setCollections(data.collections);
      setProducts(data.products);
      setSettings(data.settings);
      setStorageMode(data.storageMode);
    } catch (err) {
      setStoreError(err instanceof Error ? err.message : 'Unable to load storefront catalog.');
    } finally {
      setStoreLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshStorefront();
  }, [refreshStorefront]);

  // Sync persisted cart & wishlist when signing in
  const setSession = useCallback((token: string | null, nextUser: UserProfile | null) => {
    setAuthToken(token);
    setUser(nextUser);
    if (token && nextUser) {
      Promise.all([rozzorApi.getCart(), rozzorApi.getWishlist()])
        .then(([cartRes, wishRes]) => {
          if (cartRes.items.length > 0) {
            skipNextCartSyncRef.current = true;
            setCart(cartRes.items);
          }
          if (wishRes.productIds.length > 0) {
            setWishlist((prev) => Array.from(new Set([...prev, ...wishRes.productIds])));
          }
        })
        .catch(() => {
          // keep local preferences
        });
    }
  }, []);

  const signOut = useCallback(() => {
    setAuthToken(null);
    setUser(null);
    showToast('Signed out cleanly.', 'info');
    if (
      pathname.startsWith('/ceo') ||
      pathname.startsWith('/manager') ||
      pathname.startsWith('/staff')
    ) {
      navigate('/');
    }
  }, [navigate, pathname, showToast]);

  const addToCart = useCallback(
    (productId: string, variantId?: string, quantity = 1) => {
      const product = products.find((p) => p.id === productId);
      if (!product) return;
      const chosenVariant =
        product.variants.find((v) => v.id === variantId) ?? product.variants[0];
      const maxStock = chosenVariant ? chosenVariant.stockQuantity : product.stockQuantity;
      if (maxStock <= 0) {
        showToast(`${product.name} is currently out of stock.`, 'error');
        return;
      }
      const finalVariantId = chosenVariant?.id ?? 'default';

      setCart((prev) => {
        const existingIndex = prev.findIndex(
          (item) => item.productId === productId && item.variantId === finalVariantId
        );
        if (existingIndex >= 0) {
          const next = [...prev];
          const updatedQty = Math.min(maxStock, next[existingIndex].quantity + quantity);
          next[existingIndex] = { ...next[existingIndex], quantity: updatedQty };
          return next;
        }
        return [
          ...prev,
          {
            id: `${productId}-${finalVariantId}`,
            productId,
            variantId: finalVariantId,
            quantity: Math.min(maxStock, quantity),
          },
        ];
      });
      showToast(`Added ${product.name} to cart.`, 'success');
    },
    [products, showToast]
  );

  const updateCartQuantity = useCallback(
    (itemId: string, quantity: number) => {
      if (quantity <= 0) {
        setCart((prev) => prev.filter((item) => item.id !== itemId));
        return;
      }
      setCart((prev) =>
        prev.map((item) => {
          if (item.id !== itemId) return item;
          const product = products.find((p) => p.id === item.productId);
          const variant = product?.variants.find((v) => v.id === item.variantId) ?? product?.variants[0];
          const maxStock = variant ? variant.stockQuantity : product?.stockQuantity ?? quantity;
          return { ...item, quantity: Math.min(Math.max(1, maxStock), quantity) };
        })
      );
    },
    [products]
  );

  const removeFromCart = useCallback((itemId: string) => {
    setCart((prev) => prev.filter((item) => item.id !== itemId));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const toggleWishlist = useCallback(
    (productId: string) => {
      const product = products.find((p) => p.id === productId);
      setWishlist((prev) => {
        if (prev.includes(productId)) {
          if (product) showToast(`Removed ${product.name} from wishlist.`, 'info');
          return prev.filter((id) => id !== productId);
        }
        if (product) showToast(`Saved ${product.name} to wishlist.`, 'success');
        return [...prev, productId];
      });
      if (user) {
        void rozzorApi.toggleWishlist(productId).catch(() => {
          // keep local state responsive
        });
      }
    },
    [products, showToast, user]
  );

  const isWishlisted = useCallback((productId: string) => wishlist.includes(productId), [wishlist]);

  const cartCount = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);

  const { cartSubtotal, cartDiscountTotal, cartTotal } = useMemo(() => {
    let sub = 0;
    let disc = 0;
    for (const item of cart) {
      const product = products.find((p) => p.id === item.productId);
      if (!product) continue;
      const variant = product.variants.find((v) => v.id === item.variantId) ?? product.variants[0];
      const unitPrice = variant ? variant.priceInr : product.basePriceInr;
      sub += unitPrice * item.quantity;
      const resolved = resolveProductDiscount(unitPrice, product.categorySlug, promotions);
      if (resolved) {
        disc += (unitPrice - resolved.discountedPriceInr) * item.quantity;
      }
    }
    return { cartSubtotal: sub, cartDiscountTotal: disc, cartTotal: Math.max(0, sub - disc) };
  }, [cart, products, promotions]);

  const openQuickView = useCallback((product: Product) => setQuickViewProduct(product), []);
  const closeQuickView = useCallback(() => setQuickViewProduct(null), []);

  const value = useMemo<RozzorContextValue>(
    () => ({
      pathname,
      search,
      navigate,
      user,
      setSession,
      signOut,
      categories,
      tickerMessages,
      promotions,
      banners,
      collections,
      products,
      settings,
      storageMode,
      storeLoading,
      storeError,
      refreshStorefront,
      cart,
      cartCount,
      cartSubtotal,
      cartDiscountTotal,
      cartTotal,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      cartDrawerOpen,
      setCartDrawerOpen,
      contactModalOpen,
      setContactModalOpen,
      wishlist,
      toggleWishlist,
      isWishlisted,
      quickViewProduct,
      openQuickView,
      closeQuickView,
      toast,
      showToast,
      dismissToast,
      theme,
      toggleTheme,
    }),
    [
      pathname,
      search,
      navigate,
      user,
      setSession,
      signOut,
      categories,
      tickerMessages,
      promotions,
      banners,
      collections,
      products,
      settings,
      storageMode,
      storeLoading,
      storeError,
      refreshStorefront,
      cart,
      cartCount,
      cartSubtotal,
      cartDiscountTotal,
      cartTotal,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      cartDrawerOpen,
      contactModalOpen,
      wishlist,
      toggleWishlist,
      isWishlisted,
      quickViewProduct,
      openQuickView,
      closeQuickView,
      toast,
      showToast,
      dismissToast,
      theme,
      toggleTheme,
    ]
  );

  return <RozzorContext.Provider value={value}>{children}</RozzorContext.Provider>;
}

export function useRozzor(): RozzorContextValue {
  const ctx = useContext(RozzorContext);
  if (!ctx) throw new Error('useRozzor must be used within RozzorProvider');
  return ctx;
}
