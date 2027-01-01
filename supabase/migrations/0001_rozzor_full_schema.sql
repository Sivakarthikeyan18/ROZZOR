-- =============================================================================
-- ROZZOR — Migration 0001: Full Production Schema, Indexes & RLS Policies
-- =============================================================================
-- IMPORTANT:
-- Deploy ONLY to the NEW, dedicated ROZZOR Supabase project.
-- Do NOT run against or connect to the separate StockWise Supabase project.
-- Never expose ROZZOR_SUPABASE_SERVICE_ROLE_KEY in frontend code.
-- =============================================================================

create extension if not exists "pgcrypto";

-- Enums (idempotent creation)
do $$ begin
  create type public.rozzor_role as enum ('customer', 'staff', 'manager', 'ceo');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.staff_permission as enum ('online_ops', 'billing', 'restocking');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.product_status as enum ('active', 'draft', 'archived');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.order_status as enum (
    'pending_confirmation',
    'preparing',
    'ready_for_dispatch',
    'completed',
    'cancelled'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.restock_status as enum ('requested', 'approved', 'received', 'declined');
exception when duplicate_object then null; end $$;

-- Shared updated_at trigger function
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- User profiles (server-managed auth linked cleanly to Supabase Auth or app credentials)
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users (id) on delete set null,
  email text not null unique,
  full_name text not null,
  phone text not null default '',
  address text not null default '',
  password_hash text,
  role public.rozzor_role not null default 'customer',
  staff_permissions public.staff_permission[] not null default '{}',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_profiles_role on public.profiles (role);
create index if not exists idx_profiles_email_lower on public.profiles (lower(email));

-- Strictly confirmed ROZZOR product categories only
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (
    slug in (
      'mens-clothing-fabrics',
      'cotton-fabrics',
      'readymade-garments',
      'dress-materials'
    )
  ),
  name text not null,
  short_name text not null,
  description text not null,
  image_url text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- Physical shops / branches (multi-branch readiness)
create table if not exists public.shops (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  city_label text not null,
  manager_name text not null default 'Unassigned',
  status text not null default 'planned' check (status in ('planned', 'placeholder_active', 'maintenance')),
  operational_notes text not null default '',
  stock_units_target integer not null default 0 check (stock_units_target >= 0),
  current_stock_units integer not null default 0 check (current_stock_units >= 0),
  is_placeholder boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Flexible product catalogue
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  sku text not null unique,
  name text not null,
  description text not null,
  category_slug text not null references public.categories (slug) on update cascade,
  subcategory text not null,
  base_price_inr numeric(12, 2) not null check (base_price_inr >= 0),
  unit_label text not null default 'Per piece',
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  low_stock_threshold integer not null default 10 check (low_stock_threshold >= 0),
  status public.product_status not null default 'active',
  is_featured boolean not null default false,
  is_new_arrival boolean not null default false,
  is_popular boolean not null default false,
  images jsonb not null default '[]'::jsonb,
  specifications jsonb not null default '[]'::jsonb,
  is_placeholder boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_products_category_status on public.products (category_slug, status);
create index if not exists idx_products_featured on public.products (is_featured) where status = 'active';
create index if not exists idx_products_new_arrival on public.products (is_new_arrival) where status = 'active';
create index if not exists idx_products_stock on public.products (stock_quantity) where status = 'active';

-- Product variants
create table if not exists public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  label text not null,
  size text not null default 'Standard',
  color_name text not null default 'Navy',
  color_hex text not null default '#0F2544',
  fabric_detail text not null default 'Cotton',
  price_inr numeric(12, 2) not null check (price_inr >= 0),
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  sku_suffix text not null default 'STD',
  created_at timestamptz not null default now()
);
create index if not exists idx_variants_product on public.product_variants (product_id);

-- Approved/Pending Promotions & Offers (percentage discounts shown ONLY when is_approved = true AND is_active = true)
create table if not exists public.promotions (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  title text not null,
  badge_text text not null,
  description text not null default '',
  discount_percent numeric(5, 2) not null default 0 check (discount_percent >= 0 and discount_percent <= 90),
  category_slug text references public.categories (slug) on delete set null,
  is_approved boolean not null default false,
  is_active boolean not null default false,
  approved_by uuid references public.profiles (id) on delete set null,
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_promotions_live on public.promotions (is_approved, is_active);

-- Dynamic promotional ticker messages
create table if not exists public.ticker_messages (
  id uuid primary key default gen_random_uuid(),
  text text not null,
  icon_name text not null default 'tag',
  link_target text not null default '/catalog',
  promotion_id uuid references public.promotions (id) on delete set null,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_ticker_order on public.ticker_messages (sort_order) where is_active = true;

-- Rotating homepage hero banners
create table if not exists public.hero_banners (
  id uuid primary key default gen_random_uuid(),
  eyebrow text not null,
  title text not null,
  subtitle text not null,
  cta_label text not null,
  cta_target text not null,
  image_url text not null,
  promotion_id uuid references public.promotions (id) on delete set null,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  is_placeholder boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_hero_banners_order on public.hero_banners (sort_order) where is_active = true;

-- Homepage horizontal carousels / collections
create table if not exists public.home_collections (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  subtitle text not null,
  category_slug text references public.categories (slug) on delete set null,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  product_ids uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Persistent shopping cart
create table if not exists public.cart_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  variant_id uuid references public.product_variants (id) on delete set null,
  quantity integer not null check (quantity > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, product_id, variant_id)
);
create index if not exists idx_cart_user on public.cart_items (user_id);

-- Persistent wishlist
create table if not exists public.wishlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, product_id)
);
create index if not exists idx_wishlist_user on public.wishlists (user_id);

-- Orders with idempotency protection
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  idempotency_key text unique,
  customer_id uuid references public.profiles (id) on delete set null,
  customer_name text not null,
  customer_email text not null,
  customer_phone text not null,
  shipping_address text not null,
  channel text not null default 'online' check (channel in ('online', 'in_store_placeholder')),
  status public.order_status not null default 'pending_confirmation',
  payment_status text not null default 'pending_provider' check (payment_status in ('pending_provider', 'not_charged_demo')),
  subtotal_inr numeric(12, 2) not null check (subtotal_inr >= 0),
  discount_inr numeric(12, 2) not null default 0 check (discount_inr >= 0),
  total_inr numeric(12, 2) not null check (total_inr >= 0),
  notes text not null default '',
  fulfillment_note text not null default '',
  is_placeholder boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_orders_customer on public.orders (customer_id, created_at desc);
create index if not exists idx_orders_status on public.orders (status, created_at desc);
create index if not exists idx_orders_email_lower on public.orders (lower(customer_email));

-- Order line items
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  variant_id uuid references public.product_variants (id) on delete set null,
  product_name text not null,
  variant_label text not null default 'Standard',
  unit_price_inr numeric(12, 2) not null check (unit_price_inr >= 0),
  quantity integer not null check (quantity > 0),
  line_total_inr numeric(12, 2) not null check (line_total_inr >= 0)
);
create index if not exists idx_order_items_order on public.order_items (order_id);

-- Billing drafts (Staff billing permission)
create table if not exists public.billing_invoices (
  id uuid primary key default gen_random_uuid(),
  invoice_number text not null unique,
  customer_name text not null,
  shop_id uuid references public.shops (id) on delete set null,
  shop_name text not null default 'Main Showroom',
  line_items jsonb not null default '[]'::jsonb,
  subtotal_inr numeric(12, 2) not null check (subtotal_inr >= 0),
  status text not null default 'draft_placeholder',
  created_by uuid references public.profiles (id) on delete set null,
  created_by_name text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now()
);

-- Restocking requests (Staff restocking -> Manager review)
create table if not exists public.restock_requests (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  product_name text not null,
  shop_id uuid references public.shops (id) on delete set null,
  shop_name text not null default 'Main Showroom',
  requested_quantity integer not null check (requested_quantity > 0),
  reason text not null,
  status public.restock_status not null default 'requested',
  requested_by uuid references public.profiles (id) on delete set null,
  requested_by_name text not null default '',
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_by_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_restock_status on public.restock_requests (status, created_at desc);

-- Configurable company settings & policy notices
create table if not exists public.site_settings (
  id integer primary key default 1 check (id = 1),
  business_name text not null default 'ROZZOR',
  tagline text not null default 'Textile trading, retail and fabric distribution.',
  address_placeholder text not null default '[Business street address pending confirmation]',
  phone_placeholder text not null default '[Business phone number pending confirmation]',
  email_placeholder text not null default '[Business email address pending confirmation]',
  hours_placeholder text not null default '[Operating hours pending confirmation]',
  trade_mode_notice text not null default 'Retail, wholesale, and MOQ policies pending confirmation.',
  shipping_policy_notice text not null default 'Delivery partners and shipping rates pending confirmation.',
  return_policy_notice text not null default 'Return and refund policies pending confirmation.',
  payment_policy_notice text not null default 'No live payment provider connected yet.',
  updated_at timestamptz not null default now()
);

-- Administrative audit trail
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id) on delete set null,
  actor_name text not null,
  action text not null,
  entity_type text not null,
  entity_id text not null default '',
  summary text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists idx_audit_logs_created on public.audit_logs (created_at desc);

-- Triggers for updated_at
do $$
declare tbl text;
begin
  foreach tbl in array array[
    'profiles', 'shops', 'products', 'promotions',
    'ticker_messages', 'hero_banners', 'home_collections',
    'cart_items', 'orders', 'restock_requests', 'site_settings'
  ] loop
    execute format('drop trigger if exists trg_%I_updated_at on public.%I', tbl, tbl);
    execute format(
      'create trigger trg_%I_updated_at before update on public.%I for each row execute function public.set_updated_at()',
      tbl, tbl
    );
  end loop;
end $$;

-- Helper RLS functions (service-role bypasses RLS server-side; browser anon key is locked down)
create or replace function public.current_rozzor_role()
returns public.rozzor_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where auth_user_id = auth.uid() and is_active = true limit 1;
$$;

create or replace function public.has_staff_permission(perm public.staff_permission)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where auth_user_id = auth.uid()
      and is_active = true
      and (
        role in ('ceo', 'manager')
        or (role = 'staff' and perm = any(staff_permissions))
      )
  );
