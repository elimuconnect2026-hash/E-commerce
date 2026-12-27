-- A product must never disappear from the shop just because no quantity was typed:
-- every variant gets a stock row (0 = shown as out of stock) in the markets using its currency.
create or replace function ensure_stock_rows() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into location_inventory (variant_id, business_location_id, quantity)
  select new.id, b.id, 0 from business_locations b join products p on p.id = new.product_id
  where b.is_active and b.currency_code = p.currency_code
  on conflict do nothing;
  return new;
end $$;
revoke execute on function ensure_stock_rows() from public, anon, authenticated;
create trigger t_variant_stock_rows after insert on product_variants for each row execute function ensure_stock_rows();

insert into location_inventory (variant_id, business_location_id, quantity)
select v.id, b.id, 0 from product_variants v join products p on p.id = v.product_id
  join business_locations b on b.is_active and b.currency_code = p.currency_code
on conflict do nothing;

-- Tell the shop owner as soon as an order is paid (the customer is already told).
create or replace function notify_staff_paid() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into notifications (user_id, type, title, body, order_id)
  select distinct r.user_id, 'payment', 'New payment received',
    'Order #' || new.order_no || ' · ' || new.currency_code || ' ' || to_char(new.total, 'FM999,999,999,990'), new.id
  from user_roles r join profiles p on p.id = r.user_id and p.is_active
  where r.role in ('super_admin','administrator');
  return new;
end $$;
revoke execute on function notify_staff_paid() from public, anon, authenticated;
create trigger t_order_paid after update of payment_status on orders for each row
  when (new.payment_status = 'paid' and old.payment_status is distinct from 'paid') execute function notify_staff_paid();
