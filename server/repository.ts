import crypto from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  AuditLogEntry,
  AuthProvider,
  BillingInvoice,
  CartItem,
  Category,
  CategorySlug,
  HeroBanner,
  HomeCollection,
  Order,
  OrderStatus,
  OrderStatusEvent,
  PaymentMethod,
  PaymentStatus,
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
  TickerMessage,
  UserProfile,
} from '../src/shared/types.ts';
import { computeShippingFee, isPromotionLive, resolveEffectiveDiscount } from '../src/shared/types.ts';
import { hashPassword } from './auth.ts';
import { getSupabaseAdmin, getSupabaseReadiness } from './supabaseAdmin.ts';
import {
  getReviewSummaries,
  listAnnouncements,
  logInventoryMovement,
  recordPayment,
} from './commerceStore.ts';
import {
  IMAGES,
  INITIAL_AUDIT_LOGS,
  INITIAL_BANNERS,
  INITIAL_CATEGORIES,
  INITIAL_COLLECTIONS,
  INITIAL_INVOICES,
  INITIAL_ORDERS,
  INITIAL_PRODUCTS,
  INITIAL_PROMOTIONS,
  INITIAL_RESTOCK_REQUESTS,
  INITIAL_SHOPS,
  INITIAL_SITE_SETTINGS,
  INITIAL_TICKER_MESSAGES,
} from './seedData.ts';

export interface StoredUser extends UserProfile {
  passwordHash: string;
}

export class RepoError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export interface CreateOrderInput {
  idempotencyKey: string;
  customerId: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  notes: string;
  paymentMethod?: PaymentMethod;
  couponCode?: string | null;
  couponDiscountInr?: number;
  items: Array<{ productId: string; variantId: string; quantity: number }>;
}

export interface UpdateOrderInput {
  status?: OrderStatus;
  paymentStatus?: PaymentStatus;
  fulfillmentNote?: string;
  trackingCarrier?: string;
  trackingNumber?: string;
  trackingUrl?: string;
  inventoryState?: Order['inventoryState'];
  reservationExpiresAt?: string | null;
  paymentReference?: string;
  paymentVerifiedBy?: string;
  paymentVerifiedAt?: string | null;
  cancelledReason?: string;
  cancelledAt?: string | null;
  timelineEntry?: OrderStatusEvent;
}

export interface RozzorRepository {
  readonly mode: StorageMode;
  getStorefront(): Promise<StorefrontPayload>;
  getProductBySlug(slug: string): Promise<Product | null>;

  // Auth & Users
  findUserById(id: string): Promise<StoredUser | null>;
  findUserByEmail(email: string): Promise<StoredUser | null>;
  hasCeoAccount(): Promise<boolean>;
  createUser(input: {
    email: string;
    fullName: string;
    phone?: string;
    passwordHash: string;
    role: PortalRole;
    staffPermissions: StaffPermission[];
    emailVerified?: boolean;
    authProvider?: AuthProvider;
  }): Promise<StoredUser>;
  updateUserProfile(id: string, input: { fullName: string; phone: string; address: string; emailVerified?: boolean }): Promise<UserProfile>;
  listUsers(): Promise<UserProfile[]>;
  updateUserAccess(id: string, input: { staffPermissions?: StaffPermission[]; isActive?: boolean; emailVerified?: boolean }): Promise<UserProfile>;

  // Cart & Wishlist persistence
  getCart(userId: string): Promise<CartItem[]>;
  saveCart(userId: string, items: CartItem[]): Promise<CartItem[]>;
  getWishlist(userId: string): Promise<string[]>;
  toggleWishlistItem(userId: string, productId: string): Promise<string[]>;
  syncWishlist(userId: string, productIds: string[]): Promise<string[]>;
  removeWishlistItem(userId: string, productId: string): Promise<string[]>;

  // Orders & Atomic Inventory Lifecycle
  createOrder(input: CreateOrderInput): Promise<{ order: Order; duplicate: boolean }>;
  listCustomerOrders(userId: string, email: string): Promise<Order[]>;
  listAllOrders(): Promise<Order[]>;
  updateOrder(id: string, input: UpdateOrderInput): Promise<Order>;
  confirmOrderReservation(orderId: string, actorName: string, actorId?: string): Promise<Order>;
  releaseOrderReservation(orderId: string, actorName: string, reason: string, actorId?: string): Promise<Order>;
  restockOrderItems(orderId: string, actorName: string, reason: string, movementType: 'cancel_restock' | 'return_restock', actorId?: string): Promise<Order>;
  adjustVariantStock(input: {
    productId: string;
    variantId: string;
    delta: number;
    reason: string;
    actorName: string;
    actorId?: string;
  }): Promise<Product>;
  expireStaleReservations(): Promise<number>;

  // Catalogue & CMS
  listAllProducts(): Promise<Product[]>;
  createProduct(
    input: Omit<
      Product,
      'id' | 'slug' | 'updatedAt' | 'isPlaceholder' | 'images' | 'specifications' | 'variants' | 'status' | 'lowStockThreshold'
    > & {
      imageUrl?: string;
      images?: string[];
      lowStockThreshold?: number;
      status?: ProductStatus;
      variants?: Product['variants'];
      specifications?: Product['specifications'];
    }
  ): Promise<Product>;
  updateProduct(
    id: string,
    input: Partial<
      Pick<
        Product,
        | 'name'
        | 'sku'
        | 'categorySlug'
        | 'subcategory'
        | 'description'
        | 'unitLabel'
        | 'basePriceInr'
        | 'discountPriceInr'
        | 'stockQuantity'
        | 'lowStockThreshold'
        | 'isFeatured'
        | 'isNewArrival'
        | 'isPopular'
        | 'status'
        | 'images'
        | 'variants'
        | 'specifications'
      >
    >
  ): Promise<Product>;
  deleteProduct(id: string): Promise<void>;
  listAllBanners(): Promise<HeroBanner[]>;
  createBanner(input: Omit<HeroBanner, 'id' | 'sortOrder' | 'isActive' | 'isPlaceholder'>): Promise<HeroBanner>;
  updateBanner(id: string, input: Partial<Pick<HeroBanner, 'title' | 'subtitle' | 'ctaLabel' | 'isActive' | 'sortOrder' | 'promotionId'>>): Promise<HeroBanner>;
  listAllCollections(): Promise<HomeCollection[]>;
  updateCollection(id: string, input: Partial<Pick<HomeCollection, 'title' | 'subtitle' | 'isActive'>>): Promise<HomeCollection>;

  // Ticker & Promotions (Offers)
  listAllTickerMessages(): Promise<TickerMessage[]>;
  createTickerMessage(input: Omit<TickerMessage, 'id' | 'sortOrder'>): Promise<TickerMessage>;
  updateTickerMessage(id: string, input: Partial<Omit<TickerMessage, 'id'>>): Promise<TickerMessage>;
  deleteTickerMessage(id: string): Promise<void>;

  listAllPromotions(): Promise<Promotion[]>;
  createPromotion(input: Omit<Promotion, 'id' | 'updatedAt' | 'isApproved' | 'isActive'> & { isApproved?: boolean; isActive?: boolean }): Promise<Promotion>;
  updatePromotion(id: string, input: Partial<Omit<Promotion, 'id' | 'updatedAt'>>): Promise<Promotion>;

  // Shops, Billing, Restock, Settings, Audit
  listShops(): Promise<Shop[]>;
  createShop(input: Omit<Shop, 'id' | 'currentStockUnits' | 'isPlaceholder' | 'status'>): Promise<Shop>;
  updateShop(id: string, input: Partial<Pick<Shop, 'managerName' | 'operationalNotes' | 'stockUnitsTarget' | 'currentStockUnits'>>): Promise<Shop>;

  listInvoices(): Promise<BillingInvoice[]>;
  createInvoice(input: { customerName: string; shopName: string; notes: string; createdById: string; createdByName: string; items: BillingInvoice['items'] }): Promise<BillingInvoice>;

  listRestockRequests(): Promise<RestockRequest[]>;
  createRestockRequest(input: { productId: string; shopName: string; requestedQuantity: number; reason: string; requestedById: string; requestedByName: string }): Promise<RestockRequest>;
  updateRestockRequest(id: string, status: RestockStatus, reviewerName: string, reviewerRole: PortalRole): Promise<RestockRequest>;

  getSettings(): Promise<SiteSettings>;
  updateSettings(input: Partial<SiteSettings>): Promise<SiteSettings>;

  listAuditLogs(): Promise<AuditLogEntry[]>;
  addAuditLog(actorName: string, action: string, entityType: string, summary: string, actorId?: string): Promise<void>;
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const CATEGORY_IMAGE_FALLBACK: Record<CategorySlug, string> = {
  'mens-clothing-fabrics': IMAGES.mensClothing,
  'cotton-fabrics': IMAGES.cottonFabrics,
  'readymade-garments': IMAGES.readymadeGarments,
  'dress-materials': IMAGES.dressMaterials,
};

function sanitizeUserProfile(u: StoredUser): UserProfile {
  const { passwordHash: _ignored, ...rest } = u;
  return rest;
}

// =============================================================================
// 1. REAL PERSISTENT SUPABASE REPOSITORY
// =============================================================================
class SupabaseRepository implements RozzorRepository {
  readonly mode: StorageMode = 'supabase';
  private client: SupabaseClient;

  constructor(client: SupabaseClient) {
    this.client = client;
  }

  private mapProfile(row: Record<string, unknown>): StoredUser {
    return {
      id: String(row.id),
      email: String(row.email),
      fullName: String(row.full_name),
      phone: String(row.phone ?? ''),
      address: String(row.address ?? ''),
      passwordHash: String(row.password_hash ?? ''),
      role: row.role as PortalRole,
      staffPermissions: (row.staff_permissions as StaffPermission[]) ?? [],
      isActive: Boolean(row.is_active),
      emailVerified: Boolean(row.email_verified ?? false),
      authProvider: (row.auth_provider as AuthProvider | undefined) ?? 'email',
      createdAt: String(row.created_at),
    };
  }

  private mapProduct(row: Record<string, unknown>, variants: Record<string, unknown>[]): Product {
    return {
      id: String(row.id),
      slug: String(row.slug),
      sku: String(row.sku),
      name: String(row.name),
      description: String(row.description),
      categorySlug: row.category_slug as CategorySlug,
      subcategory: String(row.subcategory),
      basePriceInr: Number(row.base_price_inr),
      discountPriceInr:
        row.discount_price_inr !== null && row.discount_price_inr !== undefined
          ? Number(row.discount_price_inr)
          : null,
      unitLabel: String(row.unit_label),
      stockQuantity: Number(row.stock_quantity),
      lowStockThreshold: Number(row.low_stock_threshold ?? 10),
      status: row.status as ProductStatus,
      isFeatured: Boolean(row.is_featured),
      isNewArrival: Boolean(row.is_new_arrival),
      isPopular: Boolean(row.is_popular),
      images: Array.isArray(row.images) ? (row.images as string[]) : [],
      specifications: Array.isArray(row.specifications) ? (row.specifications as Product['specifications']) : [],
      variants: variants.map((v) => ({
        id: String(v.id),
        label: String(v.label),
        size: String(v.size ?? 'Standard'),
        colorName: String(v.color_name ?? 'Navy'),
        colorHex: String(v.color_hex ?? '#0F2544'),
        fabricDetail: String(v.fabric_detail ?? 'Cotton'),
        priceInr: Number(v.price_inr),
        stockQuantity: Number(v.stock_quantity),
        reservedQuantity: Number(v.reserved_quantity ?? 0),
        skuSuffix: String(v.sku_suffix ?? 'STD'),
      })),
      isPlaceholder: Boolean(row.is_placeholder),
      updatedAt: String(row.updated_at),
    };
  }

  private mapPromotion(row: Record<string, unknown>): Promotion {
    return {
      id: String(row.id),
      code: String(row.code),
      title: String(row.title),
      badgeText: String(row.badge_text),
      description: String(row.description ?? ''),
      discountPercent: Number(row.discount_percent ?? 0),
      categorySlug: (row.category_slug as CategorySlug | null) ?? null,
      isApproved: Boolean(row.is_approved),
      isActive: Boolean(row.is_active),
      startsAt: row.starts_at ? String(row.starts_at) : null,
      endsAt: row.ends_at ? String(row.ends_at) : null,
      updatedAt: String(row.updated_at),
    };
  }

