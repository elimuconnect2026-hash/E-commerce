"""Database + security tests. Run tests/reset.sh first. Executes as the Supabase API roles so RLS applies."""
import json, subprocess, sys, threading, uuid

def sql(q, user=None, role=None):
    pre = ""
    if user or role:
        claims = json.dumps({"sub": user}) if user else "{}"
        pre = f"set role {role or 'authenticated'}; select set_config('request.jwt.claims', '{claims}', false) \\g /dev/null\n"
    r = subprocess.run(["su", "postgres", "-c", "psql -qtA -v ON_ERROR_STOP=1 -d havtest"],
                       input=pre + q + ";\n", capture_output=True, text=True)
    if r.returncode: raise RuntimeError(r.stderr.strip())
    return r.stdout.strip()

results = []
def check(name, ok, detail=""):
    results.append(ok); print(("PASS " if ok else "FAIL ") + name + ("" if ok else f"  [{detail}]"))
def rejects(name, q, user=None, role=None, contains=""):
    try: out = sql(q, user, role); check(name, False, "succeeded: " + out)
    except RuntimeError as e: check(name, contains.lower() in str(e).lower(), str(e))

def newuser(email, name):
    return sql(f"insert into auth.users(email,raw_user_meta_data) values('{email}','{{\"full_name\":\"{name}\"}}') returning id")

alice, bob, boss = newuser("alice@t.tz","Alice A"), newuser("bob@t.tz","Bob B"), newuser("boss@t.tz","Boss")
om, inv, courier = newuser("om@t.tz","Order Mgr"), newuser("inv@t.tz","Stock"), newuser("rider@t.tz","Rider")
sql(f"insert into user_roles(user_id,role) values('{boss}','super_admin')")
loc = sql("select id from business_locations where name='Zanzibar'")
cat = sql("select id from categories where name='Mobile Phones'")
district = sql("select id from districts where name='Mjini'")
check("registration creates profile, customer role, cart and wishlist", sql(f"select count(*) from profiles p join user_roles r on r.user_id=p.id join carts c on c.user_id=p.id join wishlists w on w.user_id=p.id where p.id='{alice}'")=="1")

for u, r in [(om,'order_manager'),(inv,'inventory_manager'),(courier,'delivery')]:
    sql(f"select grant_role((select email from profiles where id='{u}'),'{r}','{loc}')", boss)
rejects("customer cannot grant roles", f"select grant_role('alice@t.tz','super_admin',null)", alice, contains="not permitted")
rejects("customer cannot insert a role row", f"insert into user_roles(user_id,role) values('{alice}','super_admin')", alice, contains="row-level")
rejects("customer cannot create products", f"insert into products(name,category_id,sku,currency_code,price) values('x','{cat}','X1','TZS',1)", alice, contains="row-level")

# configuration an administrator would do (test values only)
pid = sql(f"insert into products(name,category_id,sku,currency_code,price,discount_price,brand) values('Test Phone','{cat}','TP-1','TZS',500000,450000,'TestBrand') returning id", boss)
vid = sql(f"select id from product_variants where product_id='{pid}'")
rejects("inventory requires a reason", f"select adjust_stock('{vid}','{loc}',5,'')", inv, contains="reason")
sql(f"select adjust_stock('{vid}','{loc}',3,'delivery from supplier')", inv)
rejects("stock cannot go negative", f"select adjust_stock('{vid}','{loc}',-4,'x')", inv, contains="below zero")
rejects("order manager cannot adjust stock", f"select adjust_stock('{vid}','{loc}',1,'x')", om, contains="not permitted")
method = sql("insert into delivery_methods(name) values('Test courier') returning id", boss)
zone = sql(f"insert into delivery_zones(business_location_id,name) values('{loc}','All') returning id", boss)
sql(f"insert into delivery_rates(zone_id,method_id,fee,min_days,max_days) values('{zone}','{method}',5000,1,2)", boss)
cod = sql(f"insert into payment_methods(business_location_id,kind,name,is_enabled) values('{loc}','cash_on_delivery','Cash on delivery',true) returning id", boss)
bank = sql(f"insert into payment_methods(business_location_id,kind,name,is_enabled) values('{loc}','bank_transfer','Bank',true) returning id", boss)
rejects("card payments cannot be enabled without a gateway", f"insert into payment_methods(business_location_id,kind,name,is_enabled) values('{loc}','card','Card',true)", boss, contains="check constraint")
sql("insert into coupons(code,percent_off) values('TEST10',10)", boss)
check("customers cannot list coupons", sql("select count(*) from coupons", alice)=="0")
check("public catalogue shows the product at the discount price", sql(f"select price::int from list_products('{loc}')", role="anon")=="450000")

