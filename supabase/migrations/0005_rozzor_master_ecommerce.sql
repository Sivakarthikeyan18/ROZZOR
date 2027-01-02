-- =============================================================================
-- ROZZOR — 0005 Master E-Commerce Upgrade Migration
-- Adds: Google Pay & COD payment records, variant-level stock reservations,
-- inventory movement ledger, customer saved addresses, coupons & redemptions,
-- product reviews & ratings, support tickets, return requests, notifications,
-- notification preferences, store announcements, recently viewed, and
-- extended site settings for merchant Google Pay & shipping configuration.
--
-- Non-destructive & idempotent: safe to run on existing Supabase instances.
-- =============================================================================

-- 1. Extend product_variants for reservation tracking
ALTER TABLE public.product_variants
  ADD COLUMN IF NOT EXISTS reserved_quantity integer NOT NULL DEFAULT 0
  CHECK (reserved_quantity >= 0);

-- 2. Extend orders for Google Pay / COD lifecycle, coupons, shipping, cancellation
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS payment_method text NOT NULL DEFAULT 'cod',
  ADD COLUMN IF NOT EXISTS shipping_fee_inr numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS coupon_code text,
  ADD COLUMN IF NOT EXISTS coupon_discount_inr numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS inventory_state text NOT NULL DEFAULT 'deducted',
  ADD COLUMN IF NOT EXISTS reservation_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS payment_reference text,
  ADD COLUMN IF NOT EXISTS payment_verified_by text,
  ADD COLUMN IF NOT EXISTS payment_verified_at timestamptz,
  ADD COLUMN IF NOT EXISTS cancelled_reason text,
  ADD COLUMN IF NOT EXISTS cancelled_at timestamptz,
  ADD COLUMN IF NOT EXISTS status_timeline jsonb NOT NULL DEFAULT '[]'::jsonb;

-- Allow expanded order & payment status values while staying backwards compatible
ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_status_check;
ALTER TABLE public.orders ADD CONSTRAINT orders_status_check CHECK (
  status IN (
    'pending_confirmation', 'preparing', 'ready_for_dispatch', 'completed', 'cancelled',
    'order_placed', 'confirmed', 'processing', 'packed', 'shipped',
    'out_for_delivery', 'delivered', 'return_requested', 'returned'
  )
);

ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_payment_status_check;
ALTER TABLE public.orders ADD CONSTRAINT orders_payment_status_check CHECK (
  payment_status IN (
    'pending_provider', 'not_charged_demo',
    'pending', 'verification_required', 'paid', 'failed', 'cancelled', 'refunded'
  )
);

CREATE INDEX IF NOT EXISTS idx_orders_payment_status ON public.orders (payment_status);
CREATE INDEX IF NOT EXISTS idx_orders_reservation_exp ON public.orders (reservation_expires_at)
  WHERE reservation_expires_at IS NOT NULL;

-- 3. Extend site_settings for Google Pay merchant phone, shipping fees & notification emails
ALTER TABLE public.site_settings
  ADD COLUMN IF NOT EXISTS gpay_merchant_phone text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS gpay_merchant_name text NOT NULL DEFAULT 'ROZZOR',
  ADD COLUMN IF NOT EXISTS gpay_upi_id text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS shipping_fee_inr numeric(12,2) NOT NULL DEFAULT 99,
  ADD COLUMN IF NOT EXISTS free_shipping_above_inr numeric(12,2) NOT NULL DEFAULT 1999,
  ADD COLUMN IF NOT EXISTS estimated_delivery_note text NOT NULL DEFAULT '3–7 business days across India',
  ADD COLUMN IF NOT EXISTS ceo_notification_email text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS manager_notification_email text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS reservation_expiry_minutes integer NOT NULL DEFAULT 30;

