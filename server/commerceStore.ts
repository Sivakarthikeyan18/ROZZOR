import crypto from 'node:crypto';
import type {
  AppNotification,
  BusinessReport,
  Coupon,
  CouponDiscountType,
  CustomerAddress,
  InventoryMovement,
  InventoryMovementType,
  NotificationPreferences,
  Order,
  PaymentMethod,
  PaymentRecord,
  PortalRole,
  Product,
  ProductReview,
  ReportPeriod,
  ReturnRequest,
  ReturnRequestStatus,
  ReviewStatus,
  StoreAnnouncement,
  SupportTicket,
  SupportTicketCategory,
  SupportTicketStatus,
  UserProfile,
} from '../src/shared/types.ts';
import { getSupabaseAdmin } from './supabaseAdmin.ts';

// -----------------------------------------------------------------------------
// In-memory dev preview store (mirrors Supabase schema 0005_rozzor_master_ecommerce)
// Active whenever Supabase admin client is unavailable (dev_preview_memory mode).
// -----------------------------------------------------------------------------
const paymentsMem: PaymentRecord[] = [];
const movementsMem: InventoryMovement[] = [];
const addressesMem: CustomerAddress[] = [];
const couponsMem: Coupon[] = [
  {
    id: 'cpn-rozzor10',
    code: 'ROZZOR10',
    description: '10% off on orders above ₹1,500 (max discount ₹500).',
    discountType: 'percentage',
    discountValue: 10,
    minOrderInr: 1500,
    maxDiscountInr: 500,
    usageLimit: 200,
    usedCount: 0,
    perCustomerLimit: 2,
    startsAt: null,
    endsAt: null,
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'cpn-welcome200',
    code: 'WELCOME200',
    description: 'Flat ₹200 off on your order above ₹1,200.',
    discountType: 'fixed',
    discountValue: 200,
    minOrderInr: 1200,
    maxDiscountInr: 200,
    usageLimit: 100,
    usedCount: 0,
    perCustomerLimit: 1,
    startsAt: null,
    endsAt: null,
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];
const couponRedemptionsMem: Array<{
  couponCode: string;
  orderId: string;
  customerId: string | null;
  customerEmail: string;
  discountInr: number;
  createdAt: string;
}> = [];
const reviewsMem: ProductReview[] = [];
const ticketsMem: SupportTicket[] = [];
const returnsMem: ReturnRequest[] = [];
const notificationsMem: AppNotification[] = [];
const notifPrefsMem = new Map<string, NotificationPreferences>();
const announcementsMem: StoreAnnouncement[] = [
  {
    id: 'ann-shipping',
    message: 'Free shipping on orders above ₹1,999 across India · Google Pay & Cash on Delivery available',
    linkLabel: 'Shop Collection',
    linkTarget: '/catalog',
    isActive: true,
    startsAt: null,
    endsAt: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];
const recentlyViewedMem = new Map<string, Array<{ productId: string; viewedAt: string }>>();

function useSupabase() {
  return getSupabaseAdmin();
}

// -----------------------------------------------------------------------------
// Payments
// -----------------------------------------------------------------------------
export async function recordPayment(input: {
  orderId: string;
  orderNumber: string;
  method: PaymentMethod;
  status: PaymentRecord['status'];
  amountInr: number;
  merchantPhone: string;
  customerReference?: string;
}): Promise<PaymentRecord> {
  const client = useSupabase();
  if (client) {
    const { data, error } = await client
      .from('payments')
      .insert({
        order_id: input.orderId,
        order_number: input.orderNumber,
        method: input.method,
        status: input.status,
        amount_inr: input.amountInr,
        merchant_phone: input.merchantPhone,
        customer_reference: input.customerReference ?? null,
      })
      .select('*')
      .single();
    if (!error && data) {
      return {
        id: String(data.id),
        orderId: String(data.order_id),
        orderNumber: String(data.order_number),
        method: data.method as PaymentMethod,
        status: data.status as PaymentRecord['status'],
        amountInr: Number(data.amount_inr),
        merchantPhone: String(data.merchant_phone ?? ''),
        customerReference: data.customer_reference ? String(data.customer_reference) : undefined,
        verificationNote: data.verification_note ? String(data.verification_note) : undefined,
        verifiedByName: data.verified_by_name ? String(data.verified_by_name) : undefined,
        verifiedAt: data.verified_at ? String(data.verified_at) : null,
        createdAt: String(data.created_at),
        updatedAt: String(data.updated_at),
      };
    }
  }
  const now = new Date().toISOString();
  const rec: PaymentRecord = {
    id: `pay-${crypto.randomUUID()}`,
    orderId: input.orderId,
    orderNumber: input.orderNumber,
    method: input.method,
    status: input.status,
    amountInr: input.amountInr,
    merchantPhone: input.merchantPhone,
    customerReference: input.customerReference,
    createdAt: now,
    updatedAt: now,
  };
  paymentsMem.unshift(rec);
  return rec;
}

export async function updatePaymentByOrderId(
  orderId: string,
  patch: Partial<Pick<PaymentRecord, 'status' | 'customerReference' | 'verificationNote' | 'verifiedByName' | 'verifiedAt'>>
): Promise<PaymentRecord | null> {
  const client = useSupabase();
  if (client) {
    const dbPatch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (patch.status !== undefined) dbPatch.status = patch.status;
    if (patch.customerReference !== undefined) dbPatch.customer_reference = patch.customerReference;
    if (patch.verificationNote !== undefined) dbPatch.verification_note = patch.verificationNote;
    if (patch.verifiedByName !== undefined) dbPatch.verified_by_name = patch.verifiedByName;
    if (patch.verifiedAt !== undefined) dbPatch.verified_at = patch.verifiedAt;
    const { data } = await client.from('payments').update(dbPatch).eq('order_id', orderId).select('*').maybeSingle();
    if (data) {
      return {
        id: String(data.id),
        orderId: String(data.order_id),
        orderNumber: String(data.order_number),
        method: data.method as PaymentMethod,
        status: data.status as PaymentRecord['status'],
        amountInr: Number(data.amount_inr),
        merchantPhone: String(data.merchant_phone ?? ''),
        customerReference: data.customer_reference ? String(data.customer_reference) : undefined,
        verificationNote: data.verification_note ? String(data.verification_note) : undefined,
        verifiedByName: data.verified_by_name ? String(data.verified_by_name) : undefined,
        verifiedAt: data.verified_at ? String(data.verified_at) : null,
        createdAt: String(data.created_at),
        updatedAt: String(data.updated_at),
      };
    }
  }
  const existing = paymentsMem.find((p) => p.orderId === orderId);
  if (!existing) return null;
  Object.assign(existing, patch, { updatedAt: new Date().toISOString() });
  return existing;
}

export async function listPayments(): Promise<PaymentRecord[]> {
  const client = useSupabase();
  if (client) {
    const { data } = await client.from('payments').select('*').order('created_at', { ascending: false }).limit(200);
    if (data) {
      return (data as Record<string, unknown>[]).map((d) => ({
        id: String(d.id),
        orderId: String(d.order_id),
        orderNumber: String(d.order_number),
        method: d.method as PaymentMethod,
        status: d.status as PaymentRecord['status'],
        amountInr: Number(d.amount_inr),
        merchantPhone: String(d.merchant_phone ?? ''),
        customerReference: d.customer_reference ? String(d.customer_reference) : undefined,
        verificationNote: d.verification_note ? String(d.verification_note) : undefined,
        verifiedByName: d.verified_by_name ? String(d.verified_by_name) : undefined,
        verifiedAt: d.verified_at ? String(d.verified_at) : null,
        createdAt: String(d.created_at),
        updatedAt: String(d.updated_at),
      }));
    }
  }
  return [...paymentsMem];
}

// -----------------------------------------------------------------------------
// Inventory Movements
// -----------------------------------------------------------------------------
export async function logInventoryMovement(input: {
  productId: string;
  variantId?: string | null;
  productName: string;
  variantLabel: string;
  actorId?: string | null;
  actorName: string;
  movementType: InventoryMovementType;
  quantityDelta: number;
  stockBefore: number;
  stockAfter: number;
  reservedAfter: number;
  reason: string;
  orderId?: string | null;
}): Promise<InventoryMovement> {
  const client = useSupabase();
  if (client) {
    const { data } = await client
      .from('inventory_movements')
      .insert({
        product_id: input.productId,
        variant_id: input.variantId ?? null,
        product_name: input.productName,
        variant_label: input.variantLabel,
        actor_id: input.actorId ?? null,
        actor_name: input.actorName,
        movement_type: input.movementType,
        quantity_delta: input.quantityDelta,
        stock_before: input.stockBefore,
        stock_after: input.stockAfter,
        reserved_after: input.reservedAfter,
        reason: input.reason,
        order_id: input.orderId ?? null,
      })
      .select('*')
      .maybeSingle();
    if (data) {
      return {
        id: String(data.id),
        productId: String(data.product_id),
        variantId: data.variant_id ? String(data.variant_id) : null,
        productName: String(data.product_name),
        variantLabel: String(data.variant_label),
        actorName: String(data.actor_name),
        movementType: data.movement_type as InventoryMovementType,
        quantityDelta: Number(data.quantity_delta),
        stockBefore: Number(data.stock_before),
        stockAfter: Number(data.stock_after),
        reservedAfter: Number(data.reserved_after),
        reason: String(data.reason),
        orderId: data.order_id ? String(data.order_id) : null,
        createdAt: String(data.created_at),
      };
    }
  }
  const entry: InventoryMovement = {
    id: `mov-${crypto.randomUUID()}`,
    productId: input.productId,
    variantId: input.variantId ?? null,
    productName: input.productName,
    variantLabel: input.variantLabel,
    actorName: input.actorName,
    movementType: input.movementType,
    quantityDelta: input.quantityDelta,
    stockBefore: input.stockBefore,
    stockAfter: input.stockAfter,
    reservedAfter: input.reservedAfter,
    reason: input.reason,
    orderId: input.orderId ?? null,
    createdAt: new Date().toISOString(),
  };
  movementsMem.unshift(entry);
  if (movementsMem.length > 500) movementsMem.length = 500;
  return entry;
}

export async function listInventoryMovements(limit = 120): Promise<InventoryMovement[]> {
  const client = useSupabase();
  if (client) {
    const { data } = await client
      .from('inventory_movements')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);
    if (data) {
      return (data as Record<string, unknown>[]).map((d) => ({
        id: String(d.id),
        productId: String(d.product_id),
        variantId: d.variant_id ? String(d.variant_id) : null,
        productName: String(d.product_name),
        variantLabel: String(d.variant_label),
        actorName: String(d.actor_name),
        movementType: d.movement_type as InventoryMovementType,
        quantityDelta: Number(d.quantity_delta),
        stockBefore: Number(d.stock_before),
        stockAfter: Number(d.stock_after),
        reservedAfter: Number(d.reserved_after),
        reason: String(d.reason),
        orderId: d.order_id ? String(d.order_id) : null,
        createdAt: String(d.created_at),
      }));
    }
  }
  return movementsMem.slice(0, limit);
}

// -----------------------------------------------------------------------------
// Customer Addresses
// -----------------------------------------------------------------------------
export async function listAddresses(userId: string): Promise<CustomerAddress[]> {
  const client = useSupabase();
  if (client) {
    const { data } = await client
      .from('customer_addresses')
      .select('*')
      .eq('user_id', userId)
      .order('is_default', { ascending: false })
      .order('created_at', { ascending: false });
    if (data) {
      return (data as Record<string, unknown>[]).map((d) => ({
        id: String(d.id),
        userId: String(d.user_id),
        label: String(d.label),
        recipientName: String(d.recipient_name),
        phone: String(d.phone),
        addressLine: String(d.address_line),
        city: String(d.city),
        state: String(d.state),
        pincode: String(d.pincode),
        isDefault: Boolean(d.is_default),
        createdAt: String(d.created_at),
        updatedAt: String(d.updated_at),
      }));
    }
  }
  return addressesMem
    .filter((a) => a.userId === userId)
    .sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || b.createdAt.localeCompare(a.createdAt));
}