def address(u): return sql(f"insert into addresses(user_id,recipient_name,phone,district_id,street) values('{u}','R','+255700000000','{district}','Test St') returning id", u)
addr, baddr = address(alice), address(bob)
rejects("customer cannot save an address for someone else", f"insert into addresses(user_id,recipient_name,phone,district_id,street) values('{bob}','R','+255700000000','{district}','s')", alice, contains="row-level")
check("addresses are private", sql("select count(*) from addresses", alice)=="1")

sql(f"select set_cart_item('{vid}',2)", alice)
q = json.loads(sql(f"select quote_cart('{loc}','{district}','{method}','test10')", alice))
check("server totals: subtotal, coupon, delivery", (q['subtotal'],q['discount'],q['delivery_fee'],q['total'])==(900000,90000,5000,815000), q)
sql(f"update addresses set custom_district='Fumba', area='Shehia X', latitude=-6.3, longitude=39.2 where id='{addr}'", alice)
def place(u, a, total, pay=cod, coupon="", key=None):
    return sql(f"select place_order('{loc}','{a}','{method}','{pay}','{coupon}',{total},'{key or uuid.uuid4()}')", u)
rejects("tampered total is rejected", f"select place_order('{loc}','{addr}','{method}','{cod}','TEST10',1,'{uuid.uuid4()}')", alice, contains="prices have changed")
rejects("another customer's address is rejected", f"select place_order('{loc}','{baddr}','{method}','{cod}','',905000,'{uuid.uuid4()}')", alice, contains="address not found")
key = uuid.uuid4()
o1 = place(alice, addr, 815000, coupon="TEST10", key=key)
check("duplicate submit returns the same order", place(alice, addr, 815000, coupon="TEST10", key=key)==o1 and sql("select count(*) from orders")=="1")
check("stock reduced once", sql(f"select quantity from location_inventory where variant_id='{vid}'")=="1")
check("another customer cannot see the order", sql("select count(*) from orders", bob)=="0" and sql("select count(*) from order_items", bob)=="0" and sql("select count(*) from payments", bob)=="0")
rejects("customer cannot insert orders directly", f"insert into orders(user_id,business_location_id,currency_code,subtotal,total,delivery_method_id,delivery_method_name,payment_method_id,payment_kind,customer_name,customer_phone,shipping_address,idempotency_key) values('{alice}','{loc}','TZS',1,1,'{method}','x','{cod}','cash_on_delivery','a','1','{{}}',gen_random_uuid())", alice, contains="row-level")
sql(f"update orders set total=1, payment_status='paid' where id='{o1}'", alice)
check("customer cannot edit an order", sql(f"select total::int::text||payment_status::text from orders where id='{o1}'")=="815000unpaid")
rejects("customer cannot mark an order paid", f"select record_payment('{o1}',true,'x')", alice, contains="not permitted")
rejects("customer cannot call internal stock function", f"select move_stock('{vid}','{loc}',100,'x')", alice, contains="permission denied")
rejects("used coupon cannot be reused", f"select set_cart_item('{vid}',1); select place_order('{loc}','{addr}','{method}','{cod}','TEST10',410000,'{uuid.uuid4()}')", alice, contains="already used")
check("order keeps typed area and map pin", sql(f"select distinct (shipping_address->>'district')||','||(shipping_address->>'area')||','||(shipping_address->>'latitude') from orders where user_id='{alice}' and shipping_address->>'area'<>''")=="Fumba,Shehia X,-6.3")

# cancel restores stock
check("pending unpaid order can be cancelled", sql(f"select cancel_order('{o1}','changed mind')", alice)=="cancelled")
check("cancel returns stock", sql(f"select quantity from location_inventory where variant_id='{vid}'")=="3")

