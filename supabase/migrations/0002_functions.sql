-- Permissions -------------------------------------------------------------
-- p_location null means "global scope required"; a role with no location applies everywhere.
create or replace function can(p_perm text, p_location uuid default null) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from user_roles r join profiles p on p.id = r.user_id
    where r.user_id = auth.uid() and p.is_active
      and (r.business_location_id is null or r.business_location_id = p_location)
      and case r.role
        when 'super_admin' then true
        when 'administrator' then p_perm <> 'roles'
        when 'store_manager' then p_perm in ('catalog','inventory','orders','marketing','reports','customers')
        when 'inventory_manager' then p_perm in ('catalog','inventory')
        when 'order_manager' then p_perm in ('orders','customers')
        else false end)
$$;
-- True if the caller holds the permission in at least one location
create or replace function can_any(p_perm text) returns boolean
language sql stable security definer set search_path = public as $$
  select can(p_perm) or exists (select 1 from user_roles r where r.user_id = auth.uid()
    and r.business_location_id is not null and can(p_perm, r.business_location_id))
$$;
create or replace function my_access() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'roles', coalesce((select jsonb_agg(jsonb_build_object('role',role,'location',business_location_id)) from user_roles where user_id = auth.uid()), '[]'),
    'permissions', (select coalesce(jsonb_agg(p), '[]') from unnest(array['catalog','inventory','orders','customers','marketing','locations','settings','reports','roles']) p where can_any(p)),
    'global', (select coalesce(jsonb_agg(p), '[]') from unnest(array['catalog','inventory','orders','customers','marketing','locations','settings','reports','roles']) p where can(p)))
$$;

-- New accounts --------------------------------------------------------------
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, email, full_name, phone)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name',''), new.raw_user_meta_data->>'phone');
  insert into user_roles (user_id, role) values (new.id, 'customer');
  insert into carts (user_id) values (new.id);
  insert into wishlists (user_id) values (new.id);
  insert into notifications (user_id, type, title, body)
  values (new.id, 'registration', 'Welcome', 'Your account has been created.');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

create or replace function touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger t_products before update on products for each row execute function touch_updated_at();
create trigger t_orders before update on orders for each row execute function touch_updated_at();

create or replace function default_variant() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into product_variants (product_id, sku) values (new.id, new.sku);
  return new;
end $$;
create trigger t_default_variant after insert on products for each row execute function default_variant();

-- Pricing -------------------------------------------------------------------
create or replace function convert_amount(p_amount numeric, p_from text, p_to text) returns numeric
language sql stable security definer set search_path = public as $$
  select round(case when p_from = p_to then p_amount else p_amount * coalesce(
      (select rate from exchange_rates where base_code = p_from and quote_code = p_to and effective_at <= now() order by effective_at desc limit 1),
      (select 1/rate from exchange_rates where base_code = p_to and quote_code = p_from and effective_at <= now() order by effective_at desc limit 1)
    ) end, (select decimals from currencies where code = p_to))
$$;

-- Price of one unit of a product in a market. NULL price = no rate configured, so not sellable.
create or replace function product_price(p_product uuid, p_location uuid)
returns table (regular numeric, final numeric, currency text, flash_ends timestamptz)
language sql stable security definer set search_path = public as $$
  with l as (select currency_code from business_locations where id = p_location),
  b as (
    select coalesce(o.price, convert_amount(p.price, p.currency_code, l.currency_code)) as regular,
           case when o.product_id is not null then o.discount_price
                else convert_amount(p.discount_price, p.currency_code, l.currency_code) end as disc,
           l.currency_code
    from products p cross join l
    left join product_prices o on o.product_id = p.id and o.business_location_id = p_location
    where p.id = p_product),
  f as (select discount_percent, ends_at from flash_sales
        where product_id = p_product and is_active and now() >= starts_at and now() < ends_at
        order by discount_percent desc limit 1)
  select b.regular,
         least(coalesce(b.disc, b.regular),
               coalesce(round(b.regular * (100 - f.discount_percent) / 100, c.decimals), b.regular)),
         b.currency_code, f.ends_at
  from b join currencies c on c.code = b.currency_code left join f on true
$$;

-- Catalogue -------------------------------------------------------------------
create or replace function list_products(
  p_location uuid, p_search text default null, p_category uuid default null, p_subcategory uuid default null,
  p_brand text default null, p_min numeric default null, p_max numeric default null,
  p_in_stock boolean default false, p_flag text default null, p_ids uuid[] default null,
  p_sort text default 'newest', p_limit int default 20, p_offset int default 0)
