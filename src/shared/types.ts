export type PortalRole = 'customer' | 'staff' | 'manager' | 'ceo';

export type StaffPermission = 'online_ops' | 'billing' | 'restocking';

export type CategorySlug =
  | 'mens-clothing-fabrics'
  | 'cotton-fabrics'
  | 'readymade-garments'
  | 'dress-materials';

export type ProductStatus = 'active' | 'draft' | 'archived';

export type OrderStatus =
  | 'pending_confirmation'
  | 'order_placed'
  | 'confirmed'
  | 'preparing'
  | 'processing'
  | 'packed'
  | 'ready_for_dispatch'
  | 'shipped'
  | 'out_for_delivery'
  | 'completed'
  | 'delivered'
  | 'cancelled'
  | 'return_requested'
  | 'returned';

export type PaymentMethod = 'gpay' | 'cod';

export type PaymentStatus =
  | 'pending_provider'
  | 'not_charged_demo'
  | 'pending'
  | 'verification_required'
  | 'paid'
  | 'failed'
  | 'cancelled'
  | 'refunded';

export type InventoryMovementType =
  | 'sale_cod'
  | 'reserve_gpay'
  | 'confirm_gpay'
  | 'release_gpay'
  | 'cancel_restock'
  | 'return_restock'
  | 'manual_adjust'
  | 'restock_received';

export type CouponDiscountType = 'percentage' | 'fixed';

export type SupportTicketCategory = 'order' | 'payment' | 'delivery' | 'return' | 'product' | 'general';
export type SupportTicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed';
export type ReturnRequestStatus = 'requested' | 'approved' | 'rejected' | 'received' | 'refunded';
export type ReviewStatus = 'pending' | 'approved' | 'hidden';
export type ReportPeriod = 'daily' | 'weekly' | 'monthly';

export type RestockStatus = 'requested' | 'approved' | 'received' | 'declined';

export type StorageMode = 'supabase' | 'dev_preview_memory' | 'unconfigured';

export type AuthProvider = 'email' | 'google' | 'apple' | 'microsoft' | 'github';

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  address: string;
  role: PortalRole;
  staffPermissions: StaffPermission[];
  isActive: boolean;
  emailVerified?: boolean;
  authProvider?: AuthProvider;
  createdAt: string;
}

export interface Category {
  slug: CategorySlug;
  name: string;
  shortName: string;
  description: string;
  imageUrl: string;
  sortOrder: number;
}

export interface ProductVariant {
  id: string;
  label: string;
  size: string;
  colorName: string;
  colorHex: string;
  fabricDetail: string;
  priceInr: number;
  stockQuantity: number;
  reservedQuantity?: number;
  skuSuffix: string;
}

export interface ProductSpecification {
  label: string;
  value: string;
}

export interface Product {
  id: string;
  slug: string;
  sku: string;
  name: string;
  description: string;
  categorySlug: CategorySlug;
  subcategory: string;
  basePriceInr: number;
  discountPriceInr?: number | null;
  unitLabel: string;
  stockQuantity: number;
  lowStockThreshold: number;
  status: ProductStatus;
  isFeatured: boolean;
  isNewArrival: boolean;
  isPopular: boolean;
  images: string[];
  specifications: ProductSpecification[];
  variants: ProductVariant[];
  isPlaceholder: boolean;
  updatedAt: string;
}

export interface Promotion {
  id: string;
  code: string;
  title: string;
  badgeText: string;
  description: string;
  discountPercent: number;
  categorySlug: CategorySlug | null;
  isApproved: boolean;
  isActive: boolean;
  startsAt: string | null;
  endsAt: string | null;
  updatedAt: string;
}

export interface TickerMessage {
  id: string;
  text: string;
  iconName: 'tag' | 'layers' | 'compass' | 'arrow-right' | 'percent';
  linkTarget: string;
  promotionId: string | null;
  sortOrder: number;
  isActive: boolean;
}

export interface HeroBanner {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaTarget: string;
  imageUrl: string;
  promotionId: string | null;
  sortOrder: number;
  isActive: boolean;
  isPlaceholder: boolean;
}

