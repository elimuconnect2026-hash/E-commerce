-- Visitors who are not signed in may only run what browsing needs
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig, p.proname from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.prosecdef
      and p.proname not in ('can','can_any','list_products','get_product')
  loop
    execute format('revoke execute on function %s from public, anon', f.sig);
    if f.proname not in ('move_stock','apply_status','handle_new_user','default_variant','anonymize_account') then
      execute format('grant execute on function %s to authenticated', f.sig);
    end if;
  end loop;
end $$;
alter function touch_updated_at() set search_path = public;