returns table (id uuid, name text, brand text, category_id uuid, regular_price numeric, price numeric, currency text,
  image_url text, stock bigint, rating numeric, review_count bigint, flash_ends timestamptz, is_new boolean)
language sql stable security definer set search_path = public as $$
  select * from (
    select p.id, p.name, p.brand, p.category_id, pr.regular, pr.final, pr.currency,
      (select url from product_images i where i.product_id = p.id order by sort limit 1),
      coalesce((select sum(li.quantity) from product_variants v join location_inventory li on li.variant_id = v.id
                where v.product_id = p.id and v.is_active and li.business_location_id = p_location), 0) as stock,
      (select round(avg(r.rating),1) from reviews r where r.product_id = p.id and not r.is_hidden) as rating,
      (select count(*) from reviews r where r.product_id = p.id and not r.is_hidden),
      pr.flash_ends, p.is_new_arrival
    from products p
    join categories c on c.id = p.category_id and c.is_active
    cross join lateral product_price(p.id, p_location) pr
    where not p.is_deleted and p.is_available and pr.final is not null
      -- a product is offered in a market once stock has been recorded there
      and exists (select 1 from product_variants v join location_inventory li on li.variant_id = v.id
                  where v.product_id = p.id and li.business_location_id = p_location)
      and (p_search is null or position(lower(p_search) in lower(p.name||' '||p.brand||' '||p.description||' '||p.sku)) > 0)
      and (p_category is null or p.category_id = p_category)
      and (p_subcategory is null or p.subcategory_id = p_subcategory)
      and (p_brand is null or lower(p.brand) = lower(p_brand))
      and (p_ids is null or p.id = any(p_ids))
      and (p_flag is null
        or (p_flag = 'featured' and p.is_featured)
        or (p_flag = 'new' and p.is_new_arrival)
        or (p_flag = 'offers' and pr.final < pr.regular)
        or (p_flag = 'flash' and pr.flash_ends is not null)
        or (p_flag = 'bestselling' and exists (select 1 from order_items oi join orders o on o.id = oi.order_id
              where oi.product_id = p.id and o.status not in ('cancelled','refunded'))))
    order by p.created_at desc
  ) q (id,name,brand,category_id,regular,final,currency,image_url,stock,rating,review_count,flash_ends,is_new)
  where (p_min is null or q.final >= p_min) and (p_max is null or q.final <= p_max)
    and (not p_in_stock or q.stock > 0)
  order by
    case when p_sort = 'price_asc' then q.final end asc,
    case when p_sort = 'price_desc' then q.final end desc,
    case when p_sort = 'rating' then q.rating end desc nulls last,
    case when p_flag = 'bestselling' then (select sum(oi.quantity) from order_items oi join orders o on o.id = oi.order_id
      where oi.product_id = q.id and o.status not in ('cancelled','refunded')) end desc,
    (select created_at from products where products.id = q.id) desc, q.id
  limit least(greatest(p_limit,1),50) offset greatest(p_offset,0)
$$;