export async function createAddress(
  userId: string,
  input: Omit<CustomerAddress, 'id' | 'userId' | 'createdAt' | 'updatedAt'>
): Promise<CustomerAddress> {
  const client = useSupabase();
  if (client) {
    if (input.isDefault) {
      await client.from('customer_addresses').update({ is_default: false }).eq('user_id', userId);
    }
    const { data, error } = await client
      .from('customer_addresses')
      .insert({
        user_id: userId,
        label: input.label,
        recipient_name: input.recipientName,
        phone: input.phone,
        address_line: input.addressLine,
        city: input.city,
        state: input.state,
        pincode: input.pincode,
        is_default: input.isDefault,
      })
      .select('*')
      .single();
    if (!error && data) {
      return {
        id: String(data.id),
        userId: String(data.user_id),
        label: String(data.label),
        recipientName: String(data.recipient_name),
        phone: String(data.phone),
        addressLine: String(data.address_line),
        city: String(data.city),
        state: String(data.state),
        pincode: String(data.pincode),
        isDefault: Boolean(data.is_default),
        createdAt: String(data.created_at),
        updatedAt: String(data.updated_at),
      };
    }
  }
  const existingUserAddrs = addressesMem.filter((a) => a.userId === userId);
  const makeDefault = input.isDefault || existingUserAddrs.length === 0;
  if (makeDefault) {
    for (const a of existingUserAddrs) a.isDefault = false;
  }
  const now = new Date().toISOString();
  const rec: CustomerAddress = {
    id: `addr-${crypto.randomUUID()}`,
    userId,
    ...input,
    isDefault: makeDefault,
    createdAt: now,
    updatedAt: now,
  };
  addressesMem.unshift(rec);
  return rec;
}

