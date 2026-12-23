-- Image storage: public read; only staff can upload, 5 MB images only
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('images','images', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
create policy images_read on storage.objects for select to anon, authenticated using (bucket_id = 'images');
create policy images_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'images' and (public.can('catalog') or public.can('marketing') or public.can('settings')));
create policy images_update on storage.objects for update to authenticated
  using (bucket_id = 'images' and (public.can('catalog') or public.can('marketing') or public.can('settings')));
create policy images_delete on storage.objects for delete to authenticated
  using (bucket_id = 'images' and (public.can('catalog') or public.can('marketing') or public.can('settings')));

-- Starting configuration. Everything here is editable in the admin dashboard.
insert into currencies (code,name,symbol,decimals) values ('TZS','Tanzanian Shilling','TSh',0);
insert into countries (name,iso_code,currency_code) values ('Tanzania','TZ','TZS');
insert into business_locations (name,country_id,currency_code,is_main)
  select 'Zanzibar', id, 'TZS', true from countries where iso_code = 'TZ';
insert into regions (country_id,business_location_id,name)
  select c.id, l.id, r from countries c, business_locations l,
  unnest(array['Mjini Magharibi','Kaskazini Unguja','Kusini Unguja','Kaskazini Pemba','Kusini Pemba']) r;
insert into cities (region_id,name) select id,'Zanzibar City' from regions where name = 'Mjini Magharibi';
insert into districts (region_id,city_id,name)
  select r.id, case when v.d = 'Mjini' then (select id from cities where name='Zanzibar City') end, v.d
  from (values ('Mjini Magharibi','Mjini'),('Mjini Magharibi','Magharibi A'),('Mjini Magharibi','Magharibi B'),
    ('Kaskazini Unguja','Kaskazini A'),('Kaskazini Unguja','Kaskazini B'),('Kusini Unguja','Kati'),('Kusini Unguja','Kusini'),
    ('Kaskazini Pemba','Micheweni'),('Kaskazini Pemba','Wete'),('Kusini Pemba','Chake Chake'),('Kusini Pemba','Mkoani')) v(r,d)
  join regions r on r.name = v.r;

insert into categories (name,sort) values ('Clothing',1),('Accessories',2),('Mobile Phones',3),('Laptops & Computers',4);
insert into subcategories (category_id,name,sort)
select c.id, s.name, s.ord from categories c
join (values
 ('Clothing', array['Men''s Clothing','Women''s Clothing','Children''s Clothing','Shirts','T-shirts','Trousers','Jeans','Dresses','Jackets','Shoes','Sportswear']),
 ('Accessories', array['Watches','Handbags','Wallets','Sunglasses','Belts','Jewellery','Fashion Accessories','Lifestyle Products']),
 ('Mobile Phones', array['Android Smartphones','iPhones','Feature Phones','Phone Accessories','Chargers','Earphones','Headphones','Power Banks','Phone Cases']),
 ('Laptops & Computers', array['Business Laptops','Gaming Laptops','Student Laptops','Desktop Computers','Keyboards','Mice','Storage Devices','Computer Accessories'])
) m(cat, subs) on m.cat = c.name
cross join lateral unnest(m.subs) with ordinality s(name, ord);

insert into store_settings (key,value) values
 ('store_name','HASSAN AMANA VIJORA'),('logo_url',''),('support_phone',''),('support_whatsapp',''),('support_email',''),
 ('business_address',''),('about',''),('privacy_policy',''),('terms',''),('faq','');
