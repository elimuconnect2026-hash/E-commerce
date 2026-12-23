-- Account deletion. Personal data is removed; order and payment figures stay for the business records.
create or replace function anonymize_account(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform 1 from carts where user_id = p_user for update;
  if exists (select 1 from user_roles where user_id = p_user and role <> 'customer') then
    raise exception 'Staff accounts cannot be deleted here. Ask a super administrator to remove your role first.'; end if;
  if exists (select 1 from orders where user_id = p_user and (status not in ('delivered','cancelled','refunded')
      or (status = 'cancelled' and payment_status = 'paid'))) then
    raise exception 'You have an order or refund still in progress. Delete your account after it is completed.'; end if;
  delete from addresses where user_id = p_user;
  delete from cart_items where cart_id in (select id from carts where user_id = p_user);
  delete from wishlist_items where wishlist_id in (select id from wishlists where user_id = p_user);
  delete from notifications where user_id = p_user;
  delete from support_tickets where user_id = p_user;
  delete from reviews where user_id = p_user;
  update orders set customer_name = 'Deleted customer', customer_phone = '', cancel_reason = null, delivery_note = null,
    shipping_address = jsonb_build_object('district', shipping_address->>'district', 'region', shipping_address->>'region', 'country', shipping_address->>'country')
    where user_id = p_user;
  update profiles set full_name = '', email = null, phone = null, push_token = null, promo_opt_in = false, is_active = false where id = p_user;
end $$;
-- only the delete-account server function may call this
revoke execute on function anonymize_account(uuid) from public, anon, authenticated;
grant execute on function anonymize_account(uuid) to service_role;