  private mapOrder(row: Record<string, unknown>, items: Record<string, unknown>[]): Order {
    return {
      id: String(row.id),
      orderNumber: String(row.order_number),
      customerId: row.customer_id ? String(row.customer_id) : null,
      customerName: String(row.customer_name),
      customerEmail: String(row.customer_email),
      customerPhone: String(row.customer_phone),
      shippingAddress: String(row.shipping_address),
      channel: row.channel === 'in_store_placeholder' ? 'in_store_placeholder' : 'online',
      status: row.status as OrderStatus,
      paymentMethod: row.payment_method === 'gpay' ? 'gpay' : 'cod',
      paymentStatus: (row.payment_status as PaymentStatus) ?? 'pending',
      subtotalInr: Number(row.subtotal_inr),
      discountInr: Number(row.discount_inr ?? 0),
      couponCode: row.coupon_code ? String(row.coupon_code) : null,
      couponDiscountInr: Number(row.coupon_discount_inr ?? 0),
      shippingFeeInr: Number(row.shipping_fee_inr ?? 0),
      totalInr: Number(row.total_inr ?? row.subtotal_inr),
      notes: String(row.notes ?? ''),
      fulfillmentNote: String(row.fulfillment_note ?? ''),
      trackingCarrier: String(row.tracking_carrier ?? ''),
      trackingNumber: String(row.tracking_number ?? ''),
      trackingUrl: String(row.tracking_url ?? ''),
      inventoryState: (row.inventory_state as Order['inventoryState']) ?? 'deducted',
      reservationExpiresAt: row.reservation_expires_at ? String(row.reservation_expires_at) : null,
      paymentReference: row.payment_reference ? String(row.payment_reference) : '',
      paymentVerifiedBy: row.payment_verified_by ? String(row.payment_verified_by) : '',
      paymentVerifiedAt: row.payment_verified_at ? String(row.payment_verified_at) : null,
      cancelledReason: row.cancelled_reason ? String(row.cancelled_reason) : '',
      cancelledAt: row.cancelled_at ? String(row.cancelled_at) : null,
      statusTimeline: Array.isArray(row.status_timeline) ? (row.status_timeline as OrderStatusEvent[]) : [],
      isPlaceholder: Boolean(row.is_placeholder),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
      items: items.map((i) => ({
        productId: String(i.product_id ?? ''),
        variantId: i.variant_id ? String(i.variant_id) : null,
        productName: String(i.product_name),
        variantLabel: String(i.variant_label ?? 'Standard'),
        unitPriceInr: Number(i.unit_price_inr),
        quantity: Number(i.quantity),
        lineTotalInr: Number(i.line_total_inr),
      })),
    };
  }

  async getStorefront(): Promise<StorefrontPayload> {
    const [cats, banners, cols, prods, vars, ticks, promos, settings, orderItemsRes] = await Promise.all([
      this.client.from('categories').select('*').order('sort_order'),
      this.client.from('hero_banners').select('*').eq('is_active', true).order('sort_order'),
      this.client.from('home_collections').select('*').eq('is_active', true).order('sort_order'),
      this.client.from('products').select('*').eq('status', 'active').order('updated_at', { ascending: false }),
      this.client.from('product_variants').select('*'),
      this.client.from('ticker_messages').select('*').eq('is_active', true).order('sort_order'),
      this.client.from('promotions').select('*').eq('is_approved', true).eq('is_active', true),
      this.client.from('site_settings').select('*').eq('id', 1).maybeSingle(),
      this.client.from('order_items').select('product_id, quantity'),
    ]);

    const popularityCounts: Record<string, number> = {};
    for (const row of (orderItemsRes.data ?? []) as Record<string, unknown>[]) {
      const pid = row.product_id ? String(row.product_id) : '';
      if (pid) popularityCounts[pid] = (popularityCounts[pid] ?? 0) + Number(row.quantity ?? 0);
    }

    if (cats.error || banners.error || cols.error || prods.error || vars.error || ticks.error || promos.error) {
      throw new RepoError('Failed to read storefront data from Supabase.', 500);
    }

    const varsByProd = new Map<string, Record<string, unknown>[]>();
    for (const v of (vars.data ?? []) as Record<string, unknown>[]) {
      const pid = String(v.product_id);
      varsByProd.set(pid, [...(varsByProd.get(pid) ?? []), v]);
    }

    const livePromotions = ((promos.data ?? []) as Record<string, unknown>[])
      .map((p) => this.mapPromotion(p))
      .filter((p) => isPromotionLive(p));

    const [announcements, reviewSummaries] = await Promise.all([
      listAnnouncements(true),
      getReviewSummaries(),
    ]);
    const resolvedSettings: SiteSettings = settings.data
      ? {
          businessName: String(settings.data.business_name),
          tagline: String(settings.data.tagline),
          addressPlaceholder: String(settings.data.address_placeholder),
          phonePlaceholder: String(settings.data.phone_placeholder),
          emailPlaceholder: String(settings.data.email_placeholder),
          hoursPlaceholder: String(settings.data.hours_placeholder),
          tradeModeNotice: String(settings.data.trade_mode_notice),
          shippingPolicyNotice: String(settings.data.shipping_policy_notice),
          returnPolicyNotice: String(settings.data.return_policy_notice),
          paymentPolicyNotice: String(settings.data.payment_policy_notice),
          gpayMerchantPhone: String(settings.data.gpay_merchant_phone ?? ''),
          gpayMerchantName: String(settings.data.gpay_merchant_name ?? 'ROZZOR'),
          gpayUpiId: String(settings.data.gpay_upi_id ?? ''),
          shippingFeeInr: Number(settings.data.shipping_fee_inr ?? 99),
          freeShippingAboveInr: Number(settings.data.free_shipping_above_inr ?? 1999),
          estimatedDeliveryNote: String(settings.data.estimated_delivery_note ?? '3–7 business days across India'),
          ceoNotificationEmail: String(settings.data.ceo_notification_email ?? ''),
          managerNotificationEmail: String(settings.data.manager_notification_email ?? ''),
          reservationExpiryMinutes: Number(settings.data.reservation_expiry_minutes ?? 30),
          updatedAt: String(settings.data.updated_at),
        }
      : INITIAL_SITE_SETTINGS;

    return {
      categories: ((cats.data ?? []) as Record<string, unknown>[]).map((c) => ({
        slug: c.slug as CategorySlug,
        name: String(c.name),
        shortName: String(c.short_name),
        description: String(c.description),
        imageUrl: String(c.image_url),
        sortOrder: Number(c.sort_order),
      })),
      promotions: livePromotions,
      tickerMessages: ((ticks.data ?? []) as Record<string, unknown>[]).map((t) => ({
        id: String(t.id),
        text: String(t.text),
        iconName: (t.icon_name as TickerMessage['iconName']) ?? 'tag',
        linkTarget: String(t.link_target ?? '/catalog'),
        promotionId: t.promotion_id ? String(t.promotion_id) : null,
        sortOrder: Number(t.sort_order),
        isActive: Boolean(t.is_active),
      })),
      banners: ((banners.data ?? []) as Record<string, unknown>[]).map((b) => ({
        id: String(b.id),
        eyebrow: String(b.eyebrow),
        title: String(b.title),
        subtitle: String(b.subtitle),
        ctaLabel: String(b.cta_label),
        ctaTarget: String(b.cta_target),
        imageUrl: String(b.image_url),
        promotionId: b.promotion_id ? String(b.promotion_id) : null,
        sortOrder: Number(b.sort_order),
        isActive: Boolean(b.is_active),
        isPlaceholder: Boolean(b.is_placeholder),
      })),
      collections: ((cols.data ?? []) as Record<string, unknown>[]).map((c) => ({
        id: String(c.id),
        slug: String(c.slug),
        title: String(c.title),
        subtitle: String(c.subtitle),
        categorySlug: (c.category_slug as CategorySlug | null) ?? null,
        sortOrder: Number(c.sort_order),
        isActive: Boolean(c.is_active),
        productIds: Array.isArray(c.product_ids) ? (c.product_ids as string[]) : [],
      })),
      products: ((prods.data ?? []) as Record<string, unknown>[]).map((p) =>
        this.mapProduct(p, varsByProd.get(String(p.id)) ?? [])
      ),
      announcements,
      popularityCounts,
      reviewSummaries,
      shippingConfig: {
        shippingFeeInr: resolvedSettings.shippingFeeInr ?? 99,
        freeShippingAboveInr: resolvedSettings.freeShippingAboveInr ?? 1999,
        estimatedDeliveryNote: resolvedSettings.estimatedDeliveryNote ?? '3–7 business days across India',
      },
      paymentConfig: {
        gpayEnabled: Boolean(resolvedSettings.gpayMerchantPhone?.trim() || resolvedSettings.gpayUpiId?.trim()),
        gpayMerchantName: resolvedSettings.gpayMerchantName || 'ROZZOR',
        gpayMerchantPhoneConfigured: Boolean(resolvedSettings.gpayMerchantPhone?.trim()),
        gpayMerchantPhone: resolvedSettings.gpayMerchantPhone || '',
        gpayUpiId: resolvedSettings.gpayUpiId || '',
        codEnabled: true,
      },
      settings: resolvedSettings,
      storageMode: 'supabase',
    };
  }

  async getProductBySlug(slug: string): Promise<Product | null> {
    const { data, error } = await this.client
      .from('products')
      .select('*')
      .eq('slug', slug)
      .eq('status', 'active')
      .maybeSingle();
    if (error || !data) return null;
    const { data: vars } = await this.client
      .from('product_variants')
      .select('*')
      .eq('product_id', data.id);
    return this.mapProduct(data, (vars ?? []) as Record<string, unknown>[]);
  }

  async findUserById(id: string): Promise<StoredUser | null> {
    const { data } = await this.client.from('profiles').select('*').eq('id', id).maybeSingle();
    return data ? this.mapProfile(data) : null;
  }

  async findUserByEmail(email: string): Promise<StoredUser | null> {
    const { data } = await this.client
      .from('profiles')
      .select('*')
      .eq('email', email.toLowerCase())
      .maybeSingle();
    return data ? this.mapProfile(data) : null;
  }

  async hasCeoAccount(): Promise<boolean> {
    const { count } = await this.client
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('role', 'ceo');
    return (count ?? 0) > 0;
  }

  async createUser(input: {
    email: string;
    fullName: string;
    phone?: string;
    passwordHash: string;
    role: PortalRole;
    staffPermissions: StaffPermission[];
    emailVerified?: boolean;
    authProvider?: AuthProvider;
  }): Promise<StoredUser> {
    const { data, error } = await this.client
      .from('profiles')
      .insert({
        email: input.email.toLowerCase(),
        full_name: input.fullName,
        phone: input.phone ?? '',
        password_hash: input.passwordHash,
        role: input.role,
        staff_permissions: input.staffPermissions,
        is_active: true,
      })
      .select('*')
      .single();
    if (error || !data) {
      if (error?.code === '23505') throw new RepoError('An account with this email already exists.', 409);
      throw new RepoError('Could not create user account in Supabase.', 500);
    }
    return {
      ...this.mapProfile(data),
      emailVerified: input.emailVerified ?? false,
      authProvider: input.authProvider ?? 'email',
    };
  }

  async updateUserProfile(
    id: string,
    input: { fullName: string; phone: string; address: string; emailVerified?: boolean }
  ): Promise<UserProfile> {
    const { data, error } = await this.client
      .from('profiles')
      .update({ full_name: input.fullName, phone: input.phone, address: input.address })
      .eq('id', id)
      .select('*')
      .single();
    if (error || !data) throw new RepoError('Could not update profile.', 500);
    return sanitizeUserProfile(this.mapProfile(data));
  }

  async listUsers(): Promise<UserProfile[]> {
    const { data, error } = await this.client.from('profiles').select('*').order('created_at', { ascending: false });
    if (error) throw new RepoError('Failed to load users.', 500);
    return ((data ?? []) as Record<string, unknown>[]).map((r) => sanitizeUserProfile(this.mapProfile(r)));
  }

  async updateUserAccess(
    id: string,
    input: { staffPermissions?: StaffPermission[]; isActive?: boolean; emailVerified?: boolean }
  ): Promise<UserProfile> {
    const patch: Record<string, unknown> = {};
    if (input.staffPermissions !== undefined) patch.staff_permissions = input.staffPermissions;
    if (input.isActive !== undefined) patch.is_active = input.isActive;
    if (Object.keys(patch).length > 0) {
      const { data, error } = await this.client.from('profiles').update(patch).eq('id', id).select('*').single();
      if (error || !data) throw new RepoError('Team member not found.', 404);
      return sanitizeUserProfile(this.mapProfile(data));
    }
    const existing = await this.findUserById(id);
    if (!existing) throw new RepoError('Account not found.', 404);
    return sanitizeUserProfile(existing);
  }

