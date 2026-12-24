-- Typed address details, a map pin and an "other area" choice
alter table addresses
  add column area text not null default '',
  add column custom_region text not null default '',
  add column custom_district text not null default '',
  add column latitude double precision check (latitude between -90 and 90),
  add column longitude double precision check (longitude between -180 and 180);
alter table districts add column is_other boolean not null default false;

with r as (
  insert into regions (country_id, business_location_id, name)
  select country_id, id, 'Nyingine / Other' from business_locations where is_main
  returning id)
insert into districts (region_id, name, is_other) select id, 'Nyingine / Other', true from r;

insert into store_settings (key, value) values ('about_sw',''),('terms_sw',''),('privacy_policy_sw',''),('admin_url','')
on conflict (key) do nothing;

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

  select jsonb_build_object('recipient',a.recipient_name,'phone',a.phone,'street',a.street,'notes',a.notes,'area',a.area,'latitude',a.latitude,'longitude',a.longitude,
      'district',coalesce(nullif(trim(a.custom_district),''),d.name),'city',c.name,'region',coalesce(nullif(trim(a.custom_region),''),r.name),'country',co.name)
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