create or replace function get_product(p_id uuid, p_location uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select to_jsonb(p) - 'is_deleted' || jsonb_build_object(
    'regular_price', pr.regular, 'final_price', pr.final, 'currency', pr.currency, 'flash_ends', pr.flash_ends,
    'images', coalesce((select jsonb_agg(url order by sort) from product_images where product_id = p.id), '[]'),
    'variants', coalesce((select jsonb_agg(jsonb_build_object('id',v.id,'sku',v.sku,'size',v.size,'colour',v.colour,
        'material',v.material,'ram',v.ram,'storage',v.storage,
        'price', pr.final + convert_amount(v.price_adjustment, p.currency_code, pr.currency),
        'stock', coalesce(li.quantity,0)) order by v.sku)
      from product_variants v left join location_inventory li on li.variant_id = v.id and li.business_location_id = p_location
      where v.product_id = p.id and v.is_active), '[]'))
  from products p cross join lateral product_price(p.id, p_location) pr
  where p.id = p_id and not p.is_deleted and p.is_available
$$;

-- Cart ------------------------------------------------------------------------
create or replace function set_cart_item(p_variant uuid, p_quantity int) returns void
language plpgsql security definer set search_path = public as $$
declare v_cart uuid;
begin
  select id into v_cart from carts where user_id = auth.uid();
  if v_cart is null then raise exception 'Please sign in'; end if;
  if p_quantity <= 0 then delete from cart_items where cart_id = v_cart and variant_id = p_variant; return; end if;
  if p_quantity > 99 then raise exception 'Maximum quantity is 99'; end if;
  if not exists (select 1 from product_variants v join products p on p.id = v.product_id
     where v.id = p_variant and v.is_active and p.is_available and not p.is_deleted) then
    raise exception 'This product is no longer available'; end if;
  insert into cart_items values (v_cart, p_variant, p_quantity)
  on conflict (cart_id, variant_id) do update set quantity = excluded.quantity;
end $$;

-- Single source of truth for totals: used by the cart, checkout and place_order.
create or replace function quote_cart(p_location uuid, p_district uuid default null, p_method uuid default null, p_coupon text default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_lines jsonb; v_sub numeric; v_saving numeric; v_problems text[] := '{}';
  v_currency text; v_dec int; v_coupon coupons; v_discount numeric := 0; v_coupon_error text;
  v_zone delivery_zones; v_rate delivery_rates; v_fee numeric; v_options jsonb := '[]';
  d districts; v_min numeric;
begin
  if auth.uid() is null then raise exception 'Please sign in'; end if;
  select l.currency_code, c.decimals into v_currency, v_dec
    from business_locations l join currencies c on c.code = l.currency_code
    where l.id = p_location and l.is_active;
  if v_currency is null then raise exception 'This market is not available'; end if;

  select coalesce(jsonb_agg(x order by x.created_at), '[]'), coalesce(sum(x.line_total),0),
         coalesce(sum((x.regular_price - x.unit_price) * x.quantity),0)
  into v_lines, v_sub, v_saving
  from (
    select ci.created_at, v.id as variant_id, p.id as product_id, p.name, v.sku,
      trim(both ' /' from concat_ws(' / ', nullif(v.size,''), nullif(v.colour,''), nullif(v.material,''), nullif(v.ram,''), nullif(v.storage,''))) as variant_label,
      (select url from product_images i where i.product_id = p.id order by sort limit 1) as image_url,
      ci.quantity, coalesce(li.quantity,0) as stock,
      (v.is_active and p.is_available and not p.is_deleted and li.variant_id is not null and pr.final is not null) as available,
      pr.final + convert_amount(v.price_adjustment, p.currency_code, v_currency) as unit_price,
      pr.regular + convert_amount(v.price_adjustment, p.currency_code, v_currency) as regular_price,
      (pr.final + convert_amount(v.price_adjustment, p.currency_code, v_currency)) * ci.quantity as line_total
    from carts c join cart_items ci on ci.cart_id = c.id
    join product_variants v on v.id = ci.variant_id join products p on p.id = v.product_id
    cross join lateral product_price(p.id, p_location) pr
    left join location_inventory li on li.variant_id = v.id and li.business_location_id = p_location
    where c.user_id = auth.uid()
  ) x;

  if jsonb_array_length(v_lines) = 0 then v_problems := v_problems || 'Your cart is empty'::text; end if;
  select v_problems || coalesce(array_agg(
      case when not (e->>'available')::boolean then (e->>'name') || ' is not available in this location'
           else 'Only ' || (e->>'stock') || ' of ' || (e->>'name') || ' left' end), '{}')
    into v_problems from jsonb_array_elements(v_lines) e
    where not (e->>'available')::boolean or (e->>'quantity')::int > (e->>'stock')::int;

  if nullif(trim(p_coupon),'') is not null then
    select * into v_coupon from coupons where code = upper(trim(p_coupon)) and is_active
      and now() >= starts_at and (ends_at is null or now() < ends_at);
    if v_coupon.id is null then v_coupon_error := 'Coupon is not valid';
    elsif v_coupon.max_uses is not null and (select count(*) from orders where coupon_id = v_coupon.id and status <> 'cancelled') >= v_coupon.max_uses
      then v_coupon_error := 'Coupon has been fully used';
    elsif (select count(*) from orders where coupon_id = v_coupon.id and user_id = auth.uid() and status <> 'cancelled') >= v_coupon.per_user_limit
      then v_coupon_error := 'You have already used this coupon';
    else
      v_min := convert_amount(v_coupon.min_subtotal, coalesce(v_coupon.currency_code, v_currency), v_currency);
      if v_sub < v_min then v_coupon_error := 'Order is below the coupon minimum';
      elsif v_coupon.percent_off is not null then v_discount := round(v_sub * v_coupon.percent_off / 100, v_dec);
      else v_discount := least(convert_amount(v_coupon.amount_off, v_coupon.currency_code, v_currency), v_sub);
      end if;
      if v_discount is null then v_discount := 0; v_coupon_error := 'Coupon cannot be used in this currency'; end if;
    end if;
    if v_coupon_error is not null then v_coupon.id := null; v_problems := v_problems || v_coupon_error; end if;
  end if;

  if p_district is not null then
    select dd.* into d from districts dd join regions r on r.id = dd.region_id join countries co on co.id = r.country_id
      where dd.id = p_district and dd.is_active and r.is_active and co.is_active and r.business_location_id = p_location;
    if d.id is null then v_problems := v_problems || 'We do not deliver to this address from the selected market'::text;
    else
      -- most specific zone wins
      select * into v_zone from delivery_zones z where z.business_location_id = p_location and z.is_active
        and (z.district_id is null or z.district_id = d.id)
        and (z.city_id is null or z.city_id = d.city_id)
        and (z.region_id is null or z.region_id = d.region_id)
        order by (z.district_id is not null) desc, (z.city_id is not null) desc, (z.region_id is not null) desc limit 1;
    end if;
    select coalesce(jsonb_agg(jsonb_build_object('method_id',m.id,'name',m.name,'description',m.description,
        'fee', case when r.free_over is not null and v_sub - v_discount >= r.free_over then 0 else r.fee end,
        'min_days',r.min_days,'max_days',r.max_days) order by r.fee), '[]')
      into v_options from delivery_rates r join delivery_methods m on m.id = r.method_id and m.is_active
      where r.zone_id = v_zone.id and r.is_active;
    if p_method is not null then
      select (o->>'fee')::numeric into v_fee from jsonb_array_elements(v_options) o where (o->>'method_id')::uuid = p_method;
      if v_fee is null then v_problems := v_problems || 'That delivery method is not available for this address'::text; end if;
    end if;
  end if;

  return jsonb_build_object('currency', v_currency, 'lines', v_lines, 'subtotal', v_sub, 'savings', v_saving,
    'discount', v_discount, 'coupon_id', v_coupon.id, 'delivery_fee', v_fee,
    'total', v_sub - v_discount + coalesce(v_fee,0), 'delivery_options', v_options, 'problems', to_jsonb(v_problems));
end $$;

-- Orders ------------------------------------------------------------------------
create or replace function move_stock(p_variant uuid, p_location uuid, p_change int, p_reason text, p_order uuid default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into location_inventory (variant_id, business_location_id, quantity) values (p_variant, p_location, 0)
    on conflict do nothing;
  update location_inventory set quantity = quantity + p_change, updated_at = now()
    where variant_id = p_variant and business_location_id = p_location;
  insert into inventory (variant_id, business_location_id, change, reason, order_id, actor_id)
    values (p_variant, p_location, p_change, p_reason, p_order, auth.uid());
end $$;

create or replace function adjust_stock(p_variant uuid, p_location uuid, p_change int, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not can('inventory', p_location) then raise exception 'Not permitted'; end if;
  if coalesce(trim(p_reason),'') = '' then raise exception 'A reason is required'; end if;
  if p_change < 0 and coalesce((select quantity from location_inventory where variant_id = p_variant and business_location_id = p_location),0) + p_change < 0 then
    raise exception 'Stock cannot go below zero'; end if;
  perform move_stock(p_variant, p_location, p_change, p_reason);
end $$;

create or replace function place_order(p_location uuid, p_address uuid, p_method uuid, p_payment uuid,
  p_coupon text, p_expected_total numeric, p_key uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); q jsonb; a addresses; pm payment_methods; v_order uuid; line jsonb;
  opt jsonb; v_ship jsonb;
begin
  if v_uid is null then raise exception 'Please sign in'; end if;
  if not (select is_active from profiles where id = v_uid) then raise exception 'This account is disabled'; end if;
  -- serialise checkouts per customer, then return the existing order for a repeated request
  perform 1 from carts where user_id = v_uid for update;
  select id into v_order from orders where user_id = v_uid and idempotency_key = p_key;
  if v_order is not null then return v_order; end if;

  select * into a from addresses where id = p_address and user_id = v_uid;
  if a.id is null then raise exception 'Delivery address not found'; end if;
  select * into pm from payment_methods where id = p_payment and business_location_id = p_location and is_enabled;
  if pm.id is null then raise exception 'Payment method is not available'; end if;
  if nullif(trim(p_coupon),'') is not null then
    perform 1 from coupons where code = upper(trim(p_coupon)) for update;
  end if;
  -- lock stock rows in a fixed order to prevent overselling and deadlocks
  perform 1 from location_inventory li join cart_items ci on ci.variant_id = li.variant_id
    join carts c on c.id = ci.cart_id
    where c.user_id = v_uid and li.business_location_id = p_location
    order by li.variant_id for update of li;

  q := quote_cart(p_location, a.district_id, p_method, p_coupon);
  if jsonb_array_length(q->'problems') > 0 then raise exception '%', q->'problems'->>0; end if;
  if (q->>'total')::numeric is distinct from p_expected_total then
    raise exception 'Prices have changed. Please review your order.'; end if;
  select o into opt from jsonb_array_elements(q->'delivery_options') o where (o->>'method_id')::uuid = p_method;
  if opt is null then raise exception 'Choose a delivery method'; end if;

  select jsonb_build_object('recipient',a.recipient_name,'phone',a.phone,'street',a.street,'notes',a.notes,
      'district',d.name,'city',c.name,'region',r.name,'country',co.name)
    into v_ship from districts d join regions r on r.id = d.region_id join countries co on co.id = r.country_id
    left join cities c on c.id = d.city_id where d.id = a.district_id;

  insert into orders (user_id, business_location_id, currency_code, subtotal, discount, delivery_fee, total, coupon_id,
    delivery_method_id, delivery_method_name, payment_method_id, payment_kind, customer_name, customer_phone,
    shipping_address, estimated_min, estimated_max, idempotency_key)
  values (v_uid, p_location, q->>'currency', (q->>'subtotal')::numeric, (q->>'discount')::numeric,
    (q->>'delivery_fee')::numeric, (q->>'total')::numeric, (q->>'coupon_id')::uuid, p_method, opt->>'name',
    pm.id, pm.kind, a.recipient_name, a.phone, v_ship,
    current_date + (opt->>'min_days')::int, current_date + (opt->>'max_days')::int, p_key)
  returning id into v_order;

  for line in select * from jsonb_array_elements(q->'lines') loop
    insert into order_items (order_id, product_id, variant_id, product_name, variant_label, sku, unit_price, quantity, line_total)
    values (v_order, (line->>'product_id')::uuid, (line->>'variant_id')::uuid, line->>'name', line->>'variant_label',
      line->>'sku', (line->>'unit_price')::numeric, (line->>'quantity')::int, (line->>'line_total')::numeric);
    perform move_stock((line->>'variant_id')::uuid, p_location, -(line->>'quantity')::int, 'sale', v_order);
  end loop;

  insert into payments (order_id, amount, currency_code, kind) values (v_order, (q->>'total')::numeric, q->>'currency', pm.kind);
  insert into order_events (order_id, status, actor_id) values (v_order, 'pending', v_uid);
  delete from cart_items where cart_id = (select id from carts where user_id = v_uid);
  insert into notifications (user_id, type, title, body, order_id)
  select v_uid, 'order', 'Order received', 'Order #' || order_no || ' was placed and is awaiting confirmation.', id
    from orders where id = v_order;
  return v_order;
end $$;

-- internal: apply a status change (no permission checks; never granted to clients)
create or replace function apply_status(p_order uuid, p_status order_status, p_note text) returns void
language plpgsql security definer set search_path = public as $$
declare o orders; it record;
begin
  update orders set status = p_status where id = p_order returning * into o;
  insert into order_events (order_id, status, note, actor_id) values (p_order, p_status, coalesce(p_note,''), auth.uid());
  -- goods that never left the store go back into stock
  if p_status = 'cancelled' then
    for it in select variant_id, quantity from order_items where order_id = p_order loop
      perform move_stock(it.variant_id, o.business_location_id, it.quantity, 'order cancelled', p_order);
    end loop;
  end if;
  insert into notifications (user_id, type, title, body, order_id)
  values (o.user_id, 'order', 'Order ' || replace(p_status::text,'_',' '),
    'Order #' || o.order_no || ' is now ' || replace(p_status::text,'_',' ') || '.', o.id);
end $$;

create or replace function update_order_status(p_order uuid, p_status order_status, p_note text default '')
returns void language plpgsql security definer set search_path = public as $$
declare o orders; v_staff boolean; allowed order_status[];
begin
  select * into o from orders where id = p_order for update;
  if o.id is null then raise exception 'Order not found'; end if;
  v_staff := can('orders', o.business_location_id);
  if not v_staff and not coalesce(o.delivery_user_id = auth.uid() and p_status in ('out_for_delivery','delivered')
       and exists (select 1 from user_roles where user_id = auth.uid() and role = 'delivery'), false) then
    raise exception 'Not permitted'; end if;
  allowed := case o.status
    when 'pending' then array['confirmed','cancelled']
    when 'confirmed' then array['processing','cancelled']
    when 'processing' then array['shipped','cancelled']
    when 'shipped' then array['out_for_delivery']
    when 'out_for_delivery' then array['delivered']
    else array[]::text[] end::order_status[];
  if not p_status = any(allowed) then raise exception 'Cannot change % to %', o.status, p_status; end if;
  if p_status in ('processing','shipped','out_for_delivery','delivered') and o.payment_kind <> 'cash_on_delivery' and o.payment_status <> 'paid' then
    raise exception 'Payment has not been verified'; end if;
  if p_status = 'delivered' and o.payment_kind = 'cash_on_delivery' and o.payment_status <> 'paid' then
    raise exception 'Record the cash collected before marking as delivered'; end if;
  if p_status = 'delivered' then update orders set delivery_note = p_note where id = p_order; end if;
  perform apply_status(p_order, p_status, p_note);
end $$;

create or replace function cancel_order(p_order uuid, p_reason text) returns text
language plpgsql security definer set search_path = public as $$
declare o orders;
begin
  select * into o from orders where id = p_order and user_id = auth.uid() for update;
  if o.id is null then raise exception 'Order not found'; end if;
  if o.status in ('delivered','cancelled','refunded') then raise exception 'This order can no longer be cancelled'; end if;
  update orders set cancel_requested_at = now(), cancel_reason = left(p_reason,500) where id = p_order;
  -- policy: unpaid orders still pending are cancelled at once; anything else needs staff review
  if o.status = 'pending' and o.payment_status in ('unpaid','failed') then
    perform apply_status(p_order, 'cancelled', p_reason); return 'cancelled';
  end if;
  return 'requested';
end $$;

-- Payments ----------------------------------------------------------------------
create or replace function submit_payment_reference(p_order uuid, p_reference text) returns void
language plpgsql security definer set search_path = public as $$
declare pay payments; o orders;
begin
  select * into o from orders where id = p_order and user_id = auth.uid() for update;
  if o.id is null then raise exception 'Order not found'; end if;
  if o.status in ('cancelled','refunded') then raise exception 'Order is closed'; end if;
  if o.payment_kind not in ('bank_transfer','mobile_money') then raise exception 'No reference needed for this method'; end if;
  if length(trim(p_reference)) not between 4 and 60 then raise exception 'Enter the transaction reference from your receipt'; end if;
  select * into pay from payments where order_id = p_order for update;
  if pay.status = 'paid' then raise exception 'Already paid'; end if;
  update payments set status = 'submitted', customer_reference = trim(p_reference) where id = pay.id;
  update orders set payment_status = 'submitted' where id = p_order;
  insert into transactions (payment_id, type, amount, reference, actor_id) values (pay.id, 'submitted', pay.amount, trim(p_reference), auth.uid());
end $$;

-- A person with permission confirms money actually arrived (statement / cash in hand).
create or replace function record_payment(p_order uuid, p_received boolean, p_reference text) returns void
language plpgsql security definer set search_path = public as $$
declare pay payments; o orders; v_staff boolean;
begin
  select * into o from orders where id = p_order for update;
  if o.id is null then raise exception 'Order not found'; end if;
  v_staff := can('orders', o.business_location_id);
  if not v_staff and not coalesce(o.delivery_user_id = auth.uid() and o.payment_kind = 'cash_on_delivery'
       and o.status = 'out_for_delivery' and p_received
       and exists (select 1 from user_roles where user_id = auth.uid() and role = 'delivery'), false) then
    raise exception 'Not permitted'; end if;
  if o.status in ('cancelled','refunded') then raise exception 'Order is closed'; end if;
  select * into pay from payments where order_id = p_order for update;
  if pay.status = 'paid' then raise exception 'Already paid'; end if;
  if p_received and o.payment_kind <> 'cash_on_delivery' and coalesce(trim(p_reference),'') = '' then
    raise exception 'A transaction reference is required'; end if;
  update payments set status = case when p_received then 'paid' else 'failed' end::payment_status,
    verified_by = auth.uid(), verified_at = now() where id = pay.id;
  update orders set payment_status = case when p_received then 'paid' else 'failed' end::payment_status where id = p_order;
  insert into transactions (payment_id, type, amount, reference, actor_id)
  values (pay.id, case when not p_received then 'rejected' when o.payment_kind = 'cash_on_delivery' then 'cash_collected' else 'verified' end,
    pay.amount, coalesce(p_reference,''), auth.uid());
  insert into notifications (user_id, type, title, body, order_id) values (o.user_id, 'payment',
    case when p_received then 'Payment confirmed' else 'Payment not confirmed' end,
    case when p_received then 'We received payment for order #' || o.order_no || '.'
         else 'We could not verify payment for order #' || o.order_no || '. Please check the reference.' end, o.id);
end $$;

-- Records a refund already paid out to the customer through the bank / mobile money provider.
create or replace function record_refund(p_order uuid, p_reference text) returns void
language plpgsql security definer set search_path = public as $$
declare o orders; pay payments;
begin
  select * into o from orders where id = p_order for update;
  if o.id is null or not can('orders', o.business_location_id) then raise exception 'Not permitted'; end if;
  if o.payment_status <> 'paid' or o.status not in ('cancelled','delivered') then
    raise exception 'Only paid orders that are cancelled or delivered can be refunded'; end if;
  if coalesce(trim(p_reference),'') = '' then raise exception 'A refund reference is required'; end if;
  select * into pay from payments where order_id = p_order;
  update payments set status = 'refunded' where id = pay.id;
  update orders set payment_status = 'refunded' where id = p_order;
  insert into transactions (payment_id, type, amount, reference, actor_id) values (pay.id, 'refund', pay.amount, trim(p_reference), auth.uid());
  perform apply_status(p_order, 'refunded', 'Refund ' || trim(p_reference));
end $$;

create or replace function assign_delivery(p_order uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare o orders;
begin
  select * into o from orders where id = p_order;
  if o.id is null or not can('orders', o.business_location_id) then raise exception 'Not permitted'; end if;
  if p_user is not null and not exists (select 1 from user_roles where user_id = p_user and role = 'delivery'
      and (business_location_id is null or business_location_id = o.business_location_id)) then
    raise exception 'That person is not delivery staff for this location'; end if;
  update orders set delivery_user_id = p_user where id = p_order;
end $$;

create or replace function list_delivery_staff(p_location uuid) returns table (id uuid, full_name text)
language sql stable security definer set search_path = public as $$
  select distinct p.id, coalesce(nullif(p.full_name,''), p.email) from profiles p join user_roles r on r.user_id = p.id
  where can('orders', p_location) and r.role = 'delivery' and (r.business_location_id is null or r.business_location_id = p_location)
$$;

-- Reviews: verified purchases only
create or replace function submit_review(p_product uuid, p_rating int, p_comment text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from orders o join order_items i on i.order_id = o.id
      where o.user_id = auth.uid() and i.product_id = p_product and o.status = 'delivered') then
    raise exception 'You can review a product after it has been delivered to you'; end if;
  insert into reviews (product_id, user_id, author_name, rating, comment)
  select p_product, auth.uid(), coalesce(nullif(split_part(full_name,' ',1),''),'Customer'), p_rating, coalesce(p_comment,'')
    from profiles where id = auth.uid()
  on conflict (product_id, user_id) do update set rating = excluded.rating, comment = excluded.comment;
end $$;

-- Marketing / admin --------------------------------------------------------------
create or replace function send_promotion(p_title text, p_body text, p_type text default 'promotion') returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not can('marketing') then raise exception 'Not permitted'; end if;
  if p_type not in ('promotion','new_product') then raise exception 'Invalid type'; end if;
  insert into notifications (user_id, type, title, body)
  select id, p_type, left(p_title,100), left(p_body,500) from profiles where promo_opt_in and is_active;
  get diagnostics n = row_count; return n;
end $$;

create or replace function set_main_location(p_location uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not can('locations') then raise exception 'Not permitted'; end if;
  if not exists (select 1 from business_locations where id = p_location and is_active) then raise exception 'Location not active'; end if;
  update business_locations set is_main = false where is_main;
  update business_locations set is_main = true where id = p_location;
end $$;

create or replace function set_account_active(p_user uuid, p_active boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  -- disabling accounts is global; staff accounts can only be changed by a super administrator
  if not can('customers') then raise exception 'Not permitted'; end if;
  if p_user = auth.uid() then raise exception 'You cannot disable your own account'; end if;
  if exists (select 1 from user_roles where user_id = p_user and role <> 'customer') and not can('roles') then
    raise exception 'Not permitted'; end if;
  update profiles set is_active = p_active where id = p_user;
end $$;

create or replace function grant_role(p_email text, p_role app_role, p_location uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  if not can('roles') then raise exception 'Not permitted'; end if;
  select id into v from profiles where lower(email) = lower(trim(p_email));
  if v is null then raise exception 'No account with that email. Ask them to register first.'; end if;
  insert into user_roles (user_id, role, business_location_id) values (v, p_role, p_location) on conflict do nothing;
end $$;
create or replace function revoke_role(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not can('roles') then raise exception 'Not permitted'; end if;
  if exists (select 1 from user_roles where id = p_id and role = 'super_admin')
     and (select count(*) from user_roles where role = 'super_admin') <= 1 then
    raise exception 'At least one super administrator is required'; end if;
  delete from user_roles where id = p_id;
end $$;

-- Reports: revenue counts money actually received
create or replace function report_sales(p_from date, p_to date, p_grain text default 'day', p_location uuid default null)
returns table (period date, location text, currency text, orders bigint, items bigint, sales numeric, revenue numeric)
language sql stable security definer set search_path = public as $$
  select date_trunc(case when p_grain in ('day','week','month','year') then p_grain else 'day' end, o.created_at at time zone 'Africa/Dar_es_Salaam')::date,
    l.name, o.currency_code, count(*),
    coalesce(sum((select sum(quantity) from order_items i where i.order_id = o.id)),0)::bigint,
    sum(o.total), coalesce(sum(o.total) filter (where o.payment_status = 'paid'),0)
  from orders o join business_locations l on l.id = o.business_location_id
  where can('reports', o.business_location_id) and (p_location is null or o.business_location_id = p_location)
    and o.status not in ('cancelled','refunded')
    and (o.created_at at time zone 'Africa/Dar_es_Salaam')::date between p_from and p_to
  group by 1,2,3 order by 1 desc,2
$$;
create or replace function report_best_sellers(p_from date, p_to date, p_location uuid default null)
returns table (product text, sku text, currency text, quantity bigint, sales numeric)
language sql stable security definer set search_path = public as $$
  select i.product_name, p.sku, o.currency_code, sum(i.quantity)::bigint, sum(i.line_total)
  from order_items i join orders o on o.id = i.order_id join products p on p.id = i.product_id
  where can('reports', o.business_location_id) and (p_location is null or o.business_location_id = p_location)
    and o.status not in ('cancelled','refunded') and (o.created_at at time zone 'Africa/Dar_es_Salaam')::date between p_from and p_to
  group by 1,2,3 order by 4 desc limit 50
$$;
create or replace function report_customers()
returns table (name text, email text, phone text, joined date, orders bigint, currency text, spent numeric)
language sql stable security definer set search_path = public as $$
  select p.full_name, p.email, p.phone, p.created_at::date, count(o.id), o.currency_code,
    coalesce(sum(o.total) filter (where o.payment_status = 'paid'),0)
  from profiles p left join orders o on o.user_id = p.id and o.status not in ('cancelled','refunded')
  where can('reports') group by p.id, o.currency_code order by 7 desc
$$;
create or replace function dashboard_stats() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not (can_any('reports') or can_any('orders') or can_any('inventory')) then raise exception 'Not permitted'; end if;
  return jsonb_build_object(
    'revenue', coalesce((select jsonb_object_agg(currency_code, t) from (select currency_code, sum(total) t from orders
        where payment_status = 'paid' and status not in ('cancelled','refunded') and can('reports', business_location_id) group by 1) x), '{}'),
    'sales', coalesce((select jsonb_object_agg(currency_code, t) from (select currency_code, sum(total) t from orders
        where status not in ('cancelled','refunded') and can('reports', business_location_id) group by 1) x), '{}'),
    'orders', (select count(*) from orders where can('orders', business_location_id) or can('reports', business_location_id)),
    'pending', (select count(*) from orders where status = 'pending' and can('orders', business_location_id)),
    'customers', (select count(*) from profiles where can_any('customers')),
    'products', (select count(*) from products where not is_deleted),
    'low_stock', (select count(*) from location_inventory li join product_variants v on v.id = li.variant_id
        join products p on p.id = v.product_id
        where not p.is_deleted and v.is_active and li.quantity <= li.low_stock_threshold and can('inventory', li.business_location_id)));
end $$;