export async function updateAddress(
  userId: string,
  id: string,
  input: Partial<Omit<CustomerAddress, 'id' | 'userId' | 'createdAt' | 'updatedAt'>>
): Promise<CustomerAddress | null> {
  const client = useSupabase();
  if (client) {
    if (input.isDefault) {
      await client.from('customer_addresses').update({ is_default: false }).eq('user_id', userId);
    }
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (input.label !== undefined) patch.label = input.label;
    if (input.recipientName !== undefined) patch.recipient_name = input.recipientName;
    if (input.phone !== undefined) patch.phone = input.phone;
    if (input.addressLine !== undefined) patch.address_line = input.addressLine;
    if (input.city !== undefined) patch.city = input.city;
    if (input.state !== undefined) patch.state = input.state;
    if (input.pincode !== undefined) patch.pincode = input.pincode;
    if (input.isDefault !== undefined) patch.is_default = input.isDefault;
    const { data } = await client
      .from('customer_addresses')
      .update(patch)
      .eq('id', id)
      .eq('user_id', userId)
      .select('*')
      .maybeSingle();
    if (data) {
      return {
        id: String(data.id),
        userId: String(data.user_id),
        label: String(data.label),
        recipientName: String(data.recipient_name),
        phone: String(data.phone),
        addressLine: String(data.address_line),
        city: String(data.city),
        state: String(data.state),
        pincode: String(data.pincode),
        isDefault: Boolean(data.is_default),
        createdAt: String(data.created_at),
        updatedAt: String(data.updated_at),
      };
    }
  }
  const existing = addressesMem.find((a) => a.id === id && a.userId === userId);
  if (!existing) return null;
  if (input.isDefault) {
    for (const a of addressesMem) {
      if (a.userId === userId) a.isDefault = false;
    }
  }
  Object.assign(existing, input, { updatedAt: new Date().toISOString() });
  return existing;
}

export async function deleteAddress(userId: string, id: string): Promise<boolean> {
  const client = useSupabase();
  if (client) {
    const { error } = await client.from('customer_addresses').delete().eq('id', id).eq('user_id', userId);
    if (!error) return true;
  }
  const idx = addressesMem.findIndex((a) => a.id === id && a.userId === userId);
  if (idx === -1) return false;
  addressesMem.splice(idx, 1);
  return true;
}

// -----------------------------------------------------------------------------
// Coupons & Validation
// -----------------------------------------------------------------------------
export async function listCoupons(): Promise<Coupon[]> {
  const client = useSupabase();
  if (client) {
    const { data } = await client.from('coupons').select('*').order('created_at', { ascending: false });
    if (data) {
      return (data as Record<string, unknown>[]).map((d) => ({
        id: String(d.id),
        code: String(d.code),
        description: String(d.description ?? ''),
        discountType: d.discount_type as CouponDiscountType,
        discountValue: Number(d.discount_value),
        minOrderInr: Number(d.min_order_inr ?? 0),
        maxDiscountInr: d.max_discount_inr !== null && d.max_discount_inr !== undefined ? Number(d.max_discount_inr) : null,
        usageLimit: d.usage_limit !== null && d.usage_limit !== undefined ? Number(d.usage_limit) : null,
        usedCount: Number(d.used_count ?? 0),
        perCustomerLimit: Number(d.per_customer_limit ?? 1),
        startsAt: d.starts_at ? String(d.starts_at) : null,
        endsAt: d.ends_at ? String(d.ends_at) : null,
        isActive: Boolean(d.is_active),
        createdAt: String(d.created_at),
        updatedAt: String(d.updated_at),
      }));
    }
  }
  return [...couponsMem];
}

export async function createCoupon(
  input: Omit<Coupon, 'id' | 'usedCount' | 'createdAt' | 'updatedAt'>
): Promise<Coupon> {
  const code = input.code.trim().toUpperCase();
  const client = useSupabase();
  if (client) {
    const { data, error } = await client
      .from('coupons')
      .insert({
        code,
        description: input.description,
        discount_type: input.discountType,
        discount_value: input.discountValue,
        min_order_inr: input.minOrderInr,
        max_discount_inr: input.maxDiscountInr,
        usage_limit: input.usageLimit,
        per_customer_limit: input.perCustomerLimit,
        starts_at: input.startsAt,
        ends_at: input.endsAt,
        is_active: input.isActive,
      })
      .select('*')
      .single();
    if (!error && data) {
      return {
        id: String(data.id),
        code: String(data.code),
        description: String(data.description ?? ''),
        discountType: data.discount_type as CouponDiscountType,
        discountValue: Number(data.discount_value),
        minOrderInr: Number(data.min_order_inr ?? 0),
        maxDiscountInr: data.max_discount_inr !== null ? Number(data.max_discount_inr) : null,
        usageLimit: data.usage_limit !== null ? Number(data.usage_limit) : null,
        usedCount: Number(data.used_count ?? 0),
        perCustomerLimit: Number(data.per_customer_limit ?? 1),
        startsAt: data.starts_at ? String(data.starts_at) : null,
        endsAt: data.ends_at ? String(data.ends_at) : null,
        isActive: Boolean(data.is_active),
        createdAt: String(data.created_at),
        updatedAt: String(data.updated_at),
      };
    }
    if (error?.code === '23505') throw new Error('Coupon code already exists.');
  }
  if (couponsMem.some((c) => c.code === code)) throw new Error('Coupon code already exists.');
  const now = new Date().toISOString();
  const rec: Coupon = {
    id: `cpn-${crypto.randomUUID()}`,
    ...input,
    code,
    usedCount: 0,
    createdAt: now,
    updatedAt: now,
  };
  couponsMem.unshift(rec);
  return rec;
}

export async function updateCoupon(
  id: string,
  input: Partial<Omit<Coupon, 'id' | 'createdAt' | 'updatedAt' | 'usedCount'>>
): Promise<Coupon | null> {
  const client = useSupabase();
  if (client) {
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (input.code !== undefined) patch.code = input.code.trim().toUpperCase();
    if (input.description !== undefined) patch.description = input.description;
    if (input.discountType !== undefined) patch.discount_type = input.discountType;
    if (input.discountValue !== undefined) patch.discount_value = input.discountValue;
    if (input.minOrderInr !== undefined) patch.min_order_inr = input.minOrderInr;
    if (input.maxDiscountInr !== undefined) patch.max_discount_inr = input.maxDiscountInr;
    if (input.usageLimit !== undefined) patch.usage_limit = input.usageLimit;
    if (input.perCustomerLimit !== undefined) patch.per_customer_limit = input.perCustomerLimit;
    if (input.startsAt !== undefined) patch.starts_at = input.startsAt;
    if (input.endsAt !== undefined) patch.ends_at = input.endsAt;
    if (input.isActive !== undefined) patch.is_active = input.isActive;
    const { data } = await client.from('coupons').update(patch).eq('id', id).select('*').maybeSingle();
    if (data) {
      return {
        id: String(data.id),
        code: String(data.code),
        description: String(data.description ?? ''),
        discountType: data.discount_type as CouponDiscountType,
        discountValue: Number(data.discount_value),
        minOrderInr: Number(data.min_order_inr ?? 0),
        maxDiscountInr: data.max_discount_inr !== null ? Number(data.max_discount_inr) : null,
        usageLimit: data.usage_limit !== null ? Number(data.usage_limit) : null,
        usedCount: Number(data.used_count ?? 0),
        perCustomerLimit: Number(data.per_customer_limit ?? 1),
        startsAt: data.starts_at ? String(data.starts_at) : null,
        endsAt: data.ends_at ? String(data.ends_at) : null,
        isActive: Boolean(data.is_active),
        createdAt: String(data.created_at),
        updatedAt: String(data.updated_at),
      };
    }
  }
  const existing = couponsMem.find((c) => c.id === id);
  if (!existing) return null;
  Object.assign(existing, {
    ...input,
    code: input.code ? input.code.trim().toUpperCase() : existing.code,
    updatedAt: new Date().toISOString(),
  });
  return existing;
}