  async getCart(userId: string): Promise<CartItem[]> {
    const { data, error } = await this.client.from('cart_items').select('*').eq('user_id', userId);
    if (error) throw new RepoError('Unable to load cart.', 500);
    return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
      id: String(row.id),
      productId: String(row.product_id),
      variantId: row.variant_id ? String(row.variant_id) : 'default',
      quantity: Number(row.quantity),
    }));
  }

  async saveCart(userId: string, items: CartItem[]): Promise<CartItem[]> {
    await this.client.from('cart_items').delete().eq('user_id', userId);
    if (items.length > 0) {
      const payload = items.map((item) => ({
        user_id: userId,
        product_id: item.productId,
        variant_id: item.variantId === 'default' ? null : item.variantId,
        quantity: item.quantity,
      }));
      const { error } = await this.client.from('cart_items').insert(payload);
      if (error) throw new RepoError('Unable to save cart items.', 500);
    }
    return this.getCart(userId);
  }

  async getWishlist(userId: string): Promise<string[]> {
    const { data, error } = await this.client.from('wishlists').select('product_id').eq('user_id', userId);
    if (error) throw new RepoError('Unable to load wishlist.', 500);
    return ((data ?? []) as Record<string, unknown>[]).map((r) => String(r.product_id));
  }

  async toggleWishlistItem(userId: string, productId: string): Promise<string[]> {
    const { data: existing } = await this.client
      .from('wishlists')
      .select('id')
      .eq('user_id', userId)
      .eq('product_id', productId)
      .maybeSingle();
    if (existing) {
      await this.client.from('wishlists').delete().eq('id', existing.id);
    } else {
      await this.client
        .from('wishlists')
        .upsert({ user_id: userId, product_id: productId }, { onConflict: 'user_id,product_id', ignoreDuplicates: true });
    }
    return this.getWishlist(userId);
  }

  async syncWishlist(userId: string, productIds: string[]): Promise<string[]> {
    const unique = Array.from(new Set(productIds.filter(Boolean)));
    if (unique.length > 0) {
      const rows = unique.map((product_id) => ({ user_id: userId, product_id }));
      await this.client
        .from('wishlists')
        .upsert(rows, { onConflict: 'user_id,product_id', ignoreDuplicates: true });
    }
    return this.getWishlist(userId);
  }

  async removeWishlistItem(userId: string, productId: string): Promise<string[]> {
    await this.client.from('wishlists').delete().eq('user_id', userId).eq('product_id', productId);
    return this.getWishlist(userId);
  }

  async createOrder(input: CreateOrderInput): Promise<{ order: Order; duplicate: boolean }> {
    const { data, error } = await this.client.rpc('create_rozzor_order', {
      p_idempotency_key: input.idempotencyKey,
      p_customer_id: input.customerId,
      p_customer_name: input.customerName,
      p_customer_email: input.customerEmail,
      p_customer_phone: input.customerPhone,
      p_shipping_address: input.shippingAddress,
      p_notes: input.notes,
      p_items: input.items,
    });

    if (error) {
      throw new RepoError(error.message || 'Order could not be placed due to stock or data error.', 400);
    }

    const res = data as { order_id: string; duplicate: boolean };
    const { data: orderRow } = await this.client
      .from('orders')
      .select('*')
      .eq('id', res.order_id)
      .single();
    const { data: itemRows } = await this.client
      .from('order_items')
      .select('*')
      .eq('order_id', res.order_id);

    if (!orderRow) throw new RepoError('Order created but could not be loaded.', 500);
    return {
      order: this.mapOrder(orderRow, (itemRows ?? []) as Record<string, unknown>[]),
      duplicate: Boolean(res.duplicate),
    };
  }

  private async hydrateOrders(rows: Record<string, unknown>[]): Promise<Order[]> {
    if (rows.length === 0) return [];
    const ids = rows.map((r) => String(r.id));
    const { data: itemRows } = await this.client
      .from('order_items')
      .select('*')
      .in('order_id', ids);
    const byOrder = new Map<string, Record<string, unknown>[]>();
    for (const item of (itemRows ?? []) as Record<string, unknown>[]) {
      const oid = String(item.order_id);
      byOrder.set(oid, [...(byOrder.get(oid) ?? []), item]);
    }
    return rows.map((r) => this.mapOrder(r, byOrder.get(String(r.id)) ?? []));
  }

  async listCustomerOrders(userId: string, email: string): Promise<Order[]> {
    const { data, error } = await this.client
      .from('orders')
      .select('*')
      .or(`customer_id.eq.${userId},customer_email.eq.${email.toLowerCase()}`)
      .order('created_at', { ascending: false });
    if (error) throw new RepoError('Unable to load order history.', 500);
    return this.hydrateOrders((data ?? []) as Record<string, unknown>[]);
  }

  async listAllOrders(): Promise<Order[]> {
    const { data, error } = await this.client.from('orders').select('*').order('created_at', { ascending: false });
    if (error) throw new RepoError('Unable to load orders.', 500);
    return this.hydrateOrders((data ?? []) as Record<string, unknown>[]);
  }

  async updateOrder(id: string, input: UpdateOrderInput): Promise<Order> {
    const { data: existing } = await this.client.from('orders').select('status_timeline').eq('id', id).maybeSingle();
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (input.status !== undefined) patch.status = input.status;
    if (input.paymentStatus !== undefined) patch.payment_status = input.paymentStatus;
    if (input.fulfillmentNote !== undefined) patch.fulfillment_note = input.fulfillmentNote;
    if (input.trackingCarrier !== undefined) patch.tracking_carrier = input.trackingCarrier;
    if (input.trackingNumber !== undefined) patch.tracking_number = input.trackingNumber;
    if (input.trackingUrl !== undefined) patch.tracking_url = input.trackingUrl;
    if (input.inventoryState !== undefined) patch.inventory_state = input.inventoryState;
    if (input.reservationExpiresAt !== undefined) patch.reservation_expires_at = input.reservationExpiresAt;
    if (input.paymentReference !== undefined) patch.payment_reference = input.paymentReference;
    if (input.paymentVerifiedBy !== undefined) patch.payment_verified_by = input.paymentVerifiedBy;
    if (input.paymentVerifiedAt !== undefined) patch.payment_verified_at = input.paymentVerifiedAt;
    if (input.cancelledReason !== undefined) patch.cancelled_reason = input.cancelledReason;
    if (input.cancelledAt !== undefined) patch.cancelled_at = input.cancelledAt;
    if (input.timelineEntry) {
      const timeline = Array.isArray(existing?.status_timeline)
        ? [...(existing.status_timeline as OrderStatusEvent[]), input.timelineEntry]
        : [input.timelineEntry];
      patch.status_timeline = timeline;
    }
    const { data, error } = await this.client.from('orders').update(patch).eq('id', id).select('*').single();
    if (error || !data) throw new RepoError('Order not found or update failed.', 404);
    const { data: items } = await this.client.from('order_items').select('*').eq('order_id', id);
    return this.mapOrder(data, (items ?? []) as Record<string, unknown>[]);
  }

  async confirmOrderReservation(orderId: string, actorName: string, actorId?: string): Promise<Order> {
    const orders = await this.listAllOrders();
    const order = orders.find((o) => o.id === orderId);
    if (!order) throw new RepoError('Order not found.', 404);
    if (order.inventoryState === 'deducted') return order;
    for (const item of order.items) {
      if (item.variantId) {
        const { data: v } = await this.client
          .from('product_variants')
          .select('stock_quantity, reserved_quantity')
          .eq('id', item.variantId)
          .maybeSingle();
        if (v) {
          const before = Number(v.stock_quantity);
          const after = Math.max(0, before - item.quantity);
          const reservedAfter = Math.max(0, Number(v.reserved_quantity ?? 0) - item.quantity);
          await this.client
            .from('product_variants')
            .update({ stock_quantity: after, reserved_quantity: reservedAfter })
            .eq('id', item.variantId);
          await logInventoryMovement({
            productId: item.productId,
            variantId: item.variantId,
            productName: item.productName,
            variantLabel: item.variantLabel,
            actorId,
            actorName,
            movementType: 'confirm_gpay',
            quantityDelta: -item.quantity,
            stockBefore: before,
            stockAfter: after,
            reservedAfter,
            reason: `Google Pay payment verified for ${order.orderNumber}`,
            orderId: order.id,
          });
        }
      }
      const { data: p } = await this.client
        .from('products')
        .select('stock_quantity')
        .eq('id', item.productId)
        .maybeSingle();
      if (p) {
        await this.client
          .from('products')
          .update({ stock_quantity: Math.max(0, Number(p.stock_quantity) - item.quantity) })
          .eq('id', item.productId);
      }
    }
    return this.updateOrder(orderId, {
      inventoryState: 'deducted',
      reservationExpiresAt: null,
      paymentStatus: 'paid',
      paymentVerifiedBy: actorName,
      paymentVerifiedAt: new Date().toISOString(),
    });
  }

  async releaseOrderReservation(orderId: string, actorName: string, reason: string, actorId?: string): Promise<Order> {
    const orders = await this.listAllOrders();
    const order = orders.find((o) => o.id === orderId);
    if (!order) throw new RepoError('Order not found.', 404);
    if (order.inventoryState !== 'reserved') return order;
    for (const item of order.items) {
      if (item.variantId) {
        const { data: v } = await this.client
          .from('product_variants')
          .select('stock_quantity, reserved_quantity')
          .eq('id', item.variantId)
          .maybeSingle();
        if (v) {
          const stock = Number(v.stock_quantity);
          const reservedAfter = Math.max(0, Number(v.reserved_quantity ?? 0) - item.quantity);
          await this.client
            .from('product_variants')
            .update({ reserved_quantity: reservedAfter })
            .eq('id', item.variantId);
          await logInventoryMovement({
            productId: item.productId,
            variantId: item.variantId,
            productName: item.productName,
            variantLabel: item.variantLabel,
            actorId,
            actorName,
            movementType: 'release_gpay',
            quantityDelta: 0,
            stockBefore: stock,
            stockAfter: stock,
            reservedAfter,
            reason,
            orderId: order.id,
          });
        }
      }
    }
    return this.updateOrder(orderId, {
      inventoryState: 'released',
      reservationExpiresAt: null,
    });
  }

  async restockOrderItems(
    orderId: string,
    actorName: string,
    reason: string,
    movementType: 'cancel_restock' | 'return_restock',
    actorId?: string
  ): Promise<Order> {
    const orders = await this.listAllOrders();
    const order = orders.find((o) => o.id === orderId);
    if (!order) throw new RepoError('Order not found.', 404);
    if (order.inventoryState === 'reserved') {
      return this.releaseOrderReservation(orderId, actorName, reason, actorId);
    }
    if (order.inventoryState === 'restocked' || order.inventoryState === 'released') return order;
    for (const item of order.items) {
      if (item.variantId) {
        const { data: v } = await this.client
          .from('product_variants')
          .select('stock_quantity, reserved_quantity')
          .eq('id', item.variantId)
          .maybeSingle();
        if (v) {
          const before = Number(v.stock_quantity);
          const after = before + item.quantity;
          await this.client.from('product_variants').update({ stock_quantity: after }).eq('id', item.variantId);
          await logInventoryMovement({
            productId: item.productId,
            variantId: item.variantId,
            productName: item.productName,
            variantLabel: item.variantLabel,
            actorId,
            actorName,
            movementType,
            quantityDelta: item.quantity,
            stockBefore: before,
            stockAfter: after,
            reservedAfter: Number(v.reserved_quantity ?? 0),
            reason,
            orderId: order.id,
          });
        }
      }
      const { data: p } = await this.client
        .from('products')
        .select('stock_quantity')
        .eq('id', item.productId)
        .maybeSingle();
      if (p) {
        await this.client
          .from('products')
          .update({ stock_quantity: Number(p.stock_quantity) + item.quantity })
          .eq('id', item.productId);
      }
    }
    return this.updateOrder(orderId, { inventoryState: 'restocked' });
  }

  async adjustVariantStock(input: {
    productId: string;
    variantId: string;
    delta: number;
    reason: string;
    actorName: string;
    actorId?: string;
  }): Promise<Product> {
    const { data: v } = await this.client
      .from('product_variants')
      .select('*')
      .eq('id', input.variantId)
      .eq('product_id', input.productId)
      .maybeSingle();
    if (!v) throw new RepoError('Variant not found.', 404);
    const before = Number(v.stock_quantity);
    const reserved = Number(v.reserved_quantity ?? 0);
    const after = before + input.delta;
    if (after < reserved) {
      throw new RepoError(`Stock cannot drop below reserved quantity (${reserved}).`, 400);
    }
    await this.client.from('product_variants').update({ stock_quantity: after }).eq('id', input.variantId);
    const { data: p } = await this.client.from('products').select('name, stock_quantity').eq('id', input.productId).single();
    if (p) {
      await this.client
        .from('products')
        .update({ stock_quantity: Math.max(0, Number(p.stock_quantity) + input.delta) })
        .eq('id', input.productId);
    }
    await logInventoryMovement({
      productId: input.productId,
      variantId: input.variantId,
      productName: String(p?.name ?? 'Product'),
      variantLabel: String(v.label ?? 'Standard'),
      actorId: input.actorId,
      actorName: input.actorName,
      movementType: 'manual_adjust',
      quantityDelta: input.delta,
      stockBefore: before,
      stockAfter: after,
      reservedAfter: reserved,
      reason: input.reason,
    });
    const all = await this.listAllProducts();
    const updated = all.find((x) => x.id === input.productId);
    if (!updated) throw new RepoError('Product not found.', 404);
    return updated;
  }

  async expireStaleReservations(): Promise<number> {
    const orders = await this.listAllOrders();
    const now = Date.now();
    let count = 0;
    for (const o of orders) {
      if (
        o.paymentMethod === 'gpay' &&
        o.inventoryState === 'reserved' &&
        o.paymentStatus === 'pending' &&
        o.reservationExpiresAt &&
        new Date(o.reservationExpiresAt).getTime() < now
      ) {
        await this.releaseOrderReservation(o.id, 'System', 'Google Pay reservation window expired.');
        await this.updateOrder(o.id, {
          status: 'cancelled',
          paymentStatus: 'cancelled',
          cancelledReason: 'Payment window expired automatically.',
          cancelledAt: new Date().toISOString(),
          timelineEntry: {
            status: 'cancelled',
            note: 'Payment reservation expired and stock was released.',
            actor: 'System',
            timestamp: new Date().toISOString(),
          },
        });
        count += 1;
      }
    }
    return count;
  }

  async listAllProducts(): Promise<Product[]> {
    const [prods, vars] = await Promise.all([
      this.client.from('products').select('*').order('updated_at', { ascending: false }),
      this.client.from('product_variants').select('*'),
    ]);
    if (prods.error) throw new RepoError('Unable to load products.', 500);
    const varsByProd = new Map<string, Record<string, unknown>[]>();
    for (const v of (vars.data ?? []) as Record<string, unknown>[]) {
      const pid = String(v.product_id);
      varsByProd.set(pid, [...(varsByProd.get(pid) ?? []), v]);
    }
    return ((prods.data ?? []) as Record<string, unknown>[]).map((p) =>
      this.mapProduct(p, varsByProd.get(String(p.id)) ?? [])
    );
  }

  async createProduct(
    input: Omit<
      Product,
      'id' | 'slug' | 'updatedAt' | 'isPlaceholder' | 'images' | 'specifications' | 'variants' | 'status' | 'lowStockThreshold'
    > & {
      imageUrl?: string;
      images?: string[];
      lowStockThreshold?: number;
      status?: ProductStatus;
      variants?: Product['variants'];
      specifications?: Product['specifications'];
    }
  ): Promise<Product> {
    const slug = `${slugify(input.name)}-${Math.floor(100 + Math.random() * 900)}`;
    const imageList =
      input.images && input.images.length > 0
        ? input.images
        : [input.imageUrl || CATEGORY_IMAGE_FALLBACK[input.categorySlug]];
    const insertRow: Record<string, unknown> = {
      slug,
      sku: input.sku,
      name: input.name,
      description: input.description,
      category_slug: input.categorySlug,
      subcategory: input.subcategory,
      base_price_inr: input.basePriceInr,
      unit_label: input.unitLabel,
      stock_quantity: input.stockQuantity,
      low_stock_threshold: input.lowStockThreshold ?? 10,
      status: input.status ?? 'active',
      is_featured: input.isFeatured,
      is_new_arrival: input.isNewArrival,
      is_popular: input.isPopular,
      images: imageList,
      specifications:
        input.specifications && input.specifications.length > 0
          ? input.specifications
          : [{ label: 'Category', value: input.subcategory }],
      is_placeholder: false,
    };
    if (input.discountPriceInr !== undefined) {
      insertRow.discount_price_inr = input.discountPriceInr;
    }

    const { data, error } = await this.client.from('products').insert(insertRow).select('*').single();
    if (error || !data) throw new RepoError('Could not create product in Supabase.', 400);

    const variantRows =
      input.variants && input.variants.length > 0
        ? input.variants.map((v) => ({
            product_id: data.id,
            label: v.label,
            size: v.size || 'Standard',
            color_name: v.colorName || 'Black',
            color_hex: v.colorHex || '#111111',
            fabric_detail: v.fabricDetail || input.subcategory,
            price_inr: v.priceInr,
            stock_quantity: v.stockQuantity,
            sku_suffix: v.skuSuffix || 'STD',
          }))
        : [
            {
              product_id: data.id,
              label: 'Standard Option',
              size: 'Standard',
              color_name: 'Jet Black',
              color_hex: '#111111',
              fabric_detail: input.subcategory,
              price_inr: input.basePriceInr,
              stock_quantity: input.stockQuantity,
              sku_suffix: 'STD',
            },
          ];

    const { data: vData } = await this.client.from('product_variants').insert(variantRows).select('*');
    return this.mapProduct(data, (vData ?? []) as Record<string, unknown>[]);
  }

  async updateProduct(
    id: string,
    input: Partial<
      Pick<
        Product,
        | 'name'
        | 'sku'
        | 'categorySlug'
        | 'subcategory'
        | 'description'
        | 'unitLabel'
        | 'basePriceInr'
        | 'discountPriceInr'
        | 'stockQuantity'
        | 'lowStockThreshold'
        | 'isFeatured'
        | 'isNewArrival'
        | 'isPopular'
        | 'status'
        | 'images'
        | 'variants'
        | 'specifications'
      >
    >
  ): Promise<Product> {
    const patch: Record<string, unknown> = {};
    if (input.name !== undefined) patch.name = input.name;
    if (input.sku !== undefined) patch.sku = input.sku;
    if (input.categorySlug !== undefined) patch.category_slug = input.categorySlug;
    if (input.subcategory !== undefined) patch.subcategory = input.subcategory;
    if (input.description !== undefined) patch.description = input.description;
    if (input.unitLabel !== undefined) patch.unit_label = input.unitLabel;
    if (input.basePriceInr !== undefined) patch.base_price_inr = input.basePriceInr;
    if (input.discountPriceInr !== undefined) patch.discount_price_inr = input.discountPriceInr;
    if (input.stockQuantity !== undefined) patch.stock_quantity = input.stockQuantity;
    if (input.lowStockThreshold !== undefined) patch.low_stock_threshold = input.lowStockThreshold;
    if (input.isFeatured !== undefined) patch.is_featured = input.isFeatured;
    if (input.isNewArrival !== undefined) patch.is_new_arrival = input.isNewArrival;
    if (input.isPopular !== undefined) patch.is_popular = input.isPopular;
    if (input.status !== undefined) patch.status = input.status;
    if (input.images !== undefined) patch.images = input.images;
    if (input.specifications !== undefined) patch.specifications = input.specifications;

    let data: Record<string, unknown> | null = null;
    if (Object.keys(patch).length > 0) {
      const res = await this.client.from('products').update(patch).eq('id', id).select('*').single();
      if (res.error || !res.data) throw new RepoError('Product not found.', 404);
      data = res.data as Record<string, unknown>;
    } else {
      const res = await this.client.from('products').select('*').eq('id', id).single();
      if (res.error || !res.data) throw new RepoError('Product not found.', 404);
      data = res.data as Record<string, unknown>;
    }

    if (input.variants !== undefined) {
      await this.client.from('product_variants').delete().eq('product_id', id);
      if (input.variants.length > 0) {
        const variantRows = input.variants.map((v) => ({
          product_id: id,
          label: v.label,
          size: v.size || 'Standard',
          color_name: v.colorName || 'Black',
          color_hex: v.colorHex || '#111111',
          fabric_detail: v.fabricDetail || String(data!.subcategory ?? ''),
          price_inr: v.priceInr,
          stock_quantity: v.stockQuantity,
          sku_suffix: v.skuSuffix || 'STD',
        }));
        await this.client.from('product_variants').insert(variantRows);
      }
    }

    const { data: vars } = await this.client.from('product_variants').select('*').eq('product_id', id);
    return this.mapProduct(data, (vars ?? []) as Record<string, unknown>[]);
  }

  async deleteProduct(id: string): Promise<void> {
    const { error } = await this.client.from('products').delete().eq('id', id);
    if (error) throw new RepoError('Could not delete product.', 400);
  }

  async listAllBanners(): Promise<HeroBanner[]> {
    const { data, error } = await this.client.from('hero_banners').select('*').order('sort_order');
    if (error) throw new RepoError('Unable to load banners.', 500);
    return ((data ?? []) as Record<string, unknown>[]).map((b) => ({
      id: String(b.id),
      eyebrow: String(b.eyebrow),
      title: String(b.title),
      subtitle: String(b.subtitle),
      ctaLabel: String(b.cta_label),
      ctaTarget: String(b.cta_target),
      imageUrl: String(b.image_url),
      promotionId: b.promotion_id ? String(b.promotion_id) : null,
      sortOrder: Number(b.sort_order),
      isActive: Boolean(b.is_active),
      isPlaceholder: Boolean(b.is_placeholder),
    }));
  }

  async createBanner(input: Omit<HeroBanner, 'id' | 'sortOrder' | 'isActive' | 'isPlaceholder'>): Promise<HeroBanner> {
    const { count } = await this.client.from('hero_banners').select('id', { count: 'exact', head: true });
    const { data, error } = await this.client
      .from('hero_banners')
      .insert({
        eyebrow: input.eyebrow,
        title: input.title,
        subtitle: input.subtitle,
        cta_label: input.ctaLabel,
        cta_target: input.ctaTarget,
        image_url: input.imageUrl,
        promotion_id: input.promotionId,
        sort_order: (count ?? 0) + 1,
        is_active: true,
        is_placeholder: false,
      })
      .select('*')
      .single();
    if (error || !data) throw new RepoError('Failed to create banner.', 400);
    return {
      id: String(data.id),
      eyebrow: String(data.eyebrow),
      title: String(data.title),
      subtitle: String(data.subtitle),
      ctaLabel: String(data.cta_label),
      ctaTarget: String(data.cta_target),
      imageUrl: String(data.image_url),
      promotionId: data.promotion_id ? String(data.promotion_id) : null,
      sortOrder: Number(data.sort_order),
      isActive: Boolean(data.is_active),
      isPlaceholder: Boolean(data.is_placeholder),
    };
  }

  async updateBanner(id: string, input: Partial<Pick<HeroBanner, 'title' | 'subtitle' | 'ctaLabel' | 'isActive' | 'sortOrder' | 'promotionId'>>): Promise<HeroBanner> {
    const patch: Record<string, unknown> = {};
    if (input.title !== undefined) patch.title = input.title;
    if (input.subtitle !== undefined) patch.subtitle = input.subtitle;
    if (input.ctaLabel !== undefined) patch.cta_label = input.ctaLabel;
    if (input.isActive !== undefined) patch.is_active = input.isActive;
    if (input.sortOrder !== undefined) patch.sort_order = input.sortOrder;
    if (input.promotionId !== undefined) patch.promotion_id = input.promotionId;
    const { data, error } = await this.client.from('hero_banners').update(patch).eq('id', id).select('*').single();
    if (error || !data) throw new RepoError('Banner not found.', 404);
    return {
      id: String(data.id),
      eyebrow: String(data.eyebrow),
      title: String(data.title),
      subtitle: String(data.subtitle),
      ctaLabel: String(data.cta_label),
      ctaTarget: String(data.cta_target),
      imageUrl: String(data.image_url),
      promotionId: data.promotion_id ? String(data.promotion_id) : null,
      sortOrder: Number(data.sort_order),
      isActive: Boolean(data.is_active),
      isPlaceholder: Boolean(data.is_placeholder),
    };
  }

  async listAllCollections(): Promise<HomeCollection[]> {
    const { data, error } = await this.client.from('home_collections').select('*').order('sort_order');
    if (error) throw new RepoError('Unable to load collections.', 500);
    return ((data ?? []) as Record<string, unknown>[]).map((c) => ({
      id: String(c.id),
      slug: String(c.slug),
      title: String(c.title),
      subtitle: String(c.subtitle),
      categorySlug: (c.category_slug as CategorySlug | null) ?? null,
      sortOrder: Number(c.sort_order),
      isActive: Boolean(c.is_active),
      productIds: Array.isArray(c.product_ids) ? (c.product_ids as string[]) : [],
    }));
  }

  async updateCollection(id: string, input: Partial<Pick<HomeCollection, 'title' | 'subtitle' | 'isActive'>>): Promise<HomeCollection> {
    const patch: Record<string, unknown> = {};
    if (input.title !== undefined) patch.title = input.title;
    if (input.subtitle !== undefined) patch.subtitle = input.subtitle;
    if (input.isActive !== undefined) patch.is_active = input.isActive;
    const { data, error } = await this.client.from('home_collections').update(patch).eq('id', id).select('*').single();
    if (error || !data) throw new RepoError('Collection not found.', 404);
    return {
      id: String(data.id),
      slug: String(data.slug),
      title: String(data.title),
      subtitle: String(data.subtitle),
      categorySlug: (data.category_slug as CategorySlug | null) ?? null,
      sortOrder: Number(data.sort_order),
      isActive: Boolean(data.is_active),
      productIds: Array.isArray(data.product_ids) ? (data.product_ids as string[]) : [],
    };
  }

  async listAllTickerMessages(): Promise<TickerMessage[]> {
    const { data, error } = await this.client.from('ticker_messages').select('*').order('sort_order');
    if (error) throw new RepoError('Unable to load ticker messages.', 500);
    return ((data ?? []) as Record<string, unknown>[]).map((t) => ({
      id: String(t.id),
      text: String(t.text),
      iconName: (t.icon_name as TickerMessage['iconName']) ?? 'tag',
      linkTarget: String(t.link_target ?? '/catalog'),
      promotionId: t.promotion_id ? String(t.promotion_id) : null,
      sortOrder: Number(t.sort_order),
      isActive: Boolean(t.is_active),
    }));
  }

  async createTickerMessage(input: Omit<TickerMessage, 'id' | 'sortOrder'>): Promise<TickerMessage> {
    const { count } = await this.client.from('ticker_messages').select('id', { count: 'exact', head: true });
    const { data, error } = await this.client
      .from('ticker_messages')
      .insert({
        text: input.text,
        icon_name: input.iconName,
        link_target: input.linkTarget,
        promotion_id: input.promotionId,
        sort_order: (count ?? 0) + 1,
        is_active: input.isActive,
      })
      .select('*')
      .single();
    if (error || !data) throw new RepoError('Could not add ticker message.', 400);
    return {
      id: String(data.id),
      text: String(data.text),
      iconName: (data.icon_name as TickerMessage['iconName']) ?? 'tag',
      linkTarget: String(data.link_target),
      promotionId: data.promotion_id ? String(data.promotion_id) : null,
      sortOrder: Number(data.sort_order),
      isActive: Boolean(data.is_active),
    };
  }

  async updateTickerMessage(id: string, input: Partial<Omit<TickerMessage, 'id'>>): Promise<TickerMessage> {
    const patch: Record<string, unknown> = {};
    if (input.text !== undefined) patch.text = input.text;
    if (input.iconName !== undefined) patch.icon_name = input.iconName;
    if (input.linkTarget !== undefined) patch.link_target = input.linkTarget;
    if (input.isActive !== undefined) patch.is_active = input.isActive;
    if (input.sortOrder !== undefined) patch.sort_order = input.sortOrder;
    const { data, error } = await this.client.from('ticker_messages').update(patch).eq('id', id).select('*').single();
    if (error || !data) throw new RepoError('Ticker message not found.', 404);
    return {
      id: String(data.id),
      text: String(data.text),
      iconName: (data.icon_name as TickerMessage['iconName']) ?? 'tag',
      linkTarget: String(data.link_target),
      promotionId: data.promotion_id ? String(data.promotion_id) : null,
      sortOrder: Number(data.sort_order),
      isActive: Boolean(data.is_active),
    };
  }

  async deleteTickerMessage(id: string): Promise<void> {
    await this.client.from('ticker_messages').delete().eq('id', id);
  }

  async listAllPromotions(): Promise<Promotion[]> {
    const { data, error } = await this.client.from('promotions').select('*').order('updated_at', { ascending: false });
    if (error) throw new RepoError('Unable to load promotions.', 500);
    return ((data ?? []) as Record<string, unknown>[]).map((r) => this.mapPromotion(r));
  }

  async createPromotion(input: Omit<Promotion, 'id' | 'updatedAt' | 'isApproved' | 'isActive'> & { isApproved?: boolean; isActive?: boolean }): Promise<Promotion> {
    const { data, error } = await this.client
      .from('promotions')
      .insert({
        code: input.code.toUpperCase(),
        title: input.title,
        badge_text: input.badgeText,
        description: input.description,
        discount_percent: input.discountPercent,
        category_slug: input.categorySlug,
        is_approved: Boolean(input.isApproved),
        is_active: Boolean(input.isActive),
        starts_at: input.startsAt,
        ends_at: input.endsAt,
      })
      .select('*')
      .single();
    if (error || !data) throw new RepoError('Could not create promotion.', 400);
    return this.mapPromotion(data);
  }

  async updatePromotion(id: string, input: Partial<Omit<Promotion, 'id' | 'updatedAt'>>): Promise<Promotion> {
    const patch: Record<string, unknown> = {};
    if (input.title !== undefined) patch.title = input.title;
    if (input.badgeText !== undefined) patch.badge_text = input.badgeText;
    if (input.description !== undefined) patch.description = input.description;
    if (input.discountPercent !== undefined) patch.discount_percent = input.discountPercent;
    if (input.categorySlug !== undefined) patch.category_slug = input.categorySlug;
    if (input.isApproved !== undefined) patch.is_approved = input.isApproved;
    if (input.isActive !== undefined) patch.is_active = input.isActive;
    if (input.startsAt !== undefined) patch.starts_at = input.startsAt;
    if (input.endsAt !== undefined) patch.ends_at = input.endsAt;
    const { data, error } = await this.client.from('promotions').update(patch).eq('id', id).select('*').single();
    if (error || !data) throw new RepoError('Promotion not found.', 404);
    return this.mapPromotion(data);
  }

  async listShops(): Promise<Shop[]> {
    const { data, error } = await this.client.from('shops').select('*').order('code');
    if (error) throw new RepoError('Unable to load shops.', 500);
    return ((data ?? []) as Record<string, unknown>[]).map((s) => ({
      id: String(s.id),
      code: String(s.code),
      name: String(s.name),
      cityLabel: String(s.city_label),
      managerName: String(s.manager_name),
      status: s.status as Shop['status'],
      operationalNotes: String(s.operational_notes ?? ''),
      stockUnitsTarget: Number(s.stock_units_target),
      currentStockUnits: Number(s.current_stock_units),
      isPlaceholder: Boolean(s.is_placeholder),
    }));
  }

  async createShop(input: Omit<Shop, 'id' | 'currentStockUnits' | 'isPlaceholder' | 'status'>): Promise<Shop> {
    const { data, error } = await this.client
      .from('shops')
      .insert({
        code: input.code,
        name: input.name,
        city_label: input.cityLabel,
        manager_name: input.managerName,
        operational_notes: input.operationalNotes,
        stock_units_target: input.stockUnitsTarget,
        status: 'planned',
        is_placeholder: false,
      })
      .select('*')
      .single();
    if (error || !data) throw new RepoError('Could not create shop.', 400);
    return {
      id: String(data.id),
      code: String(data.code),
      name: String(data.name),
      cityLabel: String(data.city_label),
      managerName: String(data.manager_name),
      status: data.status as Shop['status'],
      operationalNotes: String(data.operational_notes ?? ''),
      stockUnitsTarget: Number(data.stock_units_target),
      currentStockUnits: Number(data.current_stock_units),
      isPlaceholder: Boolean(data.is_placeholder),
    };
  }

  async updateShop(id: string, input: Partial<Pick<Shop, 'managerName' | 'operationalNotes' | 'stockUnitsTarget' | 'currentStockUnits'>>): Promise<Shop> {
    const patch: Record<string, unknown> = {};
    if (input.managerName !== undefined) patch.manager_name = input.managerName;
    if (input.operationalNotes !== undefined) patch.operational_notes = input.operationalNotes;
    if (input.stockUnitsTarget !== undefined) patch.stock_units_target = input.stockUnitsTarget;
    if (input.currentStockUnits !== undefined) patch.current_stock_units = input.currentStockUnits;
    const { data, error } = await this.client.from('shops').update(patch).eq('id', id).select('*').single();
    if (error || !data) throw new RepoError('Shop not found.', 404);
    return {
      id: String(data.id),
      code: String(data.code),
      name: String(data.name),
      cityLabel: String(data.city_label),
      managerName: String(data.manager_name),
      status: data.status as Shop['status'],
      operationalNotes: String(data.operational_notes ?? ''),
      stockUnitsTarget: Number(data.stock_units_target),
      currentStockUnits: Number(data.current_stock_units),
      isPlaceholder: Boolean(data.is_placeholder),
    };
  }

  async listInvoices(): Promise<BillingInvoice[]> {
    const { data, error } = await this.client.from('billing_invoices').select('*').order('created_at', { ascending: false });
    if (error) throw new RepoError('Unable to load invoices.', 500);
    return ((data ?? []) as Record<string, unknown>[]).map((i) => ({
      id: String(i.id),
      invoiceNumber: String(i.invoice_number),
      customerName: String(i.customer_name),
      shopName: String(i.shop_name),
      items: (i.line_items as BillingInvoice['items']) ?? [],
      subtotalInr: Number(i.subtotal_inr),
      status: 'draft_placeholder',
      createdByName: String(i.created_by_name),
      notes: String(i.notes ?? ''),
      createdAt: String(i.created_at),
    }));
  }

  async createInvoice(input: { customerName: string; shopName: string; notes: string; createdById: string; createdByName: string; items: BillingInvoice['items'] }): Promise<BillingInvoice> {
    const subtotalInr = input.items.reduce((s, i) => s + i.lineTotalInr, 0);
    const invoiceNumber = `DRAFT-INV-${Date.now().toString().slice(-5)}`;
    const { data, error } = await this.client
      .from('billing_invoices')
      .insert({
        invoice_number: invoiceNumber,
        customer_name: input.customerName,
        shop_name: input.shopName,
        line_items: input.items,
        subtotal_inr: subtotalInr,
        status: 'draft_placeholder',
        created_by: input.createdById,
        created_by_name: input.createdByName,
        notes: input.notes,
      })
      .select('*')
      .single();
    if (error || !data) throw new RepoError('Could not save billing draft.', 500);
    return {
      id: String(data.id),
      invoiceNumber: String(data.invoice_number),
      customerName: String(data.customer_name),
      shopName: String(data.shop_name),
      items: (data.line_items as BillingInvoice['items']) ?? [],
      subtotalInr: Number(data.subtotal_inr),
      status: 'draft_placeholder',
      createdByName: String(data.created_by_name),
      notes: String(data.notes ?? ''),
      createdAt: String(data.created_at),
    };
  }

  async listRestockRequests(): Promise<RestockRequest[]> {
    const { data, error } = await this.client.from('restock_requests').select('*').order('created_at', { ascending: false });
    if (error) throw new RepoError('Unable to load restock requests.', 500);
    return ((data ?? []) as Record<string, unknown>[]).map((r) => ({
      id: String(r.id),
      productId: String(r.product_id),
      productName: String(r.product_name),
      shopName: String(r.shop_name),
      requestedQuantity: Number(r.requested_quantity),
      reason: String(r.reason),
      status: r.status as RestockStatus,
      requestedByName: String(r.requested_by_name),
      reviewedByName: String(r.reviewed_by_name ?? ''),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    }));
  }

  async createRestockRequest(input: { productId: string; shopName: string; requestedQuantity: number; reason: string; requestedById: string; requestedByName: string }): Promise<RestockRequest> {
    const { data: product } = await this.client.from('products').select('name').eq('id', input.productId).single();
    if (!product) throw new RepoError('Product not found.', 404);
    const { data, error } = await this.client
      .from('restock_requests')
      .insert({
        product_id: input.productId,
        product_name: product.name,
        shop_name: input.shopName,
        requested_quantity: input.requestedQuantity,
        reason: input.reason,
        status: 'requested',
        requested_by: input.requestedById,
        requested_by_name: input.requestedByName,
      })
      .select('*')
      .single();
    if (error || !data) throw new RepoError('Could not create restock request.', 400);
    return {
      id: String(data.id),
      productId: String(data.product_id),
      productName: String(data.product_name),
      shopName: String(data.shop_name),
      requestedQuantity: Number(data.requested_quantity),
      reason: String(data.reason),
      status: data.status as RestockStatus,
      requestedByName: String(data.requested_by_name),
      reviewedByName: String(data.reviewed_by_name ?? ''),
      createdAt: String(data.created_at),
      updatedAt: String(data.updated_at),
    };
  }

  async updateRestockRequest(id: string, status: RestockStatus, reviewerName: string, reviewerRole: PortalRole): Promise<RestockRequest> {
    if ((status === 'approved' || status === 'declined') && reviewerRole === 'staff') {
      throw new RepoError('Only managers or CEO can approve or decline requests.', 403);
    }
    const { data: existing } = await this.client.from('restock_requests').select('*').eq('id', id).maybeSingle();
    if (!existing) throw new RepoError('Restock request not found.', 404);

    if (status === 'received' && existing.status !== 'received') {
      const { data: prod } = await this.client
        .from('products')
        .select('stock_quantity')
        .eq('id', existing.product_id)
        .single();
      if (prod) {
        await this.client
          .from('products')
          .update({ stock_quantity: Number(prod.stock_quantity) + Number(existing.requested_quantity) })
          .eq('id', existing.product_id);
      }
    }

    const { data, error } = await this.client
      .from('restock_requests')
      .update({ status, reviewed_by_name: reviewerName })
      .eq('id', id)
      .select('*')
      .single();
    if (error || !data) throw new RepoError('Could not update restock request.', 500);
    return {
      id: String(data.id),
      productId: String(data.product_id),
      productName: String(data.product_name),
      shopName: String(data.shop_name),
      requestedQuantity: Number(data.requested_quantity),
      reason: String(data.reason),
      status: data.status as RestockStatus,
      requestedByName: String(data.requested_by_name),
      reviewedByName: String(data.reviewed_by_name ?? ''),
      createdAt: String(data.created_at),
      updatedAt: String(data.updated_at),
    };
  }

  async getSettings(): Promise<SiteSettings> {
    const { data } = await this.client.from('site_settings').select('*').eq('id', 1).maybeSingle();
    if (!data) return INITIAL_SITE_SETTINGS;
    return {
      businessName: String(data.business_name),
      tagline: String(data.tagline),
      addressPlaceholder: String(data.address_placeholder),
      phonePlaceholder: String(data.phone_placeholder),
      emailPlaceholder: String(data.email_placeholder),
      hoursPlaceholder: String(data.hours_placeholder),
      tradeModeNotice: String(data.trade_mode_notice),
      shippingPolicyNotice: String(data.shipping_policy_notice),
      returnPolicyNotice: String(data.return_policy_notice),
      paymentPolicyNotice: String(data.payment_policy_notice),
      gpayMerchantPhone: String(data.gpay_merchant_phone ?? ''),
      gpayMerchantName: String(data.gpay_merchant_name ?? 'ROZZOR'),
      gpayUpiId: String(data.gpay_upi_id ?? ''),
      shippingFeeInr: Number(data.shipping_fee_inr ?? 99),
      freeShippingAboveInr: Number(data.free_shipping_above_inr ?? 1999),
      estimatedDeliveryNote: String(data.estimated_delivery_note ?? '3–7 business days across India'),
      ceoNotificationEmail: String(data.ceo_notification_email ?? ''),
      managerNotificationEmail: String(data.manager_notification_email ?? ''),
      reservationExpiryMinutes: Number(data.reservation_expiry_minutes ?? 30),
      updatedAt: String(data.updated_at),
    };
  }

  async updateSettings(input: Partial<SiteSettings>): Promise<SiteSettings> {
    const patch: Record<string, unknown> = { id: 1 };
    if (input.tagline !== undefined) patch.tagline = input.tagline;
    if (input.addressPlaceholder !== undefined) patch.address_placeholder = input.addressPlaceholder;
    if (input.phonePlaceholder !== undefined) patch.phone_placeholder = input.phonePlaceholder;
    if (input.emailPlaceholder !== undefined) patch.email_placeholder = input.emailPlaceholder;
    if (input.hoursPlaceholder !== undefined) patch.hours_placeholder = input.hoursPlaceholder;
    if (input.tradeModeNotice !== undefined) patch.trade_mode_notice = input.tradeModeNotice;
    if (input.shippingPolicyNotice !== undefined) patch.shipping_policy_notice = input.shippingPolicyNotice;
    if (input.returnPolicyNotice !== undefined) patch.return_policy_notice = input.returnPolicyNotice;
    if (input.paymentPolicyNotice !== undefined) patch.payment_policy_notice = input.paymentPolicyNotice;
    if (input.gpayMerchantPhone !== undefined) patch.gpay_merchant_phone = input.gpayMerchantPhone;
    if (input.gpayMerchantName !== undefined) patch.gpay_merchant_name = input.gpayMerchantName;
    if (input.gpayUpiId !== undefined) patch.gpay_upi_id = input.gpayUpiId;
    if (input.shippingFeeInr !== undefined) patch.shipping_fee_inr = input.shippingFeeInr;
    if (input.freeShippingAboveInr !== undefined) patch.free_shipping_above_inr = input.freeShippingAboveInr;
    if (input.estimatedDeliveryNote !== undefined) patch.estimated_delivery_note = input.estimatedDeliveryNote;
    if (input.ceoNotificationEmail !== undefined) patch.ceo_notification_email = input.ceoNotificationEmail;
    if (input.managerNotificationEmail !== undefined) patch.manager_notification_email = input.managerNotificationEmail;
    if (input.reservationExpiryMinutes !== undefined) patch.reservation_expiry_minutes = input.reservationExpiryMinutes;

    const { error } = await this.client.from('site_settings').upsert(patch);
    if (error) throw new RepoError('Could not save settings.', 500);
    return this.getSettings();
  }

  async listAuditLogs(): Promise<AuditLogEntry[]> {
    const { data, error } = await this.client.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(50);
    if (error) return [];
    return ((data ?? []) as Record<string, unknown>[]).map((r) => ({
      id: String(r.id),
      actorName: String(r.actor_name),
      action: String(r.action),
      entityType: String(r.entity_type),
      summary: String(r.summary),
      createdAt: String(r.created_at),
    }));
  }

  async addAuditLog(actorName: string, action: string, entityType: string, summary: string, actorId?: string): Promise<void> {
    await this.client.from('audit_logs').insert({
      actor_id: actorId ?? null,
      actor_name: actorName,
      action,
      entity_type: entityType,
      summary,
    });
  }
}