export interface HomeCollection {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  categorySlug: CategorySlug | null;
  sortOrder: number;
  isActive: boolean;
  productIds: string[];
}

export interface CartItem {
  id: string;
  productId: string;
  variantId: string;
  quantity: number;
}

export interface OrderItem {
  productId: string;
  variantId?: string | null;
  productName: string;
  variantLabel: string;
  unitPriceInr: number;
  quantity: number;
  lineTotalInr: number;
}

export interface OrderStatusEvent {
  status: OrderStatus;
  note: string;
  actor: string;
  timestamp: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerId: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  channel: 'online' | 'in_store_placeholder';
  status: OrderStatus;
  paymentMethod?: PaymentMethod;
  paymentStatus: PaymentStatus;
  items: OrderItem[];
  subtotalInr: number;
  discountInr: number;
  couponCode?: string | null;
  couponDiscountInr?: number;
  shippingFeeInr?: number;
  totalInr: number;
  notes: string;
  fulfillmentNote: string;
  trackingCarrier?: string;
  trackingNumber?: string;
  trackingUrl?: string;
  inventoryState?: 'reserved' | 'deducted' | 'released' | 'restocked';
  reservationExpiresAt?: string | null;
  paymentReference?: string;
  paymentVerifiedBy?: string;
  paymentVerifiedAt?: string | null;
  cancelledReason?: string;
  cancelledAt?: string | null;
  statusTimeline?: OrderStatusEvent[];
  isPlaceholder: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentRecord {
  id: string;
  orderId: string;
  orderNumber: string;
  method: PaymentMethod;
  status: Exclude<PaymentStatus, 'pending_provider' | 'not_charged_demo'>;
  amountInr: number;
  merchantPhone: string;
  customerReference?: string;
  verificationNote?: string;
  verifiedByName?: string;
  verifiedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryMovement {
  id: string;
  productId: string;
  variantId?: string | null;
  productName: string;
  variantLabel: string;
  actorName: string;
  movementType: InventoryMovementType;
  quantityDelta: number;
  stockBefore: number;
  stockAfter: number;
  reservedAfter: number;
  reason: string;
  orderId?: string | null;
  createdAt: string;
}

export interface CustomerAddress {
  id: string;
  userId: string;
  label: string;
  recipientName: string;
  phone: string;
  addressLine: string;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Coupon {
  id: string;
  code: string;
  description: string;
  discountType: CouponDiscountType;
  discountValue: number;
  minOrderInr: number;
  maxDiscountInr: number | null;
  usageLimit: number | null;
  usedCount: number;
  perCustomerLimit: number;
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProductReview {
  id: string;
  productId: string;
  userId: string | null;
  authorName: string;
  authorEmail: string;
  rating: number;
  title: string;
  comment: string;
  isVerifiedPurchase: boolean;
  status: ReviewStatus;
  createdAt: string;
  updatedAt: string;
}

export interface SupportTicketReply {
  id: string;
  senderRole: PortalRole;
  senderName: string;
  message: string;
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  ticketNumber: string;
  userId: string | null;
  customerName: string;
  customerEmail: string;
  orderNumber?: string;
  category: SupportTicketCategory;
  subject: string;
  message: string;
  status: SupportTicketStatus;
  replies: SupportTicketReply[];
  createdAt: string;
  updatedAt: string;
}

export interface ReturnRequest {
  id: string;
  orderId: string;
  orderNumber: string;
  customerId: string | null;
  customerName: string;
  customerEmail: string;
  reason: string;
  status: ReturnRequestStatus;
  restockApproved: boolean;
  refundAmountInr: number;
  refundMethod: PaymentMethod;
  refundReference?: string;
  adminNote?: string;
  reviewedByName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppNotification {
  id: string;
  targetRole: 'manager' | 'ceo' | 'all_admin';
  category: 'order' | 'payment' | 'inventory' | 'customer' | 'support' | 'review' | 'admin' | 'report';
  title: string;
  message: string;
  linkTarget?: string;
  isRead: boolean;
  readBy: string[];
  createdAt: string;
}

export interface NotificationPreferences {
  userId: string;
  role: PortalRole;
  inAppOrders: boolean;
  inAppPayments: boolean;
  inAppInventory: boolean;
  inAppCustomers: boolean;
  inAppSupport: boolean;
  inAppReviews: boolean;
  emailAlerts: boolean;
  updatedAt: string;
}

export interface StoreAnnouncement {
  id: string;
  message: string;
  linkLabel?: string;
  linkTarget?: string;
  isActive: boolean;
  startsAt: string | null;
  endsAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BusinessReport {
  period: ReportPeriod;
  generatedAt: string;
  rangeStart: string;
  rangeEnd: string;
  totalOrders: number;
  revenueInr: number;
  codOrders: number;
  codValueInr: number;
  gpayOrders: number;
  gpayPaidInr: number;
  gpayPendingVerification: number;
  cancelledOrders: number;
  returnRequests: number;
  newCustomers: number;
  lowStockProducts: number;
  outOfStockVariants: number;
  openTickets: number;
  topProducts: Array<{ productId: string; name: string; units: number; revenueInr: number }>;
  dispatchedNote?: string;
}

export interface Shop {
  id: string;
  code: string;
  name: string;
  cityLabel: string;
  managerName: string;
  status: 'planned' | 'placeholder_active' | 'maintenance';
  operationalNotes: string;
  stockUnitsTarget: number;
  currentStockUnits: number;
  isPlaceholder: boolean;
}

export interface BillingInvoiceItem {
  productName: string;
  quantity: number;
  unitPriceInr: number;
  lineTotalInr: number;
}

export interface BillingInvoice {
  id: string;
  invoiceNumber: string;
  customerName: string;
  shopName: string;
  items: BillingInvoiceItem[];
  subtotalInr: number;
  status: 'draft_placeholder';
  createdByName: string;
  notes: string;
  createdAt: string;
}

export interface RestockRequest {
  id: string;
  productId: string;
  productName: string;
  shopName: string;
  requestedQuantity: number;
  reason: string;
  status: RestockStatus;
  requestedByName: string;
  reviewedByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorName: string;
  action: string;
  entityType: string;
  summary: string;
  createdAt: string;
}

export interface EmailNotificationRecord {
  id: string;
  recipientEmail: string;
  subject: string;
  orderNumber: string;
  status: 'queued' | 'dispatched' | 'logged';
  summary: string;
  createdAt: string;
}

export interface CeoCustomerSummary {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  address: string;
  authProvider: AuthProvider;
  emailVerified: boolean;
  isActive: boolean;
  createdAt: string;
  orderCount: number;
  totalSpentInr: number;
  lastOrderAt: string | null;
  lastOrderNumber: string | null;
  orders: Order[];
}

export interface SiteSettings {
  businessName: string;
  tagline: string;
  addressPlaceholder: string;
  phonePlaceholder: string;
  emailPlaceholder: string;
  hoursPlaceholder: string;
  tradeModeNotice: string;
  shippingPolicyNotice: string;
  returnPolicyNotice: string;
  paymentPolicyNotice: string;
  gpayMerchantPhone?: string;
  gpayMerchantName?: string;
  gpayUpiId?: string;
  shippingFeeInr?: number;
  freeShippingAboveInr?: number;
  estimatedDeliveryNote?: string;
  ceoNotificationEmail?: string;
  managerNotificationEmail?: string;
  reservationExpiryMinutes?: number;
  updatedAt: string;
}

export interface ShippingConfig {
  shippingFeeInr: number;
  freeShippingAboveInr: number;
  estimatedDeliveryNote: string;
}

export interface PaymentAvailabilityConfig {
  gpayEnabled: boolean;
  gpayMerchantName: string;
  gpayMerchantPhoneConfigured: boolean;
  gpayMerchantPhone: string;
  gpayUpiId: string;
  codEnabled: boolean;
}

export interface StorefrontPayload {
  categories: Category[];
  tickerMessages: TickerMessage[];
  promotions: Promotion[]; // strictly approved & active only
  banners: HeroBanner[];
  collections: HomeCollection[];
  products: Product[];
  announcements?: StoreAnnouncement[];
  popularityCounts?: Record<string, number>;
  shippingConfig?: ShippingConfig;
  paymentConfig?: PaymentAvailabilityConfig;
  reviewSummaries?: Record<string, { averageRating: number; count: number }>;
  settings: SiteSettings;
  storageMode: StorageMode;
}

export interface SupabaseReadinessStatus {
  mode: StorageMode;
  frontendUrlConfigured: boolean;
  frontendAnonConfigured: boolean;
  serverUrlConfigured: boolean;
  serverServiceKeyConfigured: boolean;
  serviceKeyExposedToClient: false;
  productionStrictMode: boolean;
  projectIsolationNote: string;
}

export interface ResolvedDiscount {
  promotion: Promotion;
  originalPriceInr: number;
  discountedPriceInr: number;
  discountPercent: number;
}

export function isPromotionLive(promo: Promotion, now = Date.now()): boolean {
  if (!promo.isApproved || !promo.isActive) return false;
  if (promo.startsAt && new Date(promo.startsAt).getTime() > now) return false;
  if (promo.endsAt && new Date(promo.endsAt).getTime() < now) return false;
  return true;
}

export function resolveProductDiscount(
  priceInr: number,
  categorySlug: CategorySlug,
  promotions: Promotion[]
): ResolvedDiscount | null {
  const now = Date.now();
  let best: Promotion | null = null;
  for (const promo of promotions) {
    if (!isPromotionLive(promo, now)) continue;
    if (promo.discountPercent <= 0) continue;
    if (promo.categorySlug && promo.categorySlug !== categorySlug) continue;
    if (!best || promo.discountPercent > best.discountPercent) {
      best = promo;
    }
  }
  if (!best) return null;
  const discountedPriceInr = Math.max(
    0,
    Math.round(priceInr * (1 - best.discountPercent / 100))
  );
  return {
    promotion: best,
    originalPriceInr: priceInr,
    discountedPriceInr,
    discountPercent: best.discountPercent,
  };
}

export interface EffectiveDiscountInfo {
  originalPriceInr: number;
  discountedPriceInr: number;
  discountPercent: number;
  source: 'product' | 'promotion';
  label: string;
}

export function resolveEffectiveDiscount(
  priceInr: number,
  product: Pick<Product, 'categorySlug' | 'discountPriceInr' | 'basePriceInr'>,
  promotions: Promotion[]
): EffectiveDiscountInfo | null {
  const promoDiscount = resolveProductDiscount(priceInr, product.categorySlug, promotions);
  let directDiscount: EffectiveDiscountInfo | null = null;
  if (
    typeof product.discountPriceInr === 'number' &&
    product.discountPriceInr >= 0 &&
    product.discountPriceInr < priceInr &&
    product.basePriceInr > 0
  ) {
    const ratio = product.discountPriceInr / product.basePriceInr;
    const effectiveDiscPrice =
      priceInr === product.basePriceInr
        ? Math.round(product.discountPriceInr)
        : Math.max(0, Math.round(priceInr * ratio));
    if (effectiveDiscPrice < priceInr) {
      const pct = Math.max(1, Math.round(((priceInr - effectiveDiscPrice) / priceInr) * 100));
      directDiscount = {
        originalPriceInr: priceInr,
        discountedPriceInr: effectiveDiscPrice,
        discountPercent: pct,
        source: 'product',
        label: `${pct}% OFF`,
      };
    }
  }
  if (!promoDiscount && !directDiscount) return null;
  if (promoDiscount && !directDiscount) {
    return {
      originalPriceInr: promoDiscount.originalPriceInr,
      discountedPriceInr: promoDiscount.discountedPriceInr,
      discountPercent: promoDiscount.discountPercent,
      source: 'promotion',
      label: promoDiscount.promotion.badgeText || `${promoDiscount.discountPercent}% OFF`,
    };
  }
  if (!promoDiscount && directDiscount) return directDiscount;
  return directDiscount!.discountedPriceInr <= promoDiscount!.discountedPriceInr
    ? directDiscount
    : {
        originalPriceInr: promoDiscount!.originalPriceInr,
        discountedPriceInr: promoDiscount!.discountedPriceInr,
        discountPercent: promoDiscount!.discountPercent,
        source: 'promotion',
        label: promoDiscount!.promotion.badgeText || `${promoDiscount!.discountPercent}% OFF`,
      };
}

export const CATEGORY_LABELS: Record<CategorySlug, string> = {
  'mens-clothing-fabrics': "Men's Clothing & Fabrics",
  'cotton-fabrics': 'Cotton Fabrics',
  'readymade-garments': 'Readymade Garments',
  'dress-materials': "Suiting & Kurta Sets",
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending_confirmation: 'Order Placed',
  order_placed: 'Order Placed',
  confirmed: 'Confirmed',
  preparing: 'Processing',
  processing: 'Processing',
  packed: 'Packed',
  ready_for_dispatch: 'Packed',
  shipped: 'Shipped',
  out_for_delivery: 'Out for Delivery',
  completed: 'Delivered',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  return_requested: 'Return Requested',
  returned: 'Returned',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  gpay: 'Google Pay',
  cod: 'Cash on Delivery',
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  pending_provider: 'Pending Confirmation',
  not_charged_demo: 'COD Pending',
  pending: 'Pending',
  verification_required: 'Verification Required',
  paid: 'Paid',
  failed: 'Failed',
  cancelled: 'Cancelled',
  refunded: 'Refunded',
};

export const ORDER_TIMELINE_STEPS: Array<{ key: OrderStatus; label: string }> = [
  { key: 'order_placed', label: 'Order Placed' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'processing', label: 'Processing' },
  { key: 'packed', label: 'Packed' },
  { key: 'shipped', label: 'Shipped' },
  { key: 'out_for_delivery', label: 'Out for Delivery' },
  { key: 'delivered', label: 'Delivered' },
];

export function normalizeOrderStageIndex(status: OrderStatus): number {
  switch (status) {
    case 'pending_confirmation':
    case 'order_placed':
      return 0;
    case 'confirmed':
      return 1;
    case 'preparing':
    case 'processing':
      return 2;
    case 'packed':
    case 'ready_for_dispatch':
      return 3;
    case 'shipped':
      return 4;
    case 'out_for_delivery':
      return 5;
    case 'completed':
    case 'delivered':
    case 'return_requested':
    case 'returned':
      return 6;
    case 'cancelled':
      return -1;
  }
}

export function isOrderCancellableByCustomer(status: OrderStatus): boolean {
  return (
    status === 'pending_confirmation' ||
    status === 'order_placed' ||
    status === 'confirmed' ||
    status === 'preparing' ||
    status === 'processing' ||
    status === 'packed' ||
    status === 'ready_for_dispatch'
  );
}

export function isOrderReturnEligible(status: OrderStatus): boolean {
  return status === 'delivered' || status === 'completed';
}

export function computeShippingFee(subtotalAfterDiscount: number, config?: ShippingConfig): number {
  if (subtotalAfterDiscount <= 0) return 0;
  const fee = config?.shippingFeeInr ?? 99;
  const threshold = config?.freeShippingAboveInr ?? 1999;
  if (threshold > 0 && subtotalAfterDiscount >= threshold) return 0;
  return Math.max(0, Math.round(fee));
}

export const STAFF_PERMISSION_LABELS: Record<StaffPermission, string> = {
  online_ops: 'Online Staff',
  billing: 'Billing',
  restocking: 'Restocking',
};

export const ROLE_LABELS: Record<PortalRole, string> = {
  customer: 'Customer',
  staff: 'Staff',
  manager: 'Manager',
  ceo: 'CEO / Super Admin',
};

export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}
