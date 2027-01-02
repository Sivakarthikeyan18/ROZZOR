-- =============================================================================
-- ROZZOR — Migration 0004: Advanced Ecommerce (Admin CRUD, Tracking, Wishlist)
-- =============================================================================
-- Run ONLY inside the dedicated, independent ROZZOR Supabase project.
-- Idempotent migration: safe to run multiple times.
-- =============================================================================

-- 1. Optional direct discounted price on products
alter table public.products
  add column if not exists discount_price_inr numeric(12, 2)
  check (discount_price_inr is null or discount_price_inr >= 0);

create index if not exists idx_products_discount_price
  on public.products (discount_price_inr)
  where status = 'active' and discount_price_inr is not null;

-- 2. Genuine shipment tracking columns on orders (never fabricated)
alter table public.orders
  add column if not exists tracking_carrier text not null default '',
  add column if not exists tracking_number text not null default '',
  add column if not exists tracking_url text not null default '';

create index if not exists idx_orders_created_desc
  on public.orders (created_at desc);

-- 3. Strengthen wishlist uniqueness, indexing & ownership RLS policies
create unique index if not exists idx_wishlists_user_product_unique
  on public.wishlists (user_id, product_id);

create index if not exists idx_wishlists_product
  on public.wishlists (product_id);

drop policy if exists "Users own wishlist" on public.wishlists;
create policy "Users select own wishlist"
  on public.wishlists for select
  using (user_id in (select id from public.profiles where auth_user_id = auth.uid()));

create policy "Users insert own wishlist"
  on public.wishlists for insert
  with check (user_id in (select id from public.profiles where auth_user_id = auth.uid()));

create policy "Users delete own wishlist"
  on public.wishlists for delete
  using (user_id in (select id from public.profiles where auth_user_id = auth.uid()));

-- 4. Strengthen admin/operations RLS policies for variants, orders & audit logs
drop policy if exists "CEO manages variants" on public.product_variants;
create policy "CEO manages variants"
  on public.product_variants for all
  using (public.current_rozzor_role() = 'ceo')
  with check (public.current_rozzor_role() = 'ceo');

drop policy if exists "Staff updates orders" on public.orders;
create policy "Staff updates orders"
  on public.orders for update
  using (public.has_staff_permission('online_ops'))
  with check (public.has_staff_permission('online_ops'));

drop policy if exists "CEO reads order items" on public.order_items;
create policy "Order items read access"
  on public.order_items for select
  using (
    order_id in (
      select id from public.orders
      where customer_id in (select id from public.profiles where auth_user_id = auth.uid())
        or public.has_staff_permission('online_ops')
    )
  );

-- 5. Keep audit_logs strictly append-only by privileged server role / CEO
drop policy if exists "CEO inserts audit logs" on public.audit_logs;
create policy "CEO inserts audit logs"
  on public.audit_logs for insert
  with check (public.current_rozzor_role() = 'ceo');