// =============================================================================
// 2. EXPLICIT DEV-PREVIEW REPOSITORY (NEVER ENABLED WHEN NODE_ENV=production)
// =============================================================================
class DevPreviewRepository implements RozzorRepository {
  readonly mode: StorageMode = 'dev_preview_memory';
  private users = new Map<string, StoredUser>();
  private categories: Category[] = [...INITIAL_CATEGORIES];
  private promotions: Promotion[] = [...INITIAL_PROMOTIONS];
  private tickerMessages: TickerMessage[] = [...INITIAL_TICKER_MESSAGES];
  private banners: HeroBanner[] = [...INITIAL_BANNERS];
  private collections: HomeCollection[] = [...INITIAL_COLLECTIONS];
  private products: Product[] = [...INITIAL_PRODUCTS];
  private shops: Shop[] = [...INITIAL_SHOPS];
  private orders: Order[] = [...INITIAL_ORDERS];
  private idempotencyMap = new Map<string, string>();
  private invoices: BillingInvoice[] = [...INITIAL_INVOICES];
  private restockRequests: RestockRequest[] = [...INITIAL_RESTOCK_REQUESTS];
  private auditLogs: AuditLogEntry[] = [...INITIAL_AUDIT_LOGS];
  private carts = new Map<string, CartItem[]>();
  private wishlists = new Map<string, string[]>();
  private settings: SiteSettings = { ...INITIAL_SITE_SETTINGS };