export async function deleteCoupon(id: string): Promise<boolean> {
  const client = useSupabase();
  if (client) {
    const { error } = await client.from('coupons').delete().eq('id', id);
    if (!error) return true;
  }
  const idx = couponsMem.findIndex((c) => c.id === id);
  if (idx === -1) return false;
  couponsMem.splice(idx, 1);
  return true;
}

export async function validateCouponForOrder(params: {
  code: string;
  subtotalAfterProductDiscount: number;
  customerEmail?: string;
}): Promise<{ valid: boolean; coupon?: Coupon; discountInr: number; reason?: string }> {
  const normalized = params.code.trim().toUpperCase();
  if (!normalized) return { valid: false, discountInr: 0, reason: 'Enter a coupon code.' };
  const all = await listCoupons();
  const coupon = all.find((c) => c.code === normalized);
  if (!coupon) return { valid: false, discountInr: 0, reason: `Coupon "${normalized}" was not found.` };
  if (!coupon.isActive) return { valid: false, discountInr: 0, reason: `Coupon "${normalized}" is currently inactive.` };
  const now = Date.now();
  if (coupon.startsAt && new Date(coupon.startsAt).getTime() > now) {
    return { valid: false, discountInr: 0, reason: `Coupon "${normalized}" is not active yet.` };
  }
  if (coupon.endsAt && new Date(coupon.endsAt).getTime() < now) {
    return { valid: false, discountInr: 0, reason: `Coupon "${normalized}" has expired.` };
  }
  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) {
    return { valid: false, discountInr: 0, reason: `Coupon "${normalized}" usage limit has been reached.` };
  }
  if (params.subtotalAfterProductDiscount < coupon.minOrderInr) {
    return {
      valid: false,
      discountInr: 0,
      reason: `Minimum order value of ₹${coupon.minOrderInr.toLocaleString('en-IN')} is required for ${normalized}.`,
    };
  }
  if (params.customerEmail && coupon.perCustomerLimit > 0) {
    const lowerEmail = params.customerEmail.toLowerCase();
    let usedByCustomer = 0;
    const client = useSupabase();
    if (client) {
      const { count } = await client
        .from('coupon_redemptions')
        .select('id', { count: 'exact', head: true })
        .eq('coupon_code', normalized)
        .eq('customer_email', lowerEmail);
      usedByCustomer = count ?? 0;
    } else {
      usedByCustomer = couponRedemptionsMem.filter(
        (r) => r.couponCode === normalized && r.customerEmail === lowerEmail
      ).length;
    }
    if (usedByCustomer >= coupon.perCustomerLimit) {
      return {
        valid: false,
        discountInr: 0,
        reason: `You have already reached the usage limit for ${normalized}.`,
      };
    }
  }
  let rawDiscount =
    coupon.discountType === 'percentage'
      ? (params.subtotalAfterProductDiscount * coupon.discountValue) / 100
      : coupon.discountValue;
  if (coupon.maxDiscountInr !== null && coupon.maxDiscountInr > 0) {
    rawDiscount = Math.min(rawDiscount, coupon.maxDiscountInr);
  }
  const discountInr = Math.min(
    Math.max(0, Math.round(rawDiscount)),
    Math.max(0, Math.round(params.subtotalAfterProductDiscount))
  );
  return { valid: true, coupon, discountInr };
}

export async function recordCouponRedemption(input: {
  couponId: string;
  couponCode: string;
  orderId: string;
  customerId: string | null;
  customerEmail: string;
  discountInr: number;
}): Promise<void> {
  const client = useSupabase();
  if (client) {
    await client.from('coupon_redemptions').insert({
      coupon_id: input.couponId,
      coupon_code: input.couponCode,
      order_id: input.orderId,
      customer_id: input.customerId,
      customer_email: input.customerEmail.toLowerCase(),
      discount_inr: input.discountInr,
    });
    const { data: c } = await client.from('coupons').select('used_count').eq('id', input.couponId).maybeSingle();
    if (c) {
      await client
        .from('coupons')
        .update({ used_count: Number(c.used_count ?? 0) + 1 })
        .eq('id', input.couponId);
    }
    return;
  }
  const mem = couponsMem.find((c) => c.id === input.couponId || c.code === input.couponCode);
  if (mem) {
    mem.usedCount += 1;
    mem.updatedAt = new Date().toISOString();
  }
  couponRedemptionsMem.push({
    couponCode: input.couponCode,
    orderId: input.orderId,
    customerId: input.customerId,
    customerEmail: input.customerEmail.toLowerCase(),
    discountInr: input.discountInr,
    createdAt: new Date().toISOString(),
  });
}