$$;

-- Enable RLS on every table
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.shops enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.promotions enable row level security;
alter table public.ticker_messages enable row level security;
alter table public.hero_banners enable row level security;
alter table public.home_collections enable row level security;
alter table public.cart_items enable row level security;
alter table public.wishlists enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.billing_invoices enable row level security;
alter table public.restock_requests enable row level security;
alter table public.site_settings enable row level security;
alter table public.audit_logs enable row level security;

-- Drop & recreate clean policies (idempotent)
drop policy if exists "Public read categories" on public.categories;
create policy "Public read categories" on public.categories for select using (true);

drop policy if exists "Public read active products" on public.products;
create policy "Public read active products" on public.products for select using (
  status = 'active' or public.current_rozzor_role() in ('ceo', 'manager', 'staff')
);

drop policy if exists "Public read variants" on public.product_variants;
create policy "Public read variants" on public.product_variants for select using (true);

drop policy if exists "Public read approved active promotions" on public.promotions;
create policy "Public read approved active promotions" on public.promotions for select using (
  (is_approved = true and is_active = true) or public.current_rozzor_role() in ('ceo', 'manager')
);

drop policy if exists "Public read active ticker" on public.ticker_messages;
create policy "Public read active ticker" on public.ticker_messages for select using (
  is_active = true or public.current_rozzor_role() in ('ceo', 'manager')
);