  async getStorefront(): Promise<StorefrontPayload> {
    const livePromotions = this.promotions.filter((p) => isPromotionLive(p));
    const popularityCounts: Record<string, number> = {};
    for (const order of this.orders) {
      if (order.status === 'cancelled') continue;
      for (const item of order.items) {
        if (item.productId) {
          popularityCounts[item.productId] = (popularityCounts[item.productId] ?? 0) + item.quantity;
        }
      }
    }
    const [announcements, reviewSummaries] = await Promise.all([
      listAnnouncements(true),
      getReviewSummaries(),
    ]);
    return {
      categories: [...this.categories].sort((a, b) => a.sortOrder - b.sortOrder),
      promotions: livePromotions,
      tickerMessages: this.tickerMessages
        .filter((t) => t.isActive)
        .sort((a, b) => a.sortOrder - b.sortOrder),
      banners: this.banners
        .filter((b) => b.isActive)
        .sort((a, b) => a.sortOrder - b.sortOrder),
      collections: this.collections
        .filter((c) => c.isActive)
        .sort((a, b) => a.sortOrder - b.sortOrder),
      products: this.products.filter((p) => p.status === 'active'),
      announcements,
      popularityCounts,
      reviewSummaries,
      shippingConfig: {
        shippingFeeInr: this.settings.shippingFeeInr ?? 99,
        freeShippingAboveInr: this.settings.freeShippingAboveInr ?? 1999,
        estimatedDeliveryNote: this.settings.estimatedDeliveryNote ?? '3–7 business days across India',
      },
      paymentConfig: {
        gpayEnabled: Boolean(this.settings.gpayMerchantPhone?.trim() || this.settings.gpayUpiId?.trim()),
        gpayMerchantName: this.settings.gpayMerchantName || 'ROZZOR',
        gpayMerchantPhoneConfigured: Boolean(this.settings.gpayMerchantPhone?.trim()),
        gpayMerchantPhone: this.settings.gpayMerchantPhone || '',
        gpayUpiId: this.settings.gpayUpiId || '',
        codEnabled: true,
      },
      settings: { ...this.settings },
      storageMode: this.mode,
    };
  }