// -----------------------------------------------------------------------------
// Product Reviews & Ratings
// -----------------------------------------------------------------------------
export async function listProductReviews(productId?: string, includeHidden = false): Promise<ProductReview[]> {
  const client = useSupabase();
  if (client) {
    let q = client.from('product_reviews').select('*').order('created_at', { ascending: false });
    if (productId) q = q.eq('product_id', productId);
    if (!includeHidden) q = q.eq('status', 'approved');
    const { data } = await q.limit(200);
    if (data) {
      return (data as Record<string, unknown>[]).map((d) => ({
        id: String(d.id),
        productId: String(d.product_id),
        userId: d.user_id ? String(d.user_id) : null,
        authorName: String(d.author_name),
        authorEmail: String(d.author_email),
        rating: Number(d.rating),
        title: String(d.title ?? ''),
        comment: String(d.comment),
        isVerifiedPurchase: Boolean(d.is_verified_purchase),
        status: d.status as ReviewStatus,
        createdAt: String(d.created_at),
        updatedAt: String(d.updated_at),
      }));
    }
  }
  return reviewsMem
    .filter((r) => (!productId || r.productId === productId) && (includeHidden || r.status === 'approved'))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getReviewSummaries(): Promise<Record<string, { averageRating: number; count: number }>> {
  const reviews = await listProductReviews(undefined, false);
  const acc = new Map<string, { sum: number; count: number }>();
  for (const r of reviews) {
    const entry = acc.get(r.productId) ?? { sum: 0, count: 0 };
    entry.sum += r.rating;
    entry.count += 1;
    acc.set(r.productId, entry);
  }
  const out: Record<string, { averageRating: number; count: number }> = {};
  for (const [pid, { sum, count }] of acc.entries()) {
    out[pid] = { averageRating: Math.round((sum / count) * 10) / 10, count };
  }
  return out;
}

export async function createProductReview(input: {
  productId: string;
  userId: string | null;
  authorName: string;
  authorEmail: string;
  rating: number;
  title: string;
  comment: string;
  isVerifiedPurchase: boolean;
}): Promise<ProductReview> {
  const client = useSupabase();
  if (client) {
    const { data, error } = await client
      .from('product_reviews')
      .insert({
        product_id: input.productId,
        user_id: input.userId,
        author_name: input.authorName,
        author_email: input.authorEmail.toLowerCase(),
        rating: input.rating,
        title: input.title,
        comment: input.comment,
        is_verified_purchase: input.isVerifiedPurchase,
        status: 'approved',
      })
      .select('*')
      .single();
    if (!error && data) {
      return {
        id: String(data.id),
        productId: String(data.product_id),
        userId: data.user_id ? String(data.user_id) : null,
        authorName: String(data.author_name),
        authorEmail: String(data.author_email),
        rating: Number(data.rating),
        title: String(data.title ?? ''),
        comment: String(data.comment),
        isVerifiedPurchase: Boolean(data.is_verified_purchase),
        status: data.status as ReviewStatus,
        createdAt: String(data.created_at),
        updatedAt: String(data.updated_at),
      };
    }
  }
  const now = new Date().toISOString();
  const rec: ProductReview = {
    id: `rev-${crypto.randomUUID()}`,
    ...input,
    authorEmail: input.authorEmail.toLowerCase(),
    status: 'approved',
    createdAt: now,
    updatedAt: now,
  };
  reviewsMem.unshift(rec);
  return rec;
}

export async function updateReviewStatus(id: string, status: ReviewStatus): Promise<ProductReview | null> {
  const client = useSupabase();
  if (client) {
    const { data } = await client
      .from('product_reviews')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select('*')
      .maybeSingle();
    if (data) {
      return {
        id: String(data.id),
        productId: String(data.product_id),
        userId: data.user_id ? String(data.user_id) : null,
        authorName: String(data.author_name),
        authorEmail: String(data.author_email),
        rating: Number(data.rating),
        title: String(data.title ?? ''),
        comment: String(data.comment),
        isVerifiedPurchase: Boolean(data.is_verified_purchase),
        status: data.status as ReviewStatus,
        createdAt: String(data.created_at),
        updatedAt: String(data.updated_at),
      };
    }
  }
  const existing = reviewsMem.find((r) => r.id === id);
  if (!existing) return null;
  existing.status = status;
  existing.updatedAt = new Date().toISOString();
  return existing;
}

export async function deleteReview(id: string): Promise<boolean> {
  const client = useSupabase();
  if (client) {
    const { error } = await client.from('product_reviews').delete().eq('id', id);
    if (!error) return true;
  }
  const idx = reviewsMem.findIndex((r) => r.id === id);
  if (idx === -1) return false;
  reviewsMem.splice(idx, 1);
  return true;
}

// -----------------------------------------------------------------------------
// Support Tickets
// -----------------------------------------------------------------------------
export async function listSupportTickets(filter?: { userId?: string; email?: string }): Promise<SupportTicket[]> {
  const client = useSupabase();
  if (client) {
    let q = client.from('support_tickets').select('*').order('created_at', { ascending: false });
    if (filter?.userId && filter?.email) {
      q = q.or(`user_id.eq.${filter.userId},customer_email.eq.${filter.email.toLowerCase()}`);
    } else if (filter?.userId) {
      q = q.eq('user_id', filter.userId);
    }
    const { data } = await q.limit(200);
    if (data) {
      return (data as Record<string, unknown>[]).map((d) => ({
        id: String(d.id),
        ticketNumber: String(d.ticket_number),
        userId: d.user_id ? String(d.user_id) : null,
        customerName: String(d.customer_name),
        customerEmail: String(d.customer_email),
        orderNumber: d.order_number ? String(d.order_number) : undefined,
        category: d.category as SupportTicketCategory,
        subject: String(d.subject),
        message: String(d.message),
        status: d.status as SupportTicketStatus,
        replies: Array.isArray(d.replies) ? (d.replies as SupportTicket['replies']) : [],
        createdAt: String(d.created_at),
        updatedAt: String(d.updated_at),
      }));
    }
  }
  return ticketsMem
    .filter((t) => {
      if (!filter?.userId && !filter?.email) return true;
      return (
        (filter.userId && t.userId === filter.userId) ||
        (filter.email && t.customerEmail === filter.email.toLowerCase())
      );
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function createSupportTicket(input: {
  userId: string | null;
  customerName: string;
  customerEmail: string;
  orderNumber?: string;
  category: SupportTicketCategory;
  subject: string;
  message: string;
}): Promise<SupportTicket> {
  const ticketNumber = `TKT-${Math.floor(10000 + Math.random() * 90000)}`;
  const client = useSupabase();
  if (client) {
    const { data, error } = await client
      .from('support_tickets')
      .insert({
        ticket_number: ticketNumber,
        user_id: input.userId,
        customer_name: input.customerName,
        customer_email: input.customerEmail.toLowerCase(),
        order_number: input.orderNumber ?? null,
        category: input.category,
        subject: input.subject,
        message: input.message,
        status: 'open',
        replies: [],
      })
      .select('*')
      .single();
    if (!error && data) {
      return {
        id: String(data.id),
        ticketNumber: String(data.ticket_number),
        userId: data.user_id ? String(data.user_id) : null,
        customerName: String(data.customer_name),
        customerEmail: String(data.customer_email),
        orderNumber: data.order_number ? String(data.order_number) : undefined,
        category: data.category as SupportTicketCategory,
        subject: String(data.subject),
        message: String(data.message),
        status: data.status as SupportTicketStatus,
        replies: [],
        createdAt: String(data.created_at),
        updatedAt: String(data.updated_at),
      };
    }
  }
  const now = new Date().toISOString();
  const rec: SupportTicket = {
    id: `tkt-${crypto.randomUUID()}`,
    ticketNumber,
    userId: input.userId,
    customerName: input.customerName,
    customerEmail: input.customerEmail.toLowerCase(),
    orderNumber: input.orderNumber,
    category: input.category,
    subject: input.subject,
    message: input.message,
    status: 'open',
    replies: [],
    createdAt: now,
    updatedAt: now,
  };
  ticketsMem.unshift(rec);
  return rec;
}

export async function updateSupportTicket(
  id: string,
  input: {
    status?: SupportTicketStatus;
    reply?: { senderRole: PortalRole; senderName: string; message: string };
  }
): Promise<SupportTicket | null> {
  const existingList = await listSupportTickets();
  const existing = existingList.find((t) => t.id === id);
  if (!existing) return null;

  const nextReplies = [...existing.replies];
  if (input.reply) {
    nextReplies.push({
      id: `rep-${crypto.randomUUID()}`,
      senderRole: input.reply.senderRole,
      senderName: input.reply.senderName,
      message: input.reply.message,
      createdAt: new Date().toISOString(),
    });
  }
  const nextStatus = input.status ?? existing.status;

  const client = useSupabase();
  if (client) {
    const { data } = await client
      .from('support_tickets')
      .update({
        status: nextStatus,
        replies: nextReplies,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select('*')
      .maybeSingle();
    if (data) {
      return {
        ...existing,
        status: data.status as SupportTicketStatus,
        replies: nextReplies,
        updatedAt: String(data.updated_at),
      };
    }
  }
  const mem = ticketsMem.find((t) => t.id === id);
  if (!mem) return null;
  mem.status = nextStatus;
  mem.replies = nextReplies;
  mem.updatedAt = new Date().toISOString();
  return mem;
}

// -----------------------------------------------------------------------------
// Return & Refund Requests
// -----------------------------------------------------------------------------
export async function listReturnRequests(filter?: { customerId?: string; email?: string }): Promise<ReturnRequest[]> {
  const client = useSupabase();
  if (client) {
    let q = client.from('return_requests').select('*').order('created_at', { ascending: false });
    if (filter?.customerId && filter?.email) {
      q = q.or(`customer_id.eq.${filter.customerId},customer_email.eq.${filter.email.toLowerCase()}`);
    }
    const { data } = await q.limit(200);
    if (data) {
      return (data as Record<string, unknown>[]).map((d) => ({
        id: String(d.id),
        orderId: String(d.order_id),
        orderNumber: String(d.order_number),
        customerId: d.customer_id ? String(d.customer_id) : null,
        customerName: String(d.customer_name),
        customerEmail: String(d.customer_email),
        reason: String(d.reason),
        status: d.status as ReturnRequestStatus,
        restockApproved: Boolean(d.restock_approved),
        refundAmountInr: Number(d.refund_amount_inr ?? 0),
        refundMethod: d.refund_method as PaymentMethod,
        refundReference: d.refund_reference ? String(d.refund_reference) : undefined,
        adminNote: d.admin_note ? String(d.admin_note) : undefined,
        reviewedByName: d.reviewed_by_name ? String(d.reviewed_by_name) : undefined,
        createdAt: String(d.created_at),
        updatedAt: String(d.updated_at),
      }));
    }
  }
  return returnsMem
    .filter((r) => {
      if (!filter?.customerId && !filter?.email) return true;
      return (
        (filter.customerId && r.customerId === filter.customerId) ||
        (filter.email && r.customerEmail === filter.email.toLowerCase())
      );
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function createReturnRequest(input: {
  orderId: string;
  orderNumber: string;
  customerId: string | null;
  customerName: string;
  customerEmail: string;
  reason: string;
  refundAmountInr: number;
  refundMethod: PaymentMethod;
}): Promise<ReturnRequest> {
  const client = useSupabase();
  if (client) {
    const { data, error } = await client
      .from('return_requests')
      .insert({
        order_id: input.orderId,
        order_number: input.orderNumber,
        customer_id: input.customerId,
        customer_name: input.customerName,
        customer_email: input.customerEmail.toLowerCase(),
        reason: input.reason,
        status: 'requested',
        restock_approved: false,
        refund_amount_inr: input.refundAmountInr,
        refund_method: input.refundMethod,
      })
      .select('*')
      .single();
    if (!error && data) {
      return {
        id: String(data.id),
        orderId: String(data.order_id),
        orderNumber: String(data.order_number),
        customerId: data.customer_id ? String(data.customer_id) : null,
        customerName: String(data.customer_name),
        customerEmail: String(data.customer_email),
        reason: String(data.reason),
        status: data.status as ReturnRequestStatus,
        restockApproved: Boolean(data.restock_approved),
        refundAmountInr: Number(data.refund_amount_inr),
        refundMethod: data.refund_method as PaymentMethod,
        createdAt: String(data.created_at),
        updatedAt: String(data.updated_at),
      };
    }
  }
  const now = new Date().toISOString();
  const rec: ReturnRequest = {
    id: `ret-${crypto.randomUUID()}`,
    ...input,
    customerEmail: input.customerEmail.toLowerCase(),
    status: 'requested',
    restockApproved: false,
    createdAt: now,
    updatedAt: now,
  };
  returnsMem.unshift(rec);
  return rec;
}

export async function updateReturnRequest(
  id: string,
  input: Partial<Pick<ReturnRequest, 'status' | 'restockApproved' | 'refundReference' | 'adminNote' | 'reviewedByName'>>
): Promise<ReturnRequest | null> {
  const client = useSupabase();
  if (client) {
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (input.status !== undefined) patch.status = input.status;
    if (input.restockApproved !== undefined) patch.restock_approved = input.restockApproved;
    if (input.refundReference !== undefined) patch.refund_reference = input.refundReference;
    if (input.adminNote !== undefined) patch.admin_note = input.adminNote;
    if (input.reviewedByName !== undefined) patch.reviewed_by_name = input.reviewedByName;
    const { data } = await client.from('return_requests').update(patch).eq('id', id).select('*').maybeSingle();
    if (data) {
      return {
        id: String(data.id),
        orderId: String(data.order_id),
        orderNumber: String(data.order_number),
        customerId: data.customer_id ? String(data.customer_id) : null,
        customerName: String(data.customer_name),
        customerEmail: String(data.customer_email),
        reason: String(data.reason),
        status: data.status as ReturnRequestStatus,
        restockApproved: Boolean(data.restock_approved),
        refundAmountInr: Number(data.refund_amount_inr),
        refundMethod: data.refund_method as PaymentMethod,
        refundReference: data.refund_reference ? String(data.refund_reference) : undefined,
        adminNote: data.admin_note ? String(data.admin_note) : undefined,
        reviewedByName: data.reviewed_by_name ? String(data.reviewed_by_name) : undefined,
        createdAt: String(data.created_at),
        updatedAt: String(data.updated_at),
      };
    }
  }
  const existing = returnsMem.find((r) => r.id === id);
  if (!existing) return null;
  Object.assign(existing, input, { updatedAt: new Date().toISOString() });
  return existing;
}

// -----------------------------------------------------------------------------
// Real-Time In-Dashboard Notifications & Role Preferences
// -----------------------------------------------------------------------------
export async function pushAdminNotification(input: {
  targetRole?: 'manager' | 'ceo' | 'all_admin';
  category: AppNotification['category'];
  title: string;
  message: string;
  linkTarget?: string;
}): Promise<AppNotification> {
  const targetRole = input.targetRole ?? 'all_admin';
  const client = useSupabase();
  if (client) {
    const { data } = await client
      .from('notifications')
      .insert({
        target_role: targetRole,
        category: input.category,
        title: input.title,
        message: input.message,
        link_target: input.linkTarget ?? null,
        is_read: false,
        read_by: [],
      })
      .select('*')
      .maybeSingle();
    if (data) {
      return {
        id: String(data.id),
        targetRole: data.target_role as AppNotification['targetRole'],
        category: data.category as AppNotification['category'],
        title: String(data.title),
        message: String(data.message),
        linkTarget: data.link_target ? String(data.link_target) : undefined,
        isRead: Boolean(data.is_read),
        readBy: Array.isArray(data.read_by) ? (data.read_by as string[]) : [],
        createdAt: String(data.created_at),
      };
    }
  }
  const rec: AppNotification = {
    id: `ntf-${crypto.randomUUID()}`,
    targetRole,
    category: input.category,
    title: input.title,
    message: input.message,
    linkTarget: input.linkTarget,
    isRead: false,
    readBy: [],
    createdAt: new Date().toISOString(),
  };
  notificationsMem.unshift(rec);
  if (notificationsMem.length > 300) notificationsMem.length = 300;
  return rec;
}

export async function listNotificationsForUser(userId: string, role: PortalRole): Promise<AppNotification[]> {
  const client = useSupabase();
  let items: AppNotification[] = [];
  if (client) {
    const { data } = await client
      .from('notifications')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);
    if (data) {
      items = (data as Record<string, unknown>[]).map((d) => ({
        id: String(d.id),
        targetRole: d.target_role as AppNotification['targetRole'],
        category: d.category as AppNotification['category'],
        title: String(d.title),
        message: String(d.message),
        linkTarget: d.link_target ? String(d.link_target) : undefined,
        isRead: Boolean(d.is_read),
        readBy: Array.isArray(d.read_by) ? (d.read_by as string[]) : [],
        createdAt: String(d.created_at),
      }));
    }
  } else {
    items = [...notificationsMem];
  }
  return items
    .filter((n) => n.targetRole === 'all_admin' || n.targetRole === role || role === 'ceo')
    .map((n) => ({
      ...n,
      isRead: n.readBy.includes(userId) || n.isRead,
    }));
}

export async function markNotificationRead(id: string, userId: string): Promise<void> {
  const client = useSupabase();
  if (client) {
    const { data } = await client.from('notifications').select('read_by').eq('id', id).maybeSingle();
    if (data) {
      const readBy = Array.from(new Set([...(Array.isArray(data.read_by) ? (data.read_by as string[]) : []), userId]));
      await client.from('notifications').update({ read_by: readBy, is_read: true }).eq('id', id);
      return;
    }
  }
  const existing = notificationsMem.find((n) => n.id === id);
  if (existing) {
    if (!existing.readBy.includes(userId)) existing.readBy.push(userId);
    existing.isRead = true;
  }
}

export async function markAllNotificationsRead(userId: string, role: PortalRole): Promise<void> {
  const list = await listNotificationsForUser(userId, role);
  await Promise.all(list.filter((n) => !n.isRead).map((n) => markNotificationRead(n.id, userId)));
}

export async function getNotificationPreferences(userId: string, role: PortalRole): Promise<NotificationPreferences> {
  const client = useSupabase();
  if (client) {
    const { data } = await client.from('notification_preferences').select('*').eq('user_id', userId).maybeSingle();
    if (data) {
      return {
        userId: String(data.user_id),
        role: data.role as PortalRole,
        inAppOrders: Boolean(data.in_app_orders),
        inAppPayments: Boolean(data.in_app_payments),
        inAppInventory: Boolean(data.in_app_inventory),
        inAppCustomers: Boolean(data.in_app_customers),
        inAppSupport: Boolean(data.in_app_support),
        inAppReviews: Boolean(data.in_app_reviews),
        emailAlerts: Boolean(data.email_alerts),
        updatedAt: String(data.updated_at),
      };
    }
  }
  return (
    notifPrefsMem.get(userId) ?? {
      userId,
      role,
      inAppOrders: true,
      inAppPayments: true,
      inAppInventory: true,
      inAppCustomers: true,
      inAppSupport: true,
      inAppReviews: true,
      emailAlerts: true,
      updatedAt: new Date().toISOString(),
    }
  );
}

export async function saveNotificationPreferences(
  userId: string,
  role: PortalRole,
  patch: Partial<Omit<NotificationPreferences, 'userId' | 'role' | 'updatedAt'>>
): Promise<NotificationPreferences> {
  const current = await getNotificationPreferences(userId, role);
  const next: NotificationPreferences = {
    ...current,
    ...patch,
    userId,
    role,
    updatedAt: new Date().toISOString(),
  };
  const client = useSupabase();
  if (client) {
    await client.from('notification_preferences').upsert({
      user_id: userId,
      role,
      in_app_orders: next.inAppOrders,
      in_app_payments: next.inAppPayments,
      in_app_inventory: next.inAppInventory,
      in_app_customers: next.inAppCustomers,
      in_app_support: next.inAppSupport,
      in_app_reviews: next.inAppReviews,
      email_alerts: next.emailAlerts,
      updated_at: next.updatedAt,
    });
  }
  notifPrefsMem.set(userId, next);
  return next;
}

// -----------------------------------------------------------------------------
// Store Announcements
// -----------------------------------------------------------------------------
export async function listAnnouncements(onlyLive = false): Promise<StoreAnnouncement[]> {
  const client = useSupabase();
  let rows: StoreAnnouncement[] = [];
  if (client) {
    const { data } = await client.from('store_announcements').select('*').order('created_at', { ascending: false });
    if (data) {
      rows = (data as Record<string, unknown>[]).map((d) => ({
        id: String(d.id),
        message: String(d.message),
        linkLabel: d.link_label ? String(d.link_label) : undefined,
        linkTarget: d.link_target ? String(d.link_target) : undefined,
        isActive: Boolean(d.is_active),
        startsAt: d.starts_at ? String(d.starts_at) : null,
        endsAt: d.ends_at ? String(d.ends_at) : null,
        createdAt: String(d.created_at),
        updatedAt: String(d.updated_at),
      }));
    }
  } else {
    rows = [...announcementsMem];
  }
  if (!onlyLive) return rows;
  const now = Date.now();
  return rows.filter(
    (a) =>
      a.isActive &&
      (!a.startsAt || new Date(a.startsAt).getTime() <= now) &&
      (!a.endsAt || new Date(a.endsAt).getTime() >= now)
  );
}

export async function createAnnouncement(
  input: Omit<StoreAnnouncement, 'id' | 'createdAt' | 'updatedAt'>
): Promise<StoreAnnouncement> {
  const client = useSupabase();
  if (client) {
    const { data, error } = await client
      .from('store_announcements')
      .insert({
        message: input.message,
        link_label: input.linkLabel ?? null,
        link_target: input.linkTarget ?? null,
        is_active: input.isActive,
        starts_at: input.startsAt,
        ends_at: input.endsAt,
      })
      .select('*')
      .single();
    if (!error && data) {
      return {
        id: String(data.id),
        message: String(data.message),
        linkLabel: data.link_label ? String(data.link_label) : undefined,
        linkTarget: data.link_target ? String(data.link_target) : undefined,
        isActive: Boolean(data.is_active),
        startsAt: data.starts_at ? String(data.starts_at) : null,
        endsAt: data.ends_at ? String(data.ends_at) : null,
        createdAt: String(data.created_at),
        updatedAt: String(data.updated_at),
      };
    }
  }
  const now = new Date().toISOString();
  const rec: StoreAnnouncement = {
    id: `ann-${crypto.randomUUID()}`,
    ...input,
    createdAt: now,
    updatedAt: now,
  };
  announcementsMem.unshift(rec);
  return rec;
}

export async function updateAnnouncement(
  id: string,
  input: Partial<Omit<StoreAnnouncement, 'id' | 'createdAt' | 'updatedAt'>>
): Promise<StoreAnnouncement | null> {
  const client = useSupabase();
  if (client) {
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (input.message !== undefined) patch.message = input.message;
    if (input.linkLabel !== undefined) patch.link_label = input.linkLabel;
    if (input.linkTarget !== undefined) patch.link_target = input.linkTarget;
    if (input.isActive !== undefined) patch.is_active = input.isActive;
    if (input.startsAt !== undefined) patch.starts_at = input.startsAt;
    if (input.endsAt !== undefined) patch.ends_at = input.endsAt;
    const { data } = await client.from('store_announcements').update(patch).eq('id', id).select('*').maybeSingle();
    if (data) {
      return {
        id: String(data.id),
        message: String(data.message),
        linkLabel: data.link_label ? String(data.link_label) : undefined,
        linkTarget: data.link_target ? String(data.link_target) : undefined,
        isActive: Boolean(data.is_active),
        startsAt: data.starts_at ? String(data.starts_at) : null,
        endsAt: data.ends_at ? String(data.ends_at) : null,
        createdAt: String(data.created_at),
        updatedAt: String(data.updated_at),
      };
    }
  }
  const existing = announcementsMem.find((a) => a.id === id);
  if (!existing) return null;
  Object.assign(existing, input, { updatedAt: new Date().toISOString() });
  return existing;
}

export async function deleteAnnouncement(id: string): Promise<boolean> {
  const client = useSupabase();
  if (client) {
    const { error } = await client.from('store_announcements').delete().eq('id', id);
    if (!error) return true;
  }
  const idx = announcementsMem.findIndex((a) => a.id === id);
  if (idx === -1) return false;
  announcementsMem.splice(idx, 1);
  return true;
}

// -----------------------------------------------------------------------------
// Recently Viewed Products
// -----------------------------------------------------------------------------
export async function listRecentlyViewed(userId: string): Promise<string[]> {
  const client = useSupabase();
  if (client) {
    const { data } = await client
      .from('recently_viewed')
      .select('product_id')
      .eq('user_id', userId)
      .order('viewed_at', { ascending: false })
      .limit(12);
    if (data) return (data as Record<string, unknown>[]).map((d) => String(d.product_id));
  }
  return (recentlyViewedMem.get(userId) ?? []).map((x) => x.productId);
}

export async function recordRecentlyViewed(userId: string, productId: string): Promise<string[]> {
  const client = useSupabase();
  if (client) {
    await client
      .from('recently_viewed')
      .upsert({ user_id: userId, product_id: productId, viewed_at: new Date().toISOString() }, { onConflict: 'user_id,product_id' });
    return listRecentlyViewed(userId);
  }
  const list = (recentlyViewedMem.get(userId) ?? []).filter((x) => x.productId !== productId);
  list.unshift({ productId, viewedAt: new Date().toISOString() });
  recentlyViewedMem.set(userId, list.slice(0, 12));
  return list.slice(0, 12).map((x) => x.productId);
}

// -----------------------------------------------------------------------------
// Real Business Report Generator (Daily / Weekly / Monthly — strictly real DB data)
// -----------------------------------------------------------------------------
export function buildBusinessReport(params: {
  period: ReportPeriod;
  orders: Order[];
  products: Product[];
  users: UserProfile[];
  returns: ReturnRequest[];
  tickets: SupportTicket[];
}): BusinessReport {
  const now = new Date();
  const rangeStartDate = new Date(now);
  if (params.period === 'daily') {
    rangeStartDate.setHours(0, 0, 0, 0);
  } else if (params.period === 'weekly') {
    rangeStartDate.setDate(now.getDate() - 7);
  } else {
    rangeStartDate.setDate(now.getDate() - 30);
  }
  const startMs = rangeStartDate.getTime();
  const inRangeOrders = params.orders.filter((o) => new Date(o.createdAt).getTime() >= startMs);
  const activeOrders = inRangeOrders.filter((o) => o.status !== 'cancelled');
  const codOrders = activeOrders.filter((o) => (o.paymentMethod ?? 'cod') === 'cod');
  const gpayOrders = activeOrders.filter((o) => o.paymentMethod === 'gpay');

  const productTotals = new Map<string, { productId: string; name: string; units: number; revenueInr: number }>();
  for (const o of activeOrders) {
    for (const item of o.items) {
      const existing = productTotals.get(item.productId) ?? {
        productId: item.productId,
        name: item.productName,
        units: 0,
        revenueInr: 0,
      };
      existing.units += item.quantity;
      existing.revenueInr += item.lineTotalInr;
      productTotals.set(item.productId, existing);
    }
  }

  let outOfStockVariants = 0;
  for (const p of params.products) {
    if (p.status !== 'active') continue;
    for (const v of p.variants) {
      const avail = Math.max(0, v.stockQuantity - (v.reservedQuantity ?? 0));
      if (avail <= 0) outOfStockVariants += 1;
    }
  }

  return {
    period: params.period,
    generatedAt: now.toISOString(),
    rangeStart: rangeStartDate.toISOString(),
    rangeEnd: now.toISOString(),
    totalOrders: inRangeOrders.length,
    revenueInr: activeOrders.reduce((s, o) => s + o.totalInr, 0),
    codOrders: codOrders.length,
    codValueInr: codOrders.reduce((s, o) => s + o.totalInr, 0),
    gpayOrders: gpayOrders.length,
    gpayPaidInr: gpayOrders.filter((o) => o.paymentStatus === 'paid').reduce((s, o) => s + o.totalInr, 0),
    gpayPendingVerification: gpayOrders.filter(
      (o) => o.paymentStatus === 'pending' || o.paymentStatus === 'verification_required'
    ).length,
    cancelledOrders: inRangeOrders.filter((o) => o.status === 'cancelled').length,
    returnRequests: params.returns.filter((r) => new Date(r.createdAt).getTime() >= startMs).length,
    newCustomers: params.users.filter(
      (u) => u.role === 'customer' && new Date(u.createdAt).getTime() >= startMs
    ).length,
    lowStockProducts: params.products.filter(
      (p) => p.status === 'active' && p.stockQuantity <= p.lowStockThreshold
    ).length,
    outOfStockVariants,
    openTickets: params.tickets.filter((t) => t.status === 'open' || t.status === 'in_progress').length,
    topProducts: Array.from(productTotals.values())
      .sort((a, b) => b.revenueInr - a.revenueInr)
      .slice(0, 5),
  };
}