# overselling: two customers race for the last unit
sql(f"select adjust_stock('{vid}','{loc}',-2,'count correction')", boss)
sql(f"delete from cart_items", None); sql(f"select set_cart_item('{vid}',1)", alice); sql(f"select set_cart_item('{vid}',1)", bob)
outcome = []
def race(u, a):
    try: outcome.append(("ok", place(u, a, 455000)))
    except RuntimeError as e: outcome.append(("err", str(e)))
ts = [threading.Thread(target=race, args=x) for x in [(alice,addr),(bob,baddr)]]
[t.start() for t in ts]; [t.join() for t in ts]
check("concurrent checkout: exactly one wins the last unit", sorted(o[0] for o in outcome)==["err","ok"], outcome)
check("stock never negative", sql(f"select quantity from location_inventory where variant_id='{vid}'")=="0")

# fulfilment with cash on delivery
o2 = next(o[1] for o in outcome if o[0]=="ok")
buyer = sql(f"select user_id from orders where id='{o2}'")
rejects("status cannot skip steps", f"select update_order_status('{o2}','delivered','')", om, contains="cannot change")
for s in ["confirmed","processing","shipped"]: sql(f"select update_order_status('{o2}','{s}','')", om)
sql(f"select assign_delivery('{o2}','{courier}')", om)
check("courier sees only assigned orders", sql("select count(*) from orders", courier)=="1")
sql(f"select update_order_status('{o2}','out_for_delivery','')", courier)
rejects("cannot deliver COD before cash is recorded", f"select update_order_status('{o2}','delivered','')", courier, contains="cash")
sql(f"select record_payment('{o2}',true,'')", courier)
sql(f"select update_order_status('{o2}','delivered','received by customer')", courier)
check("delivered and paid", sql(f"select status::text||payment_status::text from orders where id='{o2}'")=="deliveredpaid")
check("payment history recorded", sql(f"select type from transactions")=="cash_collected")
sql(f"select submit_review('{pid}',5,'good')", buyer)
loser = alice if buyer==bob else bob
rejects("only purchasers can review", f"select submit_review('{pid}',1,'x')", loser, contains="delivered to you")

# bank transfer must be verified before fulfilment
sql(f"select adjust_stock('{vid}','{loc}',1,'restock')", boss); sql("delete from cart_items")
sql(f"select set_cart_item('{vid}',1)", alice)
o3 = place(alice, addr, 455000, pay=bank)
sql(f"select update_order_status('{o3}','confirmed','')", om)
rejects("unpaid transfer cannot be processed", f"select update_order_status('{o3}','processing','')", om, contains="not been verified")
sql(f"select submit_payment_reference('{o3}','REF12345')", alice)
check("submitting a reference does not mark it paid", sql(f"select payment_status from orders where id='{o3}'")=="submitted")
sql(f"select record_payment('{o3}',true,'REF12345')", om)
sql(f"select update_order_status('{o3}','processing','')", om)
sql(f"select update_order_status('{o3}','cancelled','')", om); sql(f"select record_refund('{o3}','RF-1')", om)
check("refund recorded", sql(f"select status::text||payment_status::text from orders where id='{o3}'")=="refundedrefunded")

# currency / second market
sql("insert into currencies(code,name,symbol) values('KES','Kenyan Shilling','KSh')", boss)
ke = sql("insert into countries(name,iso_code,currency_code) values('Kenya','KE','KES') returning id", boss)
nbo = sql(f"insert into business_locations(name,country_id,currency_code) values('Nairobi','{ke}','KES') returning id", boss)
sql(f"select adjust_stock('{vid}','{nbo}',4,'opening stock')", boss)
check("no exchange rate means not sellable", sql(f"select count(*) from list_products('{nbo}')")=="0")
sql("insert into exchange_rates(base_code,quote_code,rate) values('TZS','KES',0.05)", boss)
check("admin rate converts price", sql(f"select price from list_products('{nbo}')")=="22500.00")
sql(f"insert into product_prices values('{pid}','{nbo}',30000,null)", boss)
check("market price overrides conversion", sql(f"select price from list_products('{nbo}')")=="30000.00")
rejects("location-scoped inventory manager blocked in other market", f"select adjust_stock('{vid}','{nbo}',1,'x')", inv, contains="not permitted")
check("location-scoped order manager sees no other-market stock", sql(f"select count(*) from location_inventory where business_location_id='{nbo}'", inv)=="0")

