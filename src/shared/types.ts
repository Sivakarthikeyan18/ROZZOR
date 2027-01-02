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
  | 'preparing'
  | 'ready_for_dispatch'
  | 'completed'
  | 'cancelled';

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
  paymentStatus: 'pending_provider' | 'not_charged_demo';
  items: OrderItem[];
  subtotalInr: number;
  discountInr: number;
  totalInr: number;
  notes: string;
  fulfillmentNote: string;
  isPlaceholder: boolean;
  createdAt: string;
  updatedAt: string;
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
  updatedAt: string;
}

export interface StorefrontPayload {
  categories: Category[];
  tickerMessages: TickerMessage[];
  promotions: Promotion[]; // strictly approved & active only
  banners: HeroBanner[];
  collections: HomeCollection[];
  products: Product[];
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

export const CATEGORY_LABELS: Record<CategorySlug, string> = {
  'mens-clothing-fabrics': "Men's Clothing & Fabrics",
  'cotton-fabrics': 'Cotton Fabrics',
  'readymade-garments': 'Readymade Garments',
  'dress-materials': "Suiting & Kurta Sets",
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending_confirmation: 'Pending Confirmation',
  preparing: 'Preparing Order',
  ready_for_dispatch: 'Ready for Dispatch',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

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
