import type {
  AuditLogEntry,
  AuthProvider,
  BillingInvoice,
  CartItem,
  CategorySlug,
  CeoCustomerSummary,
  EmailNotificationRecord,
  HeroBanner,
  HomeCollection,
  Order,
  OrderStatus,
  PortalRole,
  Product,
  ProductStatus,
  Promotion,
  RestockRequest,
  RestockStatus,
  Shop,
  SiteSettings,
  StaffPermission,
  StorageMode,
  StorefrontPayload,
  SupabaseReadinessStatus,
  TickerMessage,
  UserProfile,
} from '../shared/types.ts';

// Strictly in-memory session token (never stored in localStorage/sessionStorage).
let authToken: string | null = null;

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string> | undefined) ?? {}),
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const response = await fetch(path, {
    ...options,
    headers,
  });

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const message =
      data && typeof data === 'object' && 'error' in data && typeof data.error === 'string'
        ? data.error
        : 'Unable to complete the request.';
    throw new ApiError(message, response.status);
  }

  return data as T;
}

export const rozzorApi = {
  // Storefront
  getStorefront: () => apiRequest<StorefrontPayload>('/api/storefront'),
  getProductBySlug: (slug: string) =>
    apiRequest<{ product: Product }>(`/api/products/${encodeURIComponent(slug)}`),

  // Auth
  getBootstrapStatus: () =>
    apiRequest<{
      ceoSetupRequired: boolean;
      envPasscodeConfigured: boolean;
      previewAuthAllowed: boolean;
      supabaseMode: StorageMode;
    }>('/api/auth/bootstrap-status'),
  requestEmailVerification: (payload: { email: string; fullName?: string }) =>
    apiRequest<{
      sent: boolean;
      email: string;
      expiresInMinutes: number;
      previewCode?: string;
      transport: string;
    }>('/api/auth/request-email-verification', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  verifyEmailCode: (payload: { email: string; code: string }) =>
    apiRequest<{ verified: boolean; email: string }>('/api/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getOAuthProviders: () =>
    apiRequest<{
      providers: Record<Exclude<AuthProvider, 'email'>, boolean>;
      callbackUri: string;
    }>('/api/auth/oauth/providers'),
  getOAuthUrl: (provider: Exclude<AuthProvider, 'email'>) =>
    fetch(`/api/auth/oauth/${encodeURIComponent(provider)}/url`, {
      credentials: 'include',
    }).then(async (res) => {
      const data = (await res.json()) as {
        url?: string;
        error?: string;
        missingEnv?: string[];
        callbackUri?: string;
      };
      if (!res.ok || !data.url) {
        const msg = data.error || 'OAuth provider is not configured.';
        const err = new ApiError(msg, res.status);
        throw Object.assign(err, { missingEnv: data.missingEnv, callbackUri: data.callbackUri });
      }
      return data as { url: string; callbackUri?: string };
    }),
  getOAuthSession: () =>
    fetch('/api/auth/oauth/session', { credentials: 'include' }).then(async (res) => {
      if (!res.ok) return { connected: false as const };
      return (await res.json()) as {
        connected: boolean;
        token?: string;
        user?: UserProfile;
      };
    }),
  socialLogin: (payload: {
    provider: Exclude<AuthProvider, 'email'>;
    email: string;
    fullName: string;
  }) =>
    apiRequest<{ token: string; user: UserProfile }>('/api/auth/social-login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  register: (payload: {
    fullName: string;
    email: string;
    password: string;
    phone?: string;
    verificationCode?: string;
  }) =>
    apiRequest<{ token: string; user: UserProfile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  claimCeo: (payload: { fullName: string; email: string; password: string }) =>
    apiRequest<{ token: string; user: UserProfile }>('/api/auth/claim-ceo', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  login: (payload: { email: string; password: string }) =>
    apiRequest<{ token: string; user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createPreviewSession: (payload: { role: PortalRole; staffPermissions?: StaffPermission[] }) =>
    apiRequest<{ token: string; user: UserProfile }>('/api/auth/preview-session', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  me: () => apiRequest<{ user: UserProfile }>('/api/auth/me'),
  updateProfile: (payload: { fullName: string; phone: string; address: string }) =>
    apiRequest<{ user: UserProfile }>('/api/account/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  // Persistent cart & wishlist
  getCart: () => apiRequest<{ items: CartItem[] }>('/api/cart'),
  saveCart: (items: CartItem[]) =>
    apiRequest<{ items: CartItem[] }>('/api/cart', {
      method: 'PUT',
      body: JSON.stringify({ items }),
    }),
  getWishlist: () => apiRequest<{ productIds: string[] }>('/api/wishlist'),
  toggleWishlist: (productId: string) =>
    apiRequest<{ productIds: string[] }>('/api/wishlist/toggle', {
      method: 'POST',
      body: JSON.stringify({ productId }),
    }),

  // Customer orders
  getMyOrders: () => apiRequest<{ orders: Order[] }>('/api/orders/mine'),
  submitOrder: (payload: {
    idempotencyKey: string;
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    shippingAddress: string;
    notes?: string;
    items: Array<{ productId: string; variantId: string; quantity: number }>;
  }) =>
    apiRequest<{ order: Order; duplicate: boolean; emailNotification?: EmailNotificationRecord | null }>('/api/orders', {
      method: 'POST',
      headers: { 'Idempotency-Key': payload.idempotencyKey },
      body: JSON.stringify(payload),
    }),

  // Operations
  getOpsOrders: () => apiRequest<{ orders: Order[] }>('/api/ops/orders'),
  updateOpsOrder: (id: string, payload: { status?: OrderStatus; fulfillmentNote?: string }) =>
    apiRequest<{ order: Order }>(`/api/ops/orders/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getInvoices: () => apiRequest<{ invoices: BillingInvoice[] }>('/api/ops/invoices'),
  createInvoice: (payload: {
    customerName: string;
    shopName: string;
    notes?: string;
    items: Array<{ productName: string; quantity: number; unitPriceInr: number }>;
  }) =>
    apiRequest<{ invoice: BillingInvoice }>('/api/ops/invoices', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getRestockData: () =>
    apiRequest<{
      requests: RestockRequest[];
      inventory: Array<{
        id: string;
        sku: string;
        name: string;
        categorySlug: CategorySlug;
        stockQuantity: number;
        lowStockThreshold: number;
        basePriceInr: number;
        status: ProductStatus;
      }>;
    }>('/api/ops/restock'),
  createRestockRequest: (payload: {
    productId: string;
    shopName: string;
    requestedQuantity: number;
    reason: string;
  }) =>
    apiRequest<{ request: RestockRequest }>('/api/ops/restock', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateRestockRequest: (id: string, status: RestockStatus) =>
    apiRequest<{ request: RestockRequest }>(`/api/ops/restock/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  getOpsProducts: () => apiRequest<{ products: Product[] }>('/api/ops/products'),
  updateProductStock: (id: string, payload: { stockQuantity?: number; status?: ProductStatus }) =>
    apiRequest<{ product: Product }>(`/api/ops/products/${encodeURIComponent(id)}/stock`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getShops: () => apiRequest<{ shops: Shop[] }>('/api/ops/shops'),
  createShop: (payload: {
    code: string;
    name: string;
    cityLabel: string;
    managerName: string;
    stockUnitsTarget: number;
    operationalNotes?: string;
  }) =>
    apiRequest<{ shop: Shop }>('/api/ops/shops', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateShop: (
    id: string,
    payload: {
      managerName?: string;
      operationalNotes?: string;
      stockUnitsTarget?: number;
      currentStockUnits?: number;
    }
  ) =>
    apiRequest<{ shop: Shop }>(`/api/ops/shops/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  // CEO Super Admin
  getCeoOverview: () =>
    apiRequest<{
      metrics: {
        activeProducts: number;
        totalOrders: number;
        placeholderOrderValueInr: number;
        lowStockItems: number;
        physicalShops: number;
        teamMembers: number;
        activeBanners: number;
        approvedPromotions: number;
      };
      categoryBreakdown: Array<{ slug: CategorySlug; productCount: number; stockUnits: number }>;
      auditLogs: AuditLogEntry[];
      readiness: SupabaseReadinessStatus;
    }>('/api/ceo/overview'),
  createProduct: (payload: {
    name: string;
    sku: string;
    categorySlug: CategorySlug;
    subcategory: string;
    description: string;
    basePriceInr: number;
    stockQuantity: number;
    unitLabel: string;
    isFeatured: boolean;
    isNewArrival: boolean;
    isPopular: boolean;
  }) =>
    apiRequest<{ product: Product }>('/api/ceo/products', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateProduct: (
    id: string,
    payload: Partial<
      Pick<
        Product,
        'name' | 'basePriceInr' | 'stockQuantity' | 'isFeatured' | 'isNewArrival' | 'isPopular' | 'status'
      >
    >
  ) =>
    apiRequest<{ product: Product }>(`/api/ceo/products/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  getCeoBanners: () => apiRequest<{ banners: HeroBanner[] }>('/api/ceo/banners'),
  createBanner: (payload: {
    eyebrow: string;
    title: string;
    subtitle: string;
    ctaLabel: string;
    ctaTarget: string;
    imageUrl: string;
    promotionId?: string | null;
  }) =>
    apiRequest<{ banner: HeroBanner }>('/api/ceo/banners', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateBanner: (
    id: string,
    payload: Partial<
      Pick<HeroBanner, 'title' | 'subtitle' | 'ctaLabel' | 'isActive' | 'sortOrder' | 'promotionId'>
    >
  ) =>
    apiRequest<{ banner: HeroBanner }>(`/api/ceo/banners/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  getCeoCollections: () => apiRequest<{ collections: HomeCollection[] }>('/api/ceo/collections'),
  updateCollection: (id: string, payload: Partial<Pick<HomeCollection, 'title' | 'subtitle' | 'isActive'>>) =>
    apiRequest<{ collection: HomeCollection }>(`/api/ceo/collections/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  // Ticker CMS
  getCeoTicker: () => apiRequest<{ tickerMessages: TickerMessage[] }>('/api/ceo/ticker'),
  createTicker: (payload: {
    text: string;
    iconName: TickerMessage['iconName'];
    linkTarget: string;
    isActive?: boolean;
  }) =>
    apiRequest<{ message: TickerMessage }>('/api/ceo/ticker', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateTicker: (id: string, payload: Partial<Omit<TickerMessage, 'id'>>) =>
    apiRequest<{ message: TickerMessage }>(`/api/ceo/ticker/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteTicker: (id: string) =>
    apiRequest<{ ok: boolean }>(`/api/ceo/ticker/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  // Promotions & Offers CMS
  getCeoPromotions: () => apiRequest<{ promotions: Promotion[] }>('/api/ceo/promotions'),
  createPromotion: (payload: {
    code: string;
    title: string;
    badgeText: string;
    description: string;
    discountPercent: number;
    categorySlug: CategorySlug | null;
  }) =>
    apiRequest<{ promotion: Promotion }>('/api/ceo/promotions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updatePromotion: (
    id: string,
    payload: Partial<
      Pick<Promotion, 'title' | 'badgeText' | 'description' | 'discountPercent' | 'isApproved' | 'isActive'>
    >
  ) =>
    apiRequest<{ promotion: Promotion }>(`/api/ceo/promotions/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getTeam: () => apiRequest<{ users: UserProfile[] }>('/api/ceo/team'),
  getCeoCustomers: () =>
    apiRequest<{
      customers: CeoCustomerSummary[];
      emailNotifications: EmailNotificationRecord[];
    }>('/api/ceo/customers'),
  updateCeoCustomer: (id: string, payload: { isActive?: boolean; emailVerified?: boolean }) =>
    apiRequest<{ customer: UserProfile }>(`/api/ceo/customers/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  createTeamMember: (payload: {
    fullName: string;
    email: string;
    password: string;
    role: PortalRole;
    staffPermissions: StaffPermission[];
  }) =>
    apiRequest<{ user: UserProfile }>('/api/ceo/team', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateTeamMember: (id: string, payload: { staffPermissions?: StaffPermission[]; isActive?: boolean }) =>
    apiRequest<{ user: UserProfile }>(`/api/ceo/team/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  updateSettings: (payload: Partial<SiteSettings>) =>
    apiRequest<{ settings: SiteSettings }>('/api/ceo/settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
};