# flash sale, reports, privacy
sql(f"insert into flash_sales(product_id,discount_percent,starts_at,ends_at) values('{pid}',20,now()-interval '1 hour',now()+interval '1 hour')", boss)
check("flash sale price applies", sql(f"select price::int from list_products('{loc}', p_flag=>'flash')")=="400000")
check("report revenue counts only paid orders", sql(f"select revenue::int from report_sales(current_date-1,current_date+1)", boss)=="455000")
check("customers get no report rows", sql("select count(*) from report_sales(current_date-1,current_date+1)", alice)=="0" and sql("select count(*) from report_customers()", alice)=="0")
rejects("customers get no dashboard", "select dashboard_stats()", alice, contains="not permitted")
check("customers see only own profile", sql("select count(*) from profiles", alice)=="1")
rejects("customer cannot re-enable or alter account flags", f"update profiles set is_active=true where id='{alice}'", alice, contains="permission denied")
check("promotions only reach opted-in users", sql("select send_promotion('Sale','Now on')", boss)=="0")
sql(f"select set_account_active('{bob}',false)", boss)
sql("delete from cart_items"); sql(f"select adjust_stock('{vid}','{loc}',2,'restock')", boss); sql(f"select set_cart_item('{vid}',1)", bob)
rejects("disabled account cannot order", f"select place_order('{loc}','{baddr}','{method}','{cod}','',405000,'{uuid.uuid4()}')", bob, contains="disabled")
rejects("last super administrator cannot be removed", f"select revoke_role((select id from user_roles where role='super_admin'))", boss, contains="at least one")
sql(f"delete from user_roles where user_id='{courier}' and role='delivery'")
check("removed delivery role loses access to orders", sql("select count(*) from orders", courier)=="0")
nom = newuser("nbo@t.tz","Nairobi Manager"); sql(f"select grant_role('nbo@t.tz','order_manager','{nbo}')", boss)
check("other-market staff cannot read customers or addresses", sql("select count(*) from profiles", nom)=="1" and sql("select count(*) from addresses", nom)=="0")
rejects("customers cannot call account deletion directly", f"select anonymize_account('{alice}')", alice, contains="permission denied")
rejects("staff accounts cannot self-delete", f"select anonymize_account('{om}')", role="service_role", contains="staff")
done = sql("select user_id from orders where status='delivered' limit 1")
sql(f"update orders set status='cancelled', payment_status='unpaid' where user_id='{done}' and status not in ('delivered','cancelled','refunded')")
total_before = sql(f"select sum(total) from orders where user_id='{done}'")
sql(f"select anonymize_account('{done}')", role="service_role")
check("deletion removes personal data and keeps order totals", sql(f"select (select count(*) from addresses where user_id='{done}')||','||(select count(*) from profiles where id='{done}' and email is null and not is_active)||','||(select count(*) from orders where user_id='{done}' and (customer_phone<>'' or shipping_address ? 'street'))")=="0,1,0" and sql(f"select sum(total) from orders where user_id='{done}'")==total_before)
other = newuser("open@t.tz","Open Order")
oa = address(other); sql(f"select set_account_active('{other}',true)", boss); sql(f"select adjust_stock('{vid}','{loc}',1,'restock')", boss); sql(f"select set_cart_item('{vid}',1)", other)
place(other, oa, 405000)
rejects("account with an open order cannot be deleted", f"select anonymize_account('{other}')", role="service_role", contains="in progress")
rejects("visitors cannot run checkout functions", f"select quote_cart('{loc}')", role="anon", contains="permission denied")
check("visitors can still browse", sql(f"select count(*) from list_products('{loc}')", role="anon")!="0" and sql("select count(*) from countries", role="anon")!="0")
check("every public table has RLS", sql("select count(*) from pg_tables where schemaname='public' and not rowsecurity")=="0")

print(f"\n{sum(results)}/{len(results)} passed"); sys.exit(0 if all(results) else 1)