drop policy if exists "Public read active banners" on public.hero_banners;
create policy "Public read active banners" on public.hero_banners for select using (
  is_active = true or public.current_rozzor_role() in ('ceo', 'manager')
);

drop policy if exists "Public read active collections" on public.home_collections;
create policy "Public read active collections" on public.home_collections for select using (
  is_active = true or public.current_rozzor_role() in ('ceo', 'manager')
);

drop policy if exists "Public read site settings" on public.site_settings;
create policy "Public read site settings" on public.site_settings for select using (true);

drop policy if exists "CEO manages catalog" on public.products;
create policy "CEO manages catalog" on public.products for all using (public.current_rozzor_role() = 'ceo');

drop policy if exists "CEO manages promotions" on public.promotions;
create policy "CEO manages promotions" on public.promotions for all using (public.current_rozzor_role() = 'ceo');

drop policy if exists "CEO manages ticker" on public.ticker_messages;
create policy "CEO manages ticker" on public.ticker_messages for all using (public.current_rozzor_role() = 'ceo');

drop policy if exists "CEO manages banners" on public.hero_banners;
create policy "CEO manages banners" on public.hero_banners for all using (public.current_rozzor_role() = 'ceo');

drop policy if exists "CEO manages collections" on public.home_collections;
create policy "CEO manages collections" on public.home_collections for all using (public.current_rozzor_role() = 'ceo');

drop policy if exists "CEO manages settings" on public.site_settings;
create policy "CEO manages settings" on public.site_settings for all using (public.current_rozzor_role() = 'ceo');

drop policy if exists "CEO reads audit logs" on public.audit_logs;
create policy "CEO reads audit logs" on public.audit_logs for select using (public.current_rozzor_role() = 'ceo');

drop policy if exists "Users read own profile" on public.profiles;
create policy "Users read own profile" on public.profiles for select using (
  auth_user_id = auth.uid() or public.current_rozzor_role() in ('ceo', 'manager')
);

drop policy if exists "Users own cart" on public.cart_items;
create policy "Users own cart" on public.cart_items for all using (
  user_id in (select id from public.profiles where auth_user_id = auth.uid())
);

drop policy if exists "Users own wishlist" on public.wishlists;
create policy "Users own wishlist" on public.wishlists for all using (
  user_id in (select id from public.profiles where auth_user_id = auth.uid())
);

drop policy if exists "Orders read access" on public.orders;
create policy "Orders read access" on public.orders for select using (
  customer_id in (select id from public.profiles where auth_user_id = auth.uid())
  or public.has_staff_permission('online_ops')
);
