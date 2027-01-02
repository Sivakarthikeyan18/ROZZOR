import type {
  AppNotification,
  AuditLogEntry,
  AuthProvider,
  BillingInvoice,
  BusinessReport,
  CartItem,
  Category,
  CategorySlug,
  CeoCustomerSummary,
  Coupon,
  CustomerAddress,
  EmailNotificationRecord,
  HeroBanner,
  HomeCollection,
  InventoryMovement,
  NotificationPreferences,
  Order,
  OrderStatus,
  PaymentMethod,
  PaymentRecord,
  PortalRole,
  Product,
  ProductReview,
  ProductStatus,
  Promotion,
  ReportPeriod,
  RestockRequest,
  RestockStatus,
  ReturnRequest,
  ReturnRequestStatus,
  ReviewStatus,
  Shop,
  SiteSettings,
  StaffPermission,
  StorageMode,
  StoreAnnouncement,
  StorefrontPayload,
  SupabaseReadinessStatus,
  SupportTicket,
  SupportTicketCategory,
  SupportTicketStatus,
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
  syncWishlist: (productIds: string[]) =>
    apiRequest<{ productIds: string[] }>('/api/wishlist/sync', {
      method: 'POST',
      body: JSON.stringify({ productIds }),
    }),
  removeWishlist: (productId: string) =>
    apiRequest<{ productIds: string[] }>(`/api/wishlist/${encodeURIComponent(productId)}`, {
      method: 'DELETE',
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
    paymentMethod: PaymentMethod;
    couponCode?: string;
    items: Array<{ productId: string; variantId: string; quantity: number }>;
  }) =>
    apiRequest<{ order: Order; duplicate: boolean; emailNotification?: EmailNotificationRecord | null }>('/api/orders', {
      method: 'POST',
      headers: { 'Idempotency-Key': payload.idempotencyKey },
      body: JSON.stringify(payload),
    }),
  submitPaymentClaim: (orderId: string, payload: { reference: string; customerEmail?: string }) =>
    apiRequest<{ order: Order }>(`/api/orders/${encodeURIComponent(orderId)}/payment-claim`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  retryOrderPayment: (orderId: string) =>
    apiRequest<{ order: Order }>(`/api/orders/${encodeURIComponent(orderId)}/payment-retry`, {
      method: 'POST',
    }),
  cancelMyOrder: (orderId: string, reason?: string) =>
    apiRequest<{ order: Order }>(`/api/orders/${encodeURIComponent(orderId)}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  requestOrderReturn: (orderId: string, reason: string) =>
    apiRequest<{ returnRequest: ReturnRequest }>(`/api/orders/${encodeURIComponent(orderId)}/return`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  // Search suggestions & Coupons
  getSearchSuggestions: (q: string) =>
    apiRequest<{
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
    }>(`/api/search/suggestions?q=${encodeURIComponent(q)}`),
  validateCoupon: (payload: { code: string; subtotalInr: number; email?: string }) =>
    apiRequest<{ valid: boolean; code: string; description: string; discountInr: number }>('/api/coupons/validate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Reviews
  getProductReviews: (slug: string) =>
    apiRequest<{ reviews: ProductReview[]; averageRating: number; count: number }>(
      `/api/products/${encodeURIComponent(slug)}/reviews`
    ),
  submitProductReview: (productId: string, payload: { rating: number; title?: string; comment: string }) =>
    apiRequest<{ review: ProductReview }>(`/api/products/${encodeURIComponent(productId)}/reviews`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Saved addresses & recently viewed
  getAddresses: () => apiRequest<{ addresses: CustomerAddress[] }>('/api/account/addresses'),
  createAddress: (payload: Omit<CustomerAddress, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) =>
    apiRequest<{ address: CustomerAddress }>('/api/account/addresses', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateAddress: (id: string, payload: Partial<Omit<CustomerAddress, 'id' | 'userId' | 'createdAt' | 'updatedAt'>>) =>
    apiRequest<{ address: CustomerAddress }>(`/api/account/addresses/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteAddress: (id: string) =>
    apiRequest<{ ok: boolean }>(`/api/account/addresses/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  getRecentlyViewed: () => apiRequest<{ productIds: string[] }>('/api/account/recently-viewed'),
  recordRecentlyViewed: (productId: string) =>
    apiRequest<{ productIds: string[] }>('/api/account/recently-viewed', {
      method: 'POST',
      body: JSON.stringify({ productId }),
    }),

  // Customer Support Tickets
  getMyTickets: () => apiRequest<{ tickets: SupportTicket[] }>('/api/support/tickets'),
  createSupportTicket: (payload: {
    category: SupportTicketCategory;
    orderNumber?: string;
    subject: string;
    message: string;
  }) =>
    apiRequest<{ ticket: SupportTicket }>('/api/support/tickets', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Operations
  getOpsOrders: () => apiRequest<{ orders: Order[] }>('/api/ops/orders'),
  updateOpsOrder: (
    id: string,
    payload: {
      status?: OrderStatus;
      fulfillmentNote?: string;
      trackingCarrier?: string;
      trackingNumber?: string;
      trackingUrl?: string;
    }
  ) =>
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
        totalProducts: number;
        activeProducts: number;
        totalOrders: number;
        pendingOrders: number;
        completedOrders: number;
        cancelledOrders: number;
        totalRegisteredCustomers: number;
        totalSalesRevenueInr: number;
        placeholderOrderValueInr: number;
        lowStockItems: number;
        physicalShops: number;
        teamMembers: number;
        activeBanners: number;
        approvedPromotions: number;
      };
      salesSeries: Array<{ date: string; revenueInr: number; orderCount: number }>;
      orderStatusBreakdown: Array<{ status: OrderStatus; count: number; valueInr: number }>;
      categoryBreakdown: Array<{ slug: CategorySlug; productCount: number; stockUnits: number }>;
      auditLogs: AuditLogEntry[];
      readiness: SupabaseReadinessStatus;
    }>('/api/ceo/overview'),
  uploadProductImage: (payload: { filename: string; dataBase64: string }) =>
    apiRequest<{ url: string }>('/api/ceo/uploads', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createProduct: (payload: {
    name: string;
    sku: string;
    categorySlug: CategorySlug;
    subcategory: string;
    description?: string;
    basePriceInr: number;
    discountPriceInr?: number | null;
    stockQuantity: number;
    lowStockThreshold?: number;
    unitLabel?: string;
    status?: ProductStatus;
    imageUrl?: string;
    images?: string[];
    variants?: Array<Omit<Product['variants'][number], 'id'> & { id?: string }>;
    isFeatured?: boolean;
    isNewArrival?: boolean;
    isPopular?: boolean;
  }) =>
    apiRequest<{ product: Product }>('/api/ceo/products', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateProduct: (
    id: string,
    payload: {
      name?: string;
      sku?: string;
      categorySlug?: CategorySlug;
      subcategory?: string;
      description?: string;
      basePriceInr?: number;
      discountPriceInr?: number | null;
      stockQuantity?: number;
      lowStockThreshold?: number;
      unitLabel?: string;
      status?: ProductStatus;
      images?: string[];
      variants?: Array<Omit<Product['variants'][number], 'id'> & { id?: string }>;
      isFeatured?: boolean;
      isNewArrival?: boolean;
      isPopular?: boolean;
    }
  ) =>
    apiRequest<{ product: Product }>(`/api/ceo/products/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteProduct: (id: string) =>
    apiRequest<{ ok: boolean; deletedId: string }>(`/api/ceo/products/${encodeURIComponent(id)}`, {
      method: 'DELETE',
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

  // Operations: Payments, Inventory Movements, Returns, Tickets, Reviews, Notifications, Reports
  getOpsPayments: () => apiRequest<{ payments: PaymentRecord[] }>('/api/ops/payments'),
  verifyOrderPayment: (orderId: string, payload: { action: 'approve' | 'reject' | 'refund'; note?: string }) =>
    apiRequest<{ order: Order }>(`/api/ops/payments/${encodeURIComponent(orderId)}/verify`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  adjustVariantStock: (payload: { productId: string; variantId: string; delta: number; reason: string }) =>
    apiRequest<{ product: Product }>('/api/ops/inventory/adjust', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getInventoryMovements: () => apiRequest<{ movements: InventoryMovement[] }>('/api/ops/inventory/movements'),
  getOpsReturns: () => apiRequest<{ returns: ReturnRequest[] }>('/api/ops/returns'),
  updateOpsReturn: (
    id: string,
    payload: {
      status: ReturnRequestStatus;
      restockApproved?: boolean;
      refundReference?: string;
      adminNote?: string;
    }
  ) =>
    apiRequest<{ returnRequest: ReturnRequest }>(`/api/ops/returns/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  getOpsTickets: () => apiRequest<{ tickets: SupportTicket[] }>('/api/ops/tickets'),
  updateOpsTicket: (id: string, payload: { status?: SupportTicketStatus; replyMessage?: string }) =>
    apiRequest<{ ticket: SupportTicket }>(`/api/ops/tickets/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  getOpsReviews: () => apiRequest<{ reviews: ProductReview[] }>('/api/ops/reviews'),
  updateOpsReviewStatus: (id: string, status: ReviewStatus) =>
    apiRequest<{ review: ProductReview }>(`/api/ops/reviews/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  deleteOpsReview: (id: string) =>
    apiRequest<{ ok: boolean }>(`/api/ops/reviews/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  getNotifications: () =>
    apiRequest<{ notifications: AppNotification[]; unreadCount: number }>('/api/ops/notifications'),
  markNotificationRead: (id: string) =>
    apiRequest<{ ok: boolean }>(`/api/ops/notifications/${encodeURIComponent(id)}/read`, {
      method: 'PATCH',
    }),
  markAllNotificationsRead: () =>
    apiRequest<{ ok: boolean }>('/api/ops/notifications/read-all', {
      method: 'POST',
    }),
  getNotificationPreferences: () =>
    apiRequest<{ preferences: NotificationPreferences }>('/api/ops/notifications/preferences'),
  updateNotificationPreferences: (
    payload: Partial<Omit<NotificationPreferences, 'userId' | 'role' | 'updatedAt'>>
  ) =>
    apiRequest<{ preferences: NotificationPreferences }>('/api/ops/notifications/preferences', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  getBusinessReport: (period: ReportPeriod) =>
    apiRequest<{ report: BusinessReport }>(`/api/ops/reports/${period}`),
  emailBusinessReport: (period: ReportPeriod) =>
    apiRequest<{ ok: boolean; sentTo: string; delivered: boolean; report: BusinessReport }>(
      `/api/ops/reports/${period}/email`,
      { method: 'POST' }
    ),

  // CEO-only Coupons & Announcements
  getCeoCoupons: () => apiRequest<{ coupons: Coupon[] }>('/api/ceo/coupons'),
  createCoupon: (payload: Omit<Coupon, 'id' | 'usedCount' | 'createdAt' | 'updatedAt'>) =>
    apiRequest<{ coupon: Coupon }>('/api/ceo/coupons', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateCoupon: (id: string, payload: Partial<Omit<Coupon, 'id' | 'usedCount' | 'createdAt' | 'updatedAt'>>) =>
    apiRequest<{ coupon: Coupon }>(`/api/ceo/coupons/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteCoupon: (id: string) =>
    apiRequest<{ ok: boolean }>(`/api/ceo/coupons/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  getCeoAnnouncements: () => apiRequest<{ announcements: StoreAnnouncement[] }>('/api/ceo/announcements'),
  createAnnouncement: (payload: Omit<StoreAnnouncement, 'id' | 'createdAt' | 'updatedAt'>) =>
    apiRequest<{ announcement: StoreAnnouncement }>('/api/ceo/announcements', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateAnnouncement: (id: string, payload: Partial<Omit<StoreAnnouncement, 'id' | 'createdAt' | 'updatedAt'>>) =>
    apiRequest<{ announcement: StoreAnnouncement }>(`/api/ceo/announcements/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteAnnouncement: (id: string) =>
    apiRequest<{ ok: boolean }>(`/api/ceo/announcements/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
};
