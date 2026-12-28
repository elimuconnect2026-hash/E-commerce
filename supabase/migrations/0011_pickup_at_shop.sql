-- "Pick up at the shop": a method that needs no delivery address and has no fee.
insert into delivery_methods (name, description, requires_address)
values ('Nitachukua dukani (Pickup)', 'Hakuna gharama ya usafirishaji. Utakuja kuchukua mzigo wako dukani.', false)
on conflict (name) do nothing;

do $mig$
declare src text;
begin
  -- quote_cart: offer pick-up whatever the district, always free
  src := pg_get_functiondef('quote_cart(uuid,uuid,uuid,text)'::regprocedure);
  src := replace(src, $a$if d.id is null then v_problems$a$,
    $b$if d.id is null and not exists (select 1 from delivery_methods where id = p_method and not requires_address) then v_problems$b$);
  src := replace(src, $a$'min_days',r.min_days,'max_days',r.max_days) order by r.fee), '[]')$a$,
    $b$'min_days',r.min_days,'max_days',r.max_days,'pickup',false) order by r.fee), '[]')$b$);
  src := replace(src, $a$join delivery_methods m on m.id = r.method_id and m.is_active
      where$a$, $b$join delivery_methods m on m.id = r.method_id and m.is_active and m.requires_address
      where$b$);
  src := replace(src, $a$    if p_method is not null then
      select (o->>'fee')::numeric$a$, $b$  end if;
  v_options := v_options || coalesce((select jsonb_agg(jsonb_build_object('method_id',m.id,'name',m.name,'description',m.description,
      'fee',0,'min_days',0,'max_days',0,'pickup',true) order by m.name) from delivery_methods m where m.is_active and not m.requires_address), '[]');
  if p_district is not null or exists (select 1 from delivery_methods where id = p_method and not requires_address) then
    if p_method is not null then
      select (o->>'fee')::numeric$b$);
  execute src;

  -- place_order: no address needed when the customer collects the goods
  src := pg_get_functiondef('place_order(uuid,uuid,uuid,uuid,text,numeric,uuid)'::regprocedure);
  src := replace(src, $a$opt jsonb; v_ship jsonb;$a$, $b$opt jsonb; v_ship jsonb; v_pickup boolean;$b$);
  src := replace(src, $a$if a.id is null then raise exception 'Delivery address not found'; end if;$a$,
    $b$v_pickup := exists (select 1 from delivery_methods where id = p_method and is_active and not requires_address);
  if v_pickup then a := null;
  elsif a.id is null then raise exception 'Delivery address not found'; end if;$b$);
  src := replace(src, $a$  insert into orders (user_id$a$, $b$  if v_pickup then
    select jsonb_build_object('pickup', true, 'recipient', coalesce(full_name,''), 'phone', coalesce(phone,''),
        'street', coalesce((select value from store_settings where key = 'business_address'), ''))
      into v_ship from profiles where id = v_uid;
    a.recipient_name := v_ship->>'recipient'; a.phone := v_ship->>'phone';
  end if;

  insert into orders (user_id$b$);
  src := replace(src, $a$current_date + (opt->>'min_days')::int, current_date + (opt->>'max_days')::int, p_key)$a$,
    $b$case when not v_pickup then current_date + (opt->>'min_days')::int end,
    case when not v_pickup then current_date + (opt->>'max_days')::int end, p_key)$b$);
  execute src;

  -- a pick-up order is "shipped" when it is ready at the shop, then collected
  src := pg_get_functiondef('update_order_status(uuid,order_status,text)'::regprocedure);
  src := replace(src, $a$when 'shipped' then array['out_for_delivery']$a$,
    $b$when 'shipped' then case when o.shipping_address->>'pickup' = 'true' then array['delivered','out_for_delivery'] else array['out_for_delivery'] end$b$);
  execute src;

  src := pg_get_functiondef('apply_status(uuid,order_status,text)'::regprocedure);
  src := replace(src, $a$values (o.user_id, 'order', 'Order ' || replace(p_status::text,'_',' '),
    'Order #' || o.order_no || ' is now ' || replace(p_status::text,'_',' ') || '.', o.id);$a$,
    $b$values (o.user_id, 'order',
    case when o.shipping_address->>'pickup' = 'true' and p_status = 'shipped' then 'Oda iko tayari dukani'
         when o.shipping_address->>'pickup' = 'true' and p_status = 'delivered' then 'Oda imechukuliwa'
         else 'Order ' || replace(p_status::text,'_',' ') end,
    case when o.shipping_address->>'pickup' = 'true' and p_status = 'shipped' then 'Oda #' || o.order_no || ' iko tayari. Njoo uichukue dukani. (Ready for pickup.)'
         when o.shipping_address->>'pickup' = 'true' and p_status = 'delivered' then 'Umechukua oda #' || o.order_no || '. Asante! (Collected.)'
         else 'Order #' || o.order_no || ' is now ' || replace(p_status::text,'_',' ') || '.' end, o.id);$b$);
  execute src;
end $mig$;