-- 4. Payments ledger (strictly Google Pay phone-based & COD)
CREATE TABLE IF NOT EXISTS public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  order_number text NOT NULL,
  method text NOT NULL CHECK (method IN ('gpay', 'cod')),
  status text NOT NULL CHECK (status IN ('pending', 'verification_required', 'paid', 'failed', 'cancelled', 'refunded')),
  amount_inr numeric(12,2) NOT NULL CHECK (amount_inr >= 0),
  merchant_phone text NOT NULL DEFAULT '',
  customer_reference text,
  verification_note text,
  verified_by_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  verified_by_name text,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_payments_order_id ON public.payments (order_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON public.payments (status);

-- 5. Variant-level Inventory Movement Ledger
CREATE TABLE IF NOT EXISTS public.inventory_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  variant_id uuid REFERENCES public.product_variants(id) ON DELETE SET NULL,
  product_name text NOT NULL,
  variant_label text NOT NULL DEFAULT 'Standard',
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_name text NOT NULL,
  movement_type text NOT NULL CHECK (
    movement_type IN ('sale_cod', 'reserve_gpay', 'confirm_gpay', 'release_gpay', 'cancel_restock', 'return_restock', 'manual_adjust', 'restock_received')
  ),
  quantity_delta integer NOT NULL,
  stock_before integer NOT NULL,
  stock_after integer NOT NULL,
  reserved_after integer NOT NULL DEFAULT 0,
  reason text NOT NULL,
  order_id uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_inv_movements_product ON public.inventory_movements (product_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_inv_movements_order ON public.inventory_movements (order_id);

-- 6. Customer Saved Addresses
CREATE TABLE IF NOT EXISTS public.customer_addresses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  label text NOT NULL DEFAULT 'Home',
  recipient_name text NOT NULL,
  phone text NOT NULL,
  address_line text NOT NULL,
  city text NOT NULL,
  state text NOT NULL,
  pincode text NOT NULL,
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_customer_addresses_user ON public.customer_addresses (user_id);

-- 7. Coupons & Redemptions
CREATE TABLE IF NOT EXISTS public.coupons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  description text NOT NULL DEFAULT '',
  discount_type text NOT NULL CHECK (discount_type IN ('percentage', 'fixed')),
  discount_value numeric(12,2) NOT NULL CHECK (discount_value > 0),
  min_order_inr numeric(12,2) NOT NULL DEFAULT 0,
  max_discount_inr numeric(12,2),
  usage_limit integer,
  used_count integer NOT NULL DEFAULT 0,
  per_customer_limit integer NOT NULL DEFAULT 1,
  starts_at timestamptz,
  ends_at timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.coupon_redemptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id uuid NOT NULL REFERENCES public.coupons(id) ON DELETE CASCADE,
  coupon_code text NOT NULL,
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  customer_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  customer_email text NOT NULL,
  discount_inr numeric(12,2) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_code_email ON public.coupon_redemptions (coupon_code, customer_email);

-- 8. Product Reviews & Ratings
CREATE TABLE IF NOT EXISTS public.product_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  author_name text NOT NULL,
  author_email text NOT NULL,
  rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title text NOT NULL DEFAULT '',
  comment text NOT NULL,
  is_verified_purchase boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'approved' CHECK (status IN ('pending', 'approved', 'hidden')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_product_reviews_product ON public.product_reviews (product_id, status, created_at DESC);

-- 9. Customer Support Tickets
CREATE TABLE IF NOT EXISTS public.support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_number text NOT NULL UNIQUE,
  user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  customer_name text NOT NULL,
  customer_email text NOT NULL,
  order_number text,
  category text NOT NULL CHECK (category IN ('order', 'payment', 'delivery', 'return', 'product', 'general')),
  subject text NOT NULL,
  message text NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
  replies jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_support_tickets_user ON public.support_tickets (user_id, created_at DESC);

-- 10. Return & Refund Requests
CREATE TABLE IF NOT EXISTS public.return_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  order_number text NOT NULL,
  customer_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  customer_name text NOT NULL,
  customer_email text NOT NULL,
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'requested' CHECK (status IN ('requested', 'approved', 'rejected', 'received', 'refunded')),
  restock_approved boolean NOT NULL DEFAULT false,
  refund_amount_inr numeric(12,2) NOT NULL DEFAULT 0,
  refund_method text NOT NULL CHECK (refund_method IN ('gpay', 'cod')),
  refund_reference text,
  admin_note text,
  reviewed_by_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_return_requests_order ON public.return_requests (order_id);

-- 11. In-Dashboard Notifications & Role Preferences
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  target_role text NOT NULL CHECK (target_role IN ('manager', 'ceo', 'all_admin')),
  category text NOT NULL,
  title text NOT NULL,
  message text NOT NULL,
  link_target text,
  is_read boolean NOT NULL DEFAULT false,
  read_by jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_role_created ON public.notifications (target_role, created_at DESC);

CREATE TABLE IF NOT EXISTS public.notification_preferences (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  role text NOT NULL,
  in_app_orders boolean NOT NULL DEFAULT true,
  in_app_payments boolean NOT NULL DEFAULT true,
  in_app_inventory boolean NOT NULL DEFAULT true,
  in_app_customers boolean NOT NULL DEFAULT true,
  in_app_support boolean NOT NULL DEFAULT true,
  in_app_reviews boolean NOT NULL DEFAULT true,
  email_alerts boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 12. Store Announcements (Dismissible banner)
CREATE TABLE IF NOT EXISTS public.store_announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message text NOT NULL,
  link_label text,
  link_target text,
  is_active boolean NOT NULL DEFAULT true,
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 13. Recently Viewed Products
CREATE TABLE IF NOT EXISTS public.recently_viewed (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  viewed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, product_id)
);

CREATE INDEX IF NOT EXISTS idx_recently_viewed_user ON public.recently_viewed (user_id, viewed_at DESC);

-- =============================================================================
-- Row Level Security (RLS) — Server uses service_role; direct client reads locked
-- =============================================================================
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupon_redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.return_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recently_viewed ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public_read_active_announcements" ON public.store_announcements;
CREATE POLICY "public_read_active_announcements" ON public.store_announcements
  FOR SELECT USING (is_active = true);

DROP POLICY IF EXISTS "public_read_approved_reviews" ON public.product_reviews;
CREATE POLICY "public_read_approved_reviews" ON public.product_reviews
  FOR SELECT USING (status = 'approved');

DROP POLICY IF EXISTS "owner_manage_addresses" ON public.customer_addresses;
CREATE POLICY "owner_manage_addresses" ON public.customer_addresses
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "owner_manage_recently_viewed" ON public.recently_viewed;
CREATE POLICY "owner_manage_recently_viewed" ON public.recently_viewed
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "owner_read_tickets" ON public.support_tickets;
CREATE POLICY "owner_read_tickets" ON public.support_tickets
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "owner_read_returns" ON public.return_requests;
CREATE POLICY "owner_read_returns" ON public.return_requests
  FOR SELECT USING (auth.uid() = customer_id);

DROP POLICY IF EXISTS "owner_read_payments" ON public.payments;
CREATE POLICY "owner_read_payments" ON public.payments
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = payments.order_id AND o.customer_id = auth.uid()
    )
  );
