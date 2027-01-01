-- =============================================================================
-- ROZZOR — Migration 0002: Atomic Order Creation & Inventory Safeguard RPC
-- =============================================================================
-- Executes inside a single PostgreSQL transaction:
-- 1. Enforces idempotency_key uniqueness to prevent duplicate orders.
-- 2. Locks product and variant rows (FOR UPDATE) to prevent overselling.
-- 3. Applies ONLY approved, active, date-valid promotions for discount math.
-- 4. Deducts stock atomically and inserts orders + order_items.
-- =============================================================================

create or replace function public.create_rozzor_order(
  p_idempotency_key text,
  p_customer_id uuid,
  p_customer_name text,
  p_customer_email text,
  p_customer_phone text,
  p_shipping_address text,
  p_notes text,
  p_items jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing public.orders%rowtype;
  v_order_id uuid;
  v_order_number text;
  v_subtotal numeric(12, 2) := 0;
  v_discount numeric(12, 2) := 0;
  v_total numeric(12, 2) := 0;
  v_item jsonb;
  v_product public.products%rowtype;
  v_variant public.product_variants%rowtype;
  v_qty integer;
  v_unit_price numeric(12, 2);
  v_line_total numeric(12, 2);
  v_promo_pct numeric(5, 2);
  v_variant_id uuid;
  v_variant_label text;
  v_items_out jsonb := '[]'::jsonb;
begin
  -- 1. Idempotency check
  if p_idempotency_key is not null and length(trim(p_idempotency_key)) > 0 then
    select * into v_existing from public.orders where idempotency_key = trim(p_idempotency_key);
    if found then
      return jsonb_build_object(
        'duplicate', true,
        'order_id', v_existing.id,
        'order_number', v_existing.order_number,
        'subtotal_inr', v_existing.subtotal_inr,
        'discount_inr', v_existing.discount_inr,
        'total_inr', v_existing.total_inr,
        'status', v_existing.status
      );
    end if;
  end if;

  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Cart items are required.';
  end if;

  v_order_number := 'RZR-' || to_char(now(), 'YYMMDD') || '-' || lpad(floor(random() * 9000 + 1000)::text, 4, '0');

  -- 2. Validate & lock inventory line-by-line before inserting order
  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := coalesce((v_item->>'quantity')::integer, 0);
    if v_qty <= 0 or v_qty > 500 then
      raise exception 'Invalid quantity supplied.';
    end if;

    select * into v_product
    from public.products
    where id = (v_item->>'productId')::uuid
      and status = 'active'
    for update;

    if not found then
      raise exception 'One or more products are no longer available.';
    end if;

    v_variant_id := null;
    v_variant_label := 'Standard';
    v_unit_price := v_product.base_price_inr;

    if coalesce(v_item->>'variantId', '') <> '' then
      select * into v_variant
      from public.product_variants
      where id = (v_item->>'variantId')::uuid
        and product_id = v_product.id
      for update;

      if found then
        if v_variant.stock_quantity < v_qty then
          raise exception 'Insufficient stock for % (%). Available: %', v_product.name, v_variant.label, v_variant.stock_quantity;
        end if;
        v_variant_id := v_variant.id;
        v_variant_label := v_variant.label;
        v_unit_price := v_variant.price_inr;
        update public.product_variants
          set stock_quantity = stock_quantity - v_qty
          where id = v_variant.id;
      end if;
    end if;

    if v_product.stock_quantity < v_qty then
      raise exception 'Insufficient stock for %. Available: %', v_product.name, v_product.stock_quantity;
    end if;

    update public.products
      set stock_quantity = stock_quantity - v_qty
      where id = v_product.id;

    -- Apply ONLY approved, active, date-valid promotion
    select coalesce(max(discount_percent), 0) into v_promo_pct
    from public.promotions
    where is_approved = true
      and is_active = true
      and (category_slug is null or category_slug = v_product.category_slug)
      and (starts_at is null or starts_at <= now())
      and (ends_at is null or ends_at >= now());

    v_line_total := v_unit_price * v_qty;
    v_subtotal := v_subtotal + v_line_total;
    if v_promo_pct > 0 then
      v_discount := v_discount + round((v_line_total * v_promo_pct / 100.0)::numeric, 2);
    end if;

    v_items_out := v_items_out || jsonb_build_array(jsonb_build_object(
      'product_id', v_product.id,
      'variant_id', v_variant_id,
      'product_name', v_product.name,
      'variant_label', v_variant_label,
      'unit_price_inr', v_unit_price,
      'quantity', v_qty,
      'line_total_inr', v_line_total
    ));
  end loop;

  v_total := greatest(0, v_subtotal - v_discount);

  -- 3. Insert order header
  insert into public.orders (
    order_number,
    idempotency_key,
    customer_id,
    customer_name,
    customer_email,
    customer_phone,
    shipping_address,
    channel,
    status,
    payment_status,
    subtotal_inr,
    discount_inr,
    total_inr,
    notes,
    is_placeholder
  ) values (
    v_order_number,
    nullif(trim(coalesce(p_idempotency_key, '')), ''),
    p_customer_id,
    trim(p_customer_name),
    lower(trim(p_customer_email)),
    trim(p_customer_phone),
    trim(p_shipping_address),
    'online',
    'pending_confirmation',
    'pending_provider',
    v_subtotal,
    v_discount,
    v_total,
    coalesce(trim(p_notes), ''),
    false
  )
  returning id into v_order_id;

  -- 4. Insert order line items
  insert into public.order_items (
    order_id,
    product_id,
    variant_id,
    product_name,
    variant_label,
    unit_price_inr,
    quantity,
    line_total_inr
  )
  select
    v_order_id,
    (elem->>'product_id')::uuid,
    nullif(elem->>'variant_id', '')::uuid,
    elem->>'product_name',
    elem->>'variant_label',
    (elem->>'unit_price_inr')::numeric,
    (elem->>'quantity')::integer,
    (elem->>'line_total_inr')::numeric
  from jsonb_array_elements(v_items_out) as elem;

  return jsonb_build_object(
    'duplicate', false,
    'order_id', v_order_id,
    'order_number', v_order_number,
    'subtotal_inr', v_subtotal,
    'discount_inr', v_discount,
    'total_inr', v_total,
    'status', 'pending_confirmation'
  );
end;
$$;

revoke all on function public.create_rozzor_order(text, uuid, text, text, text, text, text, jsonb) from public;
grant execute on function public.create_rozzor_order(text, uuid, text, text, text, text, text, jsonb) to service_role;