  async getProductBySlug(slug: string): Promise<Product | null> {
    return this.products.find((p) => p.slug === slug && p.status === 'active') ?? null;
  }

  async findUserById(id: string): Promise<StoredUser | null> {
    return this.users.get(id) ?? null;
  }

  async findUserByEmail(email: string): Promise<StoredUser | null> {
    const lower = email.toLowerCase();
    return Array.from(this.users.values()).find((u) => u.email === lower) ?? null;
  }

  async hasCeoAccount(): Promise<boolean> {
    return Array.from(this.users.values()).some((u) => u.role === 'ceo');
  }

  async createUser(input: {
    email: string;
    fullName: string;
    phone?: string;
    passwordHash: string;
    role: PortalRole;
    staffPermissions: StaffPermission[];
    emailVerified?: boolean;
    authProvider?: AuthProvider;
  }): Promise<StoredUser> {
    if (await this.findUserByEmail(input.email)) {
      throw new RepoError('An account with this email already exists.', 409);
    }
    const user: StoredUser = {
      id: `usr-${crypto.randomUUID()}`,
      email: input.email.toLowerCase(),
      fullName: input.fullName,
      phone: input.phone ?? '',
      address: '',
      passwordHash: input.passwordHash || hashPassword(crypto.randomBytes(16).toString('hex')),
      role: input.role,
      staffPermissions: input.staffPermissions,
      isActive: true,
      emailVerified: input.emailVerified ?? false,
      authProvider: input.authProvider ?? 'email',
      createdAt: new Date().toISOString(),
    };
    this.users.set(user.id, user);
    return user;
  }

  async updateUserProfile(
    id: string,
    input: { fullName: string; phone: string; address: string; emailVerified?: boolean }
  ): Promise<UserProfile> {
    const user = this.users.get(id);
    if (!user) throw new RepoError('Account not found.', 404);
    user.fullName = input.fullName;
    user.phone = input.phone;
    user.address = input.address;
    if (input.emailVerified !== undefined) user.emailVerified = input.emailVerified;
    return sanitizeUserProfile(user);
  }

  async listUsers(): Promise<UserProfile[]> {
    return Array.from(this.users.values()).map(sanitizeUserProfile);
  }

  async updateUserAccess(
    id: string,
    input: { staffPermissions?: StaffPermission[]; isActive?: boolean; emailVerified?: boolean }
  ): Promise<UserProfile> {
    const user = this.users.get(id);
    if (!user) throw new RepoError('Account not found.', 404);
    if (input.staffPermissions !== undefined) user.staffPermissions = input.staffPermissions;
    if (input.isActive !== undefined) user.isActive = input.isActive;
    if (input.emailVerified !== undefined) user.emailVerified = input.emailVerified;
    return sanitizeUserProfile(user);
  }

  async getCart(userId: string): Promise<CartItem[]> {
    return this.carts.get(userId) ?? [];
  }

  async saveCart(userId: string, items: CartItem[]): Promise<CartItem[]> {
    this.carts.set(userId, items);
    return items;
  }

  async getWishlist(userId: string): Promise<string[]> {
    return this.wishlists.get(userId) ?? [];
  }

  async toggleWishlistItem(userId: string, productId: string): Promise<string[]> {
    const current = this.wishlists.get(userId) ?? [];
    const next = current.includes(productId)
      ? current.filter((id) => id !== productId)
      : [...current, productId];
    this.wishlists.set(userId, next);
    return next;
  }

  async syncWishlist(userId: string, productIds: string[]): Promise<string[]> {
    const current = this.wishlists.get(userId) ?? [];
    const merged = Array.from(new Set([...current, ...productIds.filter(Boolean)]));
    this.wishlists.set(userId, merged);
    return merged;
  }

  async removeWishlistItem(userId: string, productId: string): Promise<string[]> {
    const current = this.wishlists.get(userId) ?? [];
    const next = current.filter((id) => id !== productId);
    this.wishlists.set(userId, next);
    return next;
  }

