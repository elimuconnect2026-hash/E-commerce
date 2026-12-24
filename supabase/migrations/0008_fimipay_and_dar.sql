-- FimiPay attempts (payment history). Clients can only read; writes come from the edge function.
create table fimipay_attempts (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders on delete cascade,
  merchant_ref text not null unique,
  provider_order_id text,
  amount numeric(14,2) not null,
  currency_code text not null,
  phone text not null,
  environment text not null check (environment in ('test','live')),
  status text not null default 'pending' check (status in ('pending','success','failed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on fimipay_attempts (order_id, created_at desc);
create index on fimipay_attempts (provider_order_id);
alter table fimipay_attempts enable row level security;
revoke all on fimipay_attempts from anon, authenticated;
grant select on fimipay_attempts to authenticated;
grant all on fimipay_attempts to service_role;
create policy fimipay_read on fimipay_attempts for select to authenticated
  using (exists (select 1 from orders o where o.id = order_id));

-- Called only by the edge function after FimiPay itself confirms the payment.
create or replace function fimipay_mark_paid(p_attempt uuid) returns void
language plpgsql security definer set search_path = public as $$
declare a fimipay_attempts; o orders; pay payments; v_ref text;
begin
  select * into a from fimipay_attempts where id = p_attempt;
  if a.id is null then raise exception 'Attempt not found'; end if;
  select * into o from orders where id = a.order_id for update;
  select * into pay from payments where order_id = o.id for update;
  update fimipay_attempts set status = 'success', updated_at = now() where id = a.id;
  if pay.status in ('paid','refunded') then return; end if;
  if a.amount <> pay.amount or a.currency_code <> pay.currency_code then raise exception 'Amount mismatch'; end if;
  v_ref := case when a.environment = 'test' then 'TEST ' else '' end || 'FimiPay ' || coalesce(a.provider_order_id, a.merchant_ref);
  update payments set status = 'paid', verified_at = now(), customer_reference = v_ref where id = pay.id;
  update orders set payment_status = 'paid' where id = o.id;
  insert into transactions (payment_id, type, amount, reference) values (pay.id, 'verified', pay.amount, v_ref);
  insert into notifications (user_id, type, title, body, order_id)
  values (o.user_id, 'payment', 'Payment confirmed', 'We received payment for order #' || o.order_no || '.', o.id);
end $$;
revoke execute on function fimipay_mark_paid(uuid) from public, anon, authenticated;
grant execute on function fimipay_mark_paid(uuid) to service_role;

-- A rate with max_days = 0 has no agreed delivery time: store no estimate.
create or replace function clear_unknown_estimate() returns trigger language plpgsql set search_path = public as $$
begin
  if new.estimated_max <= current_date then new.estimated_min := null; new.estimated_max := null; end if;
  return new;
end $$;
revoke execute on function clear_unknown_estimate() from public, anon, authenticated;
create trigger orders_unknown_estimate before insert on orders for each row execute function clear_unknown_estimate();

-- Dar es Salaam delivery (other mainland regions are not served).
with src as (select business_location_id, country_id from regions where name = 'Mjini Magharibi' limit 1),
r as (insert into regions (country_id, business_location_id, name) select country_id, business_location_id, 'Dar es Salaam' from src returning id, business_location_id),
d as (insert into districts (region_id, name) select r.id, n from r, unnest(array['Ilala','Kinondoni','Temeke','Ubungo','Kigamboni']) n returning 1),
z as (insert into delivery_zones (business_location_id, name, region_id) select business_location_id, 'Dar es Salaam', id from r returning id)
insert into delivery_rates (zone_id, method_id, fee, min_days, max_days)
select z.id, m.id, 10000, 0, 0 from z, delivery_methods m where m.name = 'Delivery ya kawaida';