  async createOrder(input: CreateOrderInput): Promise<{ order: Order; duplicate: boolean }> {
    const cleanKey = input.idempotencyKey.trim();
    if (cleanKey && this.idempotencyMap.has(cleanKey)) {
      const existingId = this.idempotencyMap.get(cleanKey)!;
      const existing = this.orders.find((o) => o.id === existingId);
      if (existing) return { order: existing, duplicate: true };
    }

    const paymentMethod: PaymentMethod = input.paymentMethod === 'gpay' ? 'gpay' : 'cod';
    const livePromos = this.promotions.filter((p) => isPromotionLive(p));
    let subtotalInr = 0;
    let discountInr = 0;
    const verifiedItems: Order['items'] = [];

    // Validate AVAILABLE (stock - reserved) across all items first (atomic check)
    for (const raw of input.items) {
      const product = this.products.find((p) => p.id === raw.productId && p.status === 'active');
      if (!product) throw new RepoError('One or more products are no longer available.', 400);
      const variant = product.variants.find((v) => v.id === raw.variantId) ?? product.variants[0];
      const availableVariantStock = variant
        ? Math.max(0, variant.stockQuantity - (variant.reservedQuantity ?? 0))
        : product.stockQuantity;
      if (variant && availableVariantStock < raw.quantity) {
        throw new RepoError(
          `Insufficient available stock for ${product.name} (${variant.label}). Available: ${availableVariantStock}`,
          400
        );
      }
      if (product.stockQuantity < raw.quantity) {
        throw new RepoError(`Insufficient stock for ${product.name}. Available: ${product.stockQuantity}`, 400);
      }
    }

    const now = new Date().toISOString();
    const orderId = `ord-${crypto.randomUUID()}`;
    const orderNumber = `RZR-${new Date().getFullYear().toString().slice(-2)}${Math.floor(10000 + Math.random() * 90000)}`;

    // Apply pricing + either immediate COD deduction or GPay reservation
    for (const raw of input.items) {
      const product = this.products.find((p) => p.id === raw.productId)!;
      const variant = product.variants.find((v) => v.id === raw.variantId) ?? product.variants[0];
      const unitPrice = variant ? variant.priceInr : product.basePriceInr;
      const lineTotal = unitPrice * raw.quantity;
      subtotalInr += lineTotal;

      const resolved = resolveEffectiveDiscount(unitPrice, product, livePromos);
      if (resolved) {
        discountInr += (unitPrice - resolved.discountedPriceInr) * raw.quantity;
      }

      if (paymentMethod === 'gpay') {
        if (variant) {
          variant.reservedQuantity = (variant.reservedQuantity ?? 0) + raw.quantity;
          await logInventoryMovement({
            productId: product.id,
            variantId: variant.id,
            productName: product.name,
            variantLabel: variant.label,
            actorId: input.customerId,
            actorName: input.customerName,
            movementType: 'reserve_gpay',
            quantityDelta: 0,
            stockBefore: variant.stockQuantity,
            stockAfter: variant.stockQuantity,
            reservedAfter: variant.reservedQuantity,
            reason: `Reserved for Google Pay order ${orderNumber}`,
            orderId,
          });
        }
      } else {
        const before = variant ? variant.stockQuantity : product.stockQuantity;
        product.stockQuantity = Math.max(0, product.stockQuantity - raw.quantity);
        if (variant) {
          variant.stockQuantity = Math.max(0, variant.stockQuantity - raw.quantity);
        }
        await logInventoryMovement({
          productId: product.id,
          variantId: variant?.id ?? null,
          productName: product.name,
          variantLabel: variant ? variant.label : 'Standard',
          actorId: input.customerId,
          actorName: input.customerName,
          movementType: 'sale_cod',
          quantityDelta: -raw.quantity,
          stockBefore: before,
          stockAfter: variant ? variant.stockQuantity : product.stockQuantity,
          reservedAfter: variant?.reservedQuantity ?? 0,
          reason: `Cash on Delivery order ${orderNumber}`,
          orderId,
        });
      }
      product.updatedAt = now;

      verifiedItems.push({
        productId: product.id,
        variantId: variant?.id ?? null,
        productName: product.name,
        variantLabel: variant ? variant.label : 'Standard',
        unitPriceInr: unitPrice,
        quantity: raw.quantity,
        lineTotalInr: lineTotal,
      });
    }

    const afterProductDiscount = Math.max(0, subtotalInr - discountInr);
    const couponDiscountInr = Math.min(Math.max(0, Math.round(input.couponDiscountInr ?? 0)), afterProductDiscount);
    const afterAllDiscounts = Math.max(0, afterProductDiscount - couponDiscountInr);
    const shippingFeeInr = computeShippingFee(afterAllDiscounts, {
      shippingFeeInr: this.settings.shippingFeeInr ?? 99,
      freeShippingAboveInr: this.settings.freeShippingAboveInr ?? 1999,
      estimatedDeliveryNote: this.settings.estimatedDeliveryNote ?? '3–7 business days across India',
    });
    const totalInr = afterAllDiscounts + shippingFeeInr;
    const expiryMinutes = Math.max(10, this.settings.reservationExpiryMinutes ?? 30);
    const reservationExpiresAt =
      paymentMethod === 'gpay' ? new Date(Date.now() + expiryMinutes * 60 * 1000).toISOString() : null;

    const order: Order = {
      id: orderId,
      orderNumber,
      customerId: input.customerId,
      customerName: input.customerName,
      customerEmail: input.customerEmail.toLowerCase(),
      customerPhone: input.customerPhone,
      shippingAddress: input.shippingAddress,
      channel: 'online',
      status: 'order_placed',
      paymentMethod,
      paymentStatus: 'pending',
      items: verifiedItems,
      subtotalInr,
      discountInr,
      couponCode: input.couponCode ?? null,
      couponDiscountInr,
      shippingFeeInr,
      totalInr,
      notes: input.notes,
      fulfillmentNote: '',
      inventoryState: paymentMethod === 'gpay' ? 'reserved' : 'deducted',
      reservationExpiresAt,
      paymentReference: '',
      statusTimeline: [
        {
          status: 'order_placed',
          note:
            paymentMethod === 'gpay'
              ? `Order placed. Stock reserved awaiting Google Pay payment verification.`
              : `Order placed with Cash on Delivery. Stock deducted cleanly.`,
          actor: input.customerName,
          timestamp: now,
        },
      ],
      isPlaceholder: false,
      createdAt: now,
      updatedAt: now,
    };

    this.orders.unshift(order);
    if (cleanKey) this.idempotencyMap.set(cleanKey, order.id);
    if (input.customerId) this.carts.set(input.customerId, []);
    await recordPayment({
      orderId: order.id,
      orderNumber: order.orderNumber,
      method: paymentMethod,
      status: 'pending',
      amountInr: order.totalInr,
      merchantPhone: paymentMethod === 'gpay' ? this.settings.gpayMerchantPhone || '' : '',
    });
    return { order, duplicate: false };
  }

  async listCustomerOrders(userId: string, email: string): Promise<Order[]> {
    const lower = email.toLowerCase();
    return this.orders
      .filter((o) => o.customerId === userId || o.customerEmail === lower)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async listAllOrders(): Promise<Order[]> {
    return [...this.orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async updateOrder(id: string, input: UpdateOrderInput): Promise<Order> {
    const order = this.orders.find((o) => o.id === id);
    if (!order) throw new RepoError('Order not found.', 404);
    if (input.status !== undefined) order.status = input.status;
    if (input.paymentStatus !== undefined) order.paymentStatus = input.paymentStatus;
    if (input.fulfillmentNote !== undefined) order.fulfillmentNote = input.fulfillmentNote;
    if (input.trackingCarrier !== undefined) order.trackingCarrier = input.trackingCarrier;
    if (input.trackingNumber !== undefined) order.trackingNumber = input.trackingNumber;
    if (input.trackingUrl !== undefined) order.trackingUrl = input.trackingUrl;
    if (input.inventoryState !== undefined) order.inventoryState = input.inventoryState;
    if (input.reservationExpiresAt !== undefined) order.reservationExpiresAt = input.reservationExpiresAt;
    if (input.paymentReference !== undefined) order.paymentReference = input.paymentReference;
    if (input.paymentVerifiedBy !== undefined) order.paymentVerifiedBy = input.paymentVerifiedBy;
    if (input.paymentVerifiedAt !== undefined) order.paymentVerifiedAt = input.paymentVerifiedAt;
    if (input.cancelledReason !== undefined) order.cancelledReason = input.cancelledReason;
    if (input.cancelledAt !== undefined) order.cancelledAt = input.cancelledAt;
    if (input.timelineEntry) {
      order.statusTimeline = [...(order.statusTimeline ?? []), input.timelineEntry];
    }
    order.updatedAt = new Date().toISOString();
    return order;
  }

  async confirmOrderReservation(orderId: string, actorName: string, actorId?: string): Promise<Order> {
    const order = this.orders.find((o) => o.id === orderId);
    if (!order) throw new RepoError('Order not found.', 404);
    if (order.inventoryState === 'deducted') return order;
    for (const item of order.items) {
      const product = this.products.find((p) => p.id === item.productId);
      if (!product) continue;
      const variant = product.variants.find((v) => v.id === item.variantId) ?? product.variants[0];
      const before = variant ? variant.stockQuantity : product.stockQuantity;
      product.stockQuantity = Math.max(0, product.stockQuantity - item.quantity);
      if (variant) {
        variant.stockQuantity = Math.max(0, variant.stockQuantity - item.quantity);
        variant.reservedQuantity = Math.max(0, (variant.reservedQuantity ?? 0) - item.quantity);
      }
      product.updatedAt = new Date().toISOString();
      await logInventoryMovement({
        productId: product.id,
        variantId: variant?.id ?? null,
        productName: product.name,
        variantLabel: variant?.label ?? item.variantLabel,
        actorId,
        actorName,
        movementType: 'confirm_gpay',
        quantityDelta: -item.quantity,
        stockBefore: before,
        stockAfter: variant ? variant.stockQuantity : product.stockQuantity,
        reservedAfter: variant?.reservedQuantity ?? 0,
        reason: `Google Pay payment verified for ${order.orderNumber}`,
        orderId: order.id,
      });
    }
    return this.updateOrder(orderId, {
      inventoryState: 'deducted',
      reservationExpiresAt: null,
      paymentStatus: 'paid',
      paymentVerifiedBy: actorName,
      paymentVerifiedAt: new Date().toISOString(),
    });
  }

  async releaseOrderReservation(orderId: string, actorName: string, reason: string, actorId?: string): Promise<Order> {
    const order = this.orders.find((o) => o.id === orderId);
    if (!order) throw new RepoError('Order not found.', 404);
    if (order.inventoryState !== 'reserved') return order;
    for (const item of order.items) {
      const product = this.products.find((p) => p.id === item.productId);
      if (!product) continue;
      const variant = product.variants.find((v) => v.id === item.variantId) ?? product.variants[0];
      if (variant) {
        variant.reservedQuantity = Math.max(0, (variant.reservedQuantity ?? 0) - item.quantity);
        await logInventoryMovement({
          productId: product.id,
          variantId: variant.id,
          productName: product.name,
          variantLabel: variant.label,
          actorId,
          actorName,
          movementType: 'release_gpay',
          quantityDelta: 0,
          stockBefore: variant.stockQuantity,
          stockAfter: variant.stockQuantity,
          reservedAfter: variant.reservedQuantity,
          reason,
          orderId: order.id,
        });
      }
    }
    return this.updateOrder(orderId, {
      inventoryState: 'released',
      reservationExpiresAt: null,
    });
  }

  async restockOrderItems(
    orderId: string,
    actorName: string,
    reason: string,
    movementType: 'cancel_restock' | 'return_restock',
    actorId?: string
  ): Promise<Order> {
    const order = this.orders.find((o) => o.id === orderId);
    if (!order) throw new RepoError('Order not found.', 404);
    if (order.inventoryState === 'reserved') {
      return this.releaseOrderReservation(orderId, actorName, reason, actorId);
    }
    if (order.inventoryState === 'restocked' || order.inventoryState === 'released') return order;
    for (const item of order.items) {
      const product = this.products.find((p) => p.id === item.productId);
      if (!product) continue;
      const variant = product.variants.find((v) => v.id === item.variantId) ?? product.variants[0];
      const before = variant ? variant.stockQuantity : product.stockQuantity;
      product.stockQuantity += item.quantity;
      if (variant) {
        variant.stockQuantity += item.quantity;
      }
      product.updatedAt = new Date().toISOString();
      await logInventoryMovement({
        productId: product.id,
        variantId: variant?.id ?? null,
        productName: product.name,
        variantLabel: variant?.label ?? item.variantLabel,
        actorId,
        actorName,
        movementType,
        quantityDelta: item.quantity,
        stockBefore: before,
        stockAfter: variant ? variant.stockQuantity : product.stockQuantity,
        reservedAfter: variant?.reservedQuantity ?? 0,
        reason,
        orderId: order.id,
      });
    }
    return this.updateOrder(orderId, { inventoryState: 'restocked' });
  }

  async adjustVariantStock(input: {
    productId: string;
    variantId: string;
    delta: number;
    reason: string;
    actorName: string;
    actorId?: string;
  }): Promise<Product> {
    const product = this.products.find((p) => p.id === input.productId);
    if (!product) throw new RepoError('Product not found.', 404);
    const variant = product.variants.find((v) => v.id === input.variantId);
    if (!variant) throw new RepoError('Variant not found.', 404);
    const before = variant.stockQuantity;
    const reserved = variant.reservedQuantity ?? 0;
    const after = before + input.delta;
    if (after < reserved) {
      throw new RepoError(`Stock cannot drop below reserved quantity (${reserved}).`, 400);
    }
    variant.stockQuantity = after;
    product.stockQuantity = Math.max(0, product.stockQuantity + input.delta);
    product.updatedAt = new Date().toISOString();
    await logInventoryMovement({
      productId: product.id,
      variantId: variant.id,
      productName: product.name,
      variantLabel: variant.label,
      actorId: input.actorId,
      actorName: input.actorName,
      movementType: 'manual_adjust',
      quantityDelta: input.delta,
      stockBefore: before,
      stockAfter: after,
      reservedAfter: reserved,
      reason: input.reason,
    });
    return product;
  }

  async expireStaleReservations(): Promise<number> {
    const now = Date.now();
    let count = 0;
    for (const o of this.orders) {
      if (
        o.paymentMethod === 'gpay' &&
        o.inventoryState === 'reserved' &&
        o.paymentStatus === 'pending' &&
        o.reservationExpiresAt &&
        new Date(o.reservationExpiresAt).getTime() < now
      ) {
        await this.releaseOrderReservation(o.id, 'System', 'Google Pay reservation window expired.');
        await this.updateOrder(o.id, {
          status: 'cancelled',
          paymentStatus: 'cancelled',
          cancelledReason: 'Payment window expired automatically.',
          cancelledAt: new Date().toISOString(),
          timelineEntry: {
            status: 'cancelled',
            note: 'Payment reservation expired and stock was released.',
            actor: 'System',
            timestamp: new Date().toISOString(),
          },
        });
        count += 1;
      }
    }
    return count;
  }

  async listAllProducts(): Promise<Product[]> {
    return [...this.products];
  }

  async createProduct(
    input: Omit<
      Product,
      'id' | 'slug' | 'updatedAt' | 'isPlaceholder' | 'images' | 'specifications' | 'variants' | 'status' | 'lowStockThreshold'
    > & {
      imageUrl?: string;
      images?: string[];
      lowStockThreshold?: number;
      status?: ProductStatus;
      variants?: Product['variants'];
      specifications?: Product['specifications'];
    }
  ): Promise<Product> {
    const imageList =
      input.images && input.images.length > 0
        ? input.images
        : [input.imageUrl || CATEGORY_IMAGE_FALLBACK[input.categorySlug]];
    const product: Product = {
      id: `prod-${crypto.randomUUID()}`,
      slug: `${slugify(input.name)}-${Math.floor(100 + Math.random() * 900)}`,
      sku: input.sku,
      name: input.name,
      description: input.description,
      categorySlug: input.categorySlug,
      subcategory: input.subcategory,
      basePriceInr: input.basePriceInr,
      discountPriceInr: input.discountPriceInr ?? null,
      unitLabel: input.unitLabel,
      stockQuantity: input.stockQuantity,
      lowStockThreshold: input.lowStockThreshold ?? 10,
      status: input.status ?? 'active',
      isFeatured: input.isFeatured,
      isNewArrival: input.isNewArrival,
      isPopular: input.isPopular,
      images: imageList,
      specifications:
        input.specifications && input.specifications.length > 0
          ? input.specifications
          : [{ label: 'Category', value: input.subcategory }],
      variants:
        input.variants && input.variants.length > 0
          ? input.variants.map((v) => ({
              ...v,
              id: v.id || `var-${crypto.randomUUID()}`,
            }))
          : [
              {
                id: `var-${crypto.randomUUID()}`,
                label: 'Standard Option',
                size: 'Standard',
                colorName: 'Jet Black',
                colorHex: '#111111',
                fabricDetail: input.subcategory,
                priceInr: input.basePriceInr,
                stockQuantity: input.stockQuantity,
                skuSuffix: 'STD',
              },
            ],
      isPlaceholder: false,
      updatedAt: new Date().toISOString(),
    };
    this.products.unshift(product);
    return product;
  }

  async updateProduct(
    id: string,
    input: Partial<
      Pick<
        Product,
        | 'name'
        | 'sku'
        | 'categorySlug'
        | 'subcategory'
        | 'description'
        | 'unitLabel'
        | 'basePriceInr'
        | 'discountPriceInr'
        | 'stockQuantity'
        | 'lowStockThreshold'
        | 'isFeatured'
        | 'isNewArrival'
        | 'isPopular'
        | 'status'
        | 'images'
        | 'variants'
        | 'specifications'
      >
    >
  ): Promise<Product> {
    const product = this.products.find((p) => p.id === id);
    if (!product) throw new RepoError('Product not found.', 404);
    Object.assign(product, input, { updatedAt: new Date().toISOString() });
    if (input.variants !== undefined) {
      product.variants = input.variants.map((v) => ({
        ...v,
        id: v.id || `var-${crypto.randomUUID()}`,
      }));
    } else if (input.basePriceInr !== undefined && product.variants[0]) {
      product.variants[0].priceInr = input.basePriceInr;
    }
    return product;
  }

  async deleteProduct(id: string): Promise<void> {
    const idx = this.products.findIndex((p) => p.id === id);
    if (idx === -1) throw new RepoError('Product not found.', 404);
    this.products.splice(idx, 1);
    // Clean orphaned wishlist entries
    for (const [uid, items] of this.wishlists.entries()) {
      const next = items.filter((pid) => pid !== id);
      if (next.length !== items.length) this.wishlists.set(uid, next);
    }
  }

  async listAllBanners(): Promise<HeroBanner[]> {
    return [...this.banners].sort((a, b) => a.sortOrder - b.sortOrder);
  }

  async createBanner(input: Omit<HeroBanner, 'id' | 'sortOrder' | 'isActive' | 'isPlaceholder'>): Promise<HeroBanner> {
    const banner: HeroBanner = {
      ...input,
      id: `banner-${crypto.randomUUID()}`,
      sortOrder: this.banners.length + 1,
      isActive: true,
      isPlaceholder: true,
    };
    this.banners.push(banner);
    return banner;
  }

  async updateBanner(id: string, input: Partial<Pick<HeroBanner, 'title' | 'subtitle' | 'ctaLabel' | 'isActive' | 'sortOrder' | 'promotionId'>>): Promise<HeroBanner> {
    const banner = this.banners.find((b) => b.id === id);
    if (!banner) throw new RepoError('Banner not found.', 404);
    Object.assign(banner, input);
    return banner;
  }

  async listAllCollections(): Promise<HomeCollection[]> {
    return [...this.collections].sort((a, b) => a.sortOrder - b.sortOrder);
  }

  async updateCollection(id: string, input: Partial<Pick<HomeCollection, 'title' | 'subtitle' | 'isActive'>>): Promise<HomeCollection> {
    const col = this.collections.find((c) => c.id === id);
    if (!col) throw new RepoError('Collection not found.', 404);
    Object.assign(col, input);
    return col;
  }

  async listAllTickerMessages(): Promise<TickerMessage[]> {
    return [...this.tickerMessages].sort((a, b) => a.sortOrder - b.sortOrder);
  }

  async createTickerMessage(input: Omit<TickerMessage, 'id' | 'sortOrder'>): Promise<TickerMessage> {
    const msg: TickerMessage = {
      ...input,
      id: `tick-${crypto.randomUUID()}`,
      sortOrder: this.tickerMessages.length + 1,
    };
    this.tickerMessages.push(msg);
    return msg;
  }

  async updateTickerMessage(id: string, input: Partial<Omit<TickerMessage, 'id'>>): Promise<TickerMessage> {
    const msg = this.tickerMessages.find((t) => t.id === id);
    if (!msg) throw new RepoError('Ticker message not found.', 404);
    Object.assign(msg, input);
    return msg;
  }

  async deleteTickerMessage(id: string): Promise<void> {
    this.tickerMessages = this.tickerMessages.filter((t) => t.id !== id);
  }

  async listAllPromotions(): Promise<Promotion[]> {
    return [...this.promotions].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async createPromotion(input: Omit<Promotion, 'id' | 'updatedAt' | 'isApproved' | 'isActive'> & { isApproved?: boolean; isActive?: boolean }): Promise<Promotion> {
    const promo: Promotion = {
      id: `promo-${crypto.randomUUID()}`,
      code: input.code.toUpperCase(),
      title: input.title,
      badgeText: input.badgeText,
      description: input.description,
      discountPercent: input.discountPercent,
      categorySlug: input.categorySlug,
      isApproved: Boolean(input.isApproved),
      isActive: Boolean(input.isActive),
      startsAt: input.startsAt,
      endsAt: input.endsAt,
      updatedAt: new Date().toISOString(),
    };
    this.promotions.unshift(promo);
    return promo;
  }

  async updatePromotion(id: string, input: Partial<Omit<Promotion, 'id' | 'updatedAt'>>): Promise<Promotion> {
    const promo = this.promotions.find((p) => p.id === id);
    if (!promo) throw new RepoError('Promotion not found.', 404);
    Object.assign(promo, input, { updatedAt: new Date().toISOString() });
    return promo;
  }

  async listShops(): Promise<Shop[]> {
    return [...this.shops];
  }

  async createShop(input: Omit<Shop, 'id' | 'currentStockUnits' | 'isPlaceholder' | 'status'>): Promise<Shop> {
    const shop: Shop = {
      ...input,
      id: `shop-${crypto.randomUUID()}`,
      currentStockUnits: 0,
      status: 'planned',
      isPlaceholder: true,
    };
    this.shops.push(shop);
    return shop;
  }

  async updateShop(id: string, input: Partial<Pick<Shop, 'managerName' | 'operationalNotes' | 'stockUnitsTarget' | 'currentStockUnits'>>): Promise<Shop> {
    const shop = this.shops.find((s) => s.id === id);
    if (!shop) throw new RepoError('Shop not found.', 404);
    Object.assign(shop, input);
    return shop;
  }

  async listInvoices(): Promise<BillingInvoice[]> {
    return [...this.invoices].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async createInvoice(input: { customerName: string; shopName: string; notes: string; createdById: string; createdByName: string; items: BillingInvoice['items'] }): Promise<BillingInvoice> {
    const subtotalInr = input.items.reduce((s, i) => s + i.lineTotalInr, 0);
    const inv: BillingInvoice = {
      id: `inv-${crypto.randomUUID()}`,
      invoiceNumber: `DRAFT-INV-${String(this.invoices.length + 1).padStart(3, '0')}`,
      customerName: input.customerName,
      shopName: input.shopName,
      items: input.items,
      subtotalInr,
      status: 'draft_placeholder',
      createdByName: input.createdByName,
      notes: input.notes,
      createdAt: new Date().toISOString(),
    };
    this.invoices.unshift(inv);
    return inv;
  }

  async listRestockRequests(): Promise<RestockRequest[]> {
    return [...this.restockRequests].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async createRestockRequest(input: { productId: string; shopName: string; requestedQuantity: number; reason: string; requestedById: string; requestedByName: string }): Promise<RestockRequest> {
    const product = this.products.find((p) => p.id === input.productId);
    if (!product) throw new RepoError('Product not found.', 404);
    const now = new Date().toISOString();
    const req: RestockRequest = {
      id: `rst-${crypto.randomUUID()}`,
      productId: product.id,
      productName: product.name,
      shopName: input.shopName,
      requestedQuantity: input.requestedQuantity,
      reason: input.reason,
      status: 'requested',
      requestedByName: input.requestedByName,
      reviewedByName: '',
      createdAt: now,
      updatedAt: now,
    };
    this.restockRequests.unshift(req);
    return req;
  }

  async updateRestockRequest(id: string, status: RestockStatus, reviewerName: string, reviewerRole: PortalRole): Promise<RestockRequest> {
    if ((status === 'approved' || status === 'declined') && reviewerRole === 'staff') {
      throw new RepoError('Only managers or CEO can approve or decline requests.', 403);
    }
    const req = this.restockRequests.find((r) => r.id === id);
    if (!req) throw new RepoError('Restock request not found.', 404);
    if (status === 'received' && req.status !== 'received') {
      const product = this.products.find((p) => p.id === req.productId);
      if (product) {
        product.stockQuantity += req.requestedQuantity;
        product.updatedAt = new Date().toISOString();
      }
    }
    req.status = status;
    req.reviewedByName = reviewerName;
    req.updatedAt = new Date().toISOString();
    return req;
  }

  async getSettings(): Promise<SiteSettings> {
    return { ...this.settings };
  }

  async updateSettings(input: Partial<SiteSettings>): Promise<SiteSettings> {
    this.settings = { ...this.settings, ...input, updatedAt: new Date().toISOString() };
    return { ...this.settings };
  }

  async listAuditLogs(): Promise<AuditLogEntry[]> {
    return [...this.auditLogs].slice(0, 50);
  }

  async addAuditLog(actorName: string, action: string, entityType: string, summary: string): Promise<void> {
    this.auditLogs.unshift({
      id: `aud-${crypto.randomUUID()}`,
      actorName,
      action,
      entityType,
      summary,
      createdAt: new Date().toISOString(),
    });
  }
}

let activeRepo: RozzorRepository | null = null;

/**
 * Resolves the active ROZZOR repository.
 * - Uses Supabase whenever ROZZOR_SUPABASE_URL + ROZZOR_SUPABASE_SERVICE_ROLE_KEY exist.
 * - In production (NODE_ENV=production) NEVER falls back to in-memory storage.
 */
export function getRepository(): RozzorRepository {
  const readiness = getSupabaseReadiness();

  if (readiness.mode === 'supabase') {
    if (!activeRepo || activeRepo.mode !== 'supabase') {
      const admin = getSupabaseAdmin();
      if (!admin) {
        throw new RepoError(
          'ROZZOR Supabase credentials are invalid or incomplete.',
          503
        );
      }
      activeRepo = new SupabaseRepository(admin);
    }
    return activeRepo;
  }

  if (readiness.mode === 'unconfigured') {
    if (!activeRepo || activeRepo.mode !== 'dev_preview_memory') {
      activeRepo = new DevPreviewRepository();
    }
    return activeRepo;
  }

  // Explicit dev-only preview fallback (never active in production)
  if (!activeRepo || activeRepo.mode !== 'dev_preview_memory') {
    activeRepo = new DevPreviewRepository();
  }
  return activeRepo;
}
