-- HASSAN AMANA VIJORA: core schema
create extension if not exists pgcrypto;

create type app_role as enum ('super_admin','administrator','store_manager','inventory_manager','order_manager','customer','delivery');
create type order_status as enum ('pending','confirmed','processing','shipped','out_for_delivery','delivered','cancelled','refunded');
create type payment_status as enum ('unpaid','submitted','paid','failed','refunded');

create table currencies (
  code text primary key check (code ~ '^[A-Z]{3}$'),
  name text not null, symbol text not null,
  decimals int not null default 2 check (decimals between 0 and 3),
  is_active boolean not null default true
);
create table countries (
  id uuid primary key default gen_random_uuid(),
  name text not null unique, iso_code text unique,
  currency_code text not null references currencies,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create table business_locations (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  country_id uuid not null references countries,
  currency_code text not null references currencies,
  is_main boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index one_main_location on business_locations (is_main) where is_main;
create table location_settings (
  business_location_id uuid not null references business_locations on delete cascade,
  key text not null, value jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (business_location_id, key)
);
create table regions (
  id uuid primary key default gen_random_uuid(),
  country_id uuid not null references countries on delete cascade,
  business_location_id uuid references business_locations on delete set null,
  name text not null, is_active boolean not null default true,
  unique (country_id, name)
);
create table cities (
  id uuid primary key default gen_random_uuid(),
  region_id uuid not null references regions on delete cascade,
  name text not null, is_active boolean not null default true,
  unique (region_id, name)
);
create table districts (
  id uuid primary key default gen_random_uuid(),
  region_id uuid not null references regions on delete cascade,
  city_id uuid references cities on delete set null,
  name text not null, is_active boolean not null default true,
  unique (region_id, name)
);
create table exchange_rates (
  id uuid primary key default gen_random_uuid(),
  base_code text not null references currencies,
  quote_code text not null references currencies,
  rate numeric(20,8) not null check (rate > 0),
  source text not null default 'administrator',
  effective_at timestamptz not null default now(),
  check (base_code <> quote_code)
);
create index on exchange_rates (base_code, quote_code, effective_at desc);

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text not null default '', phone text, email text,
  push_token text,
  promo_opt_in boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create table user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  role app_role not null,
  business_location_id uuid references business_locations on delete cascade,
  created_at timestamptz not null default now(),
  unique nulls not distinct (user_id, role, business_location_id),
  check (role <> 'super_admin' or business_location_id is null)
);

create table categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique, image_url text,
  sort int not null default 0, is_featured boolean not null default true,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create table subcategories (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references categories on delete cascade,
  name text not null, sort int not null default 0,
  is_active boolean not null default true,
  unique (category_id, name), unique (id, category_id)
);
create table products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  description text not null default '',
  category_id uuid not null references categories,
  subcategory_id uuid,
  brand text not null default '',
  sku text not null unique,
  currency_code text not null references currencies,
  price numeric(14,2) not null check (price >= 0),
  discount_price numeric(14,2) check (discount_price >= 0),
  specifications jsonb not null default '{}',
  warranty text not null default '',
  item_condition text not null default '',
  is_featured boolean not null default false,
  is_new_arrival boolean not null default false,
  is_available boolean not null default true,
  is_deleted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (discount_price is null or discount_price < price),
  foreign key (subcategory_id, category_id) references subcategories (id, category_id)
);
create index on products (category_id) where not is_deleted;
create index on products (subcategory_id);
create index on products (created_at desc);
create table product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products on delete cascade,
  url text not null, sort int not null default 0
);
create index on product_images (product_id, sort);
create table product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products on delete cascade,
  sku text not null unique,
  size text not null default '', colour text not null default '',
  material text not null default '', ram text not null default '', storage text not null default '',
  price_adjustment numeric(14,2) not null default 0,
  is_active boolean not null default true
);
create index on product_variants (product_id);
-- Market specific price override (in that market's currency)
create table product_prices (
  product_id uuid not null references products on delete cascade,
  business_location_id uuid not null references business_locations on delete cascade,
  price numeric(14,2) not null check (price >= 0),
  discount_price numeric(14,2),
  primary key (product_id, business_location_id),
  check (discount_price is null or discount_price < price)
);
create table location_inventory (
  variant_id uuid not null references product_variants on delete cascade,
  business_location_id uuid not null references business_locations on delete cascade,
  quantity int not null default 0 check (quantity >= 0),
  low_stock_threshold int not null default 3,
  updated_at timestamptz not null default now(),
  primary key (variant_id, business_location_id)
);
-- Stock movement ledger
create table inventory (
  id bigint generated always as identity primary key,
  variant_id uuid not null references product_variants on delete cascade,
  business_location_id uuid not null references business_locations on delete cascade,
  change int not null, reason text not null,
  order_id uuid, actor_id uuid,
  created_at timestamptz not null default now()
);
create index on inventory (variant_id, business_location_id, created_at desc);
create table flash_sales (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products on delete cascade,
  discount_percent int not null check (discount_percent between 1 and 90),
  starts_at timestamptz not null, ends_at timestamptz not null,
  is_active boolean not null default true,
  check (ends_at > starts_at)
);

create table delivery_methods (
  id uuid primary key default gen_random_uuid(),
  name text not null unique, description text not null default '',
  requires_address boolean not null default true,
  is_active boolean not null default true
);
create table delivery_zones (
  id uuid primary key default gen_random_uuid(),
  business_location_id uuid not null references business_locations on delete cascade,
  name text not null,
  region_id uuid references regions on delete cascade,
  city_id uuid references cities on delete cascade,
  district_id uuid references districts on delete cascade,
  is_active boolean not null default true
);
create table delivery_rates (
  id uuid primary key default gen_random_uuid(),
  zone_id uuid not null references delivery_zones on delete cascade,
  method_id uuid not null references delivery_methods on delete cascade,
  fee numeric(14,2) not null check (fee >= 0),
  free_over numeric(14,2),
  min_days int not null default 0, max_days int not null default 1,
  is_active boolean not null default true,
  unique (zone_id, method_id), check (max_days >= min_days)
);
create table addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  label text not null default 'Home',
  recipient_name text not null check (length(trim(recipient_name)) > 0),
  phone text not null check (phone ~ '^\+?[0-9 ]{7,18}$'),
  district_id uuid not null references districts,
  street text not null check (length(trim(street)) > 0),
  notes text not null default '',
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);
create index on addresses (user_id);
create table wishlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references profiles on delete cascade
);
create table wishlist_items (
  wishlist_id uuid not null references wishlists on delete cascade,
  product_id uuid not null references products on delete cascade,
  created_at timestamptz not null default now(),
  primary key (wishlist_id, product_id)
);
create table carts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references profiles on delete cascade,
  updated_at timestamptz not null default now()
);
create table cart_items (
  cart_id uuid not null references carts on delete cascade,
  variant_id uuid not null references product_variants on delete cascade,
  quantity int not null check (quantity between 1 and 99),
  created_at timestamptz not null default now(),
  primary key (cart_id, variant_id)
);
create table coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code = upper(code)),
  percent_off int check (percent_off between 1 and 90),
  amount_off numeric(14,2) check (amount_off > 0),
  currency_code text references currencies,
  min_subtotal numeric(14,2) not null default 0,
  max_uses int, per_user_limit int not null default 1,
  starts_at timestamptz not null default now(), ends_at timestamptz,
  is_active boolean not null default true,
  check ((percent_off is null) <> (amount_off is null)),
  check (amount_off is null or currency_code is not null)
);
create table payment_methods (
  id uuid primary key default gen_random_uuid(),
  business_location_id uuid not null references business_locations on delete cascade,
  kind text not null check (kind in ('cash_on_delivery','bank_transfer','mobile_money','card')),
  name text not null,
  instructions text not null default '',
  is_enabled boolean not null default false,
  unique (business_location_id, name),
  -- Card payments need a verified gateway integration before they can be switched on
  check (kind <> 'card' or not is_enabled)
);
create table orders (
  id uuid primary key default gen_random_uuid(),
  order_no bigint generated always as identity (start with 1001) unique,
  user_id uuid not null references profiles,
  business_location_id uuid not null references business_locations,
  status order_status not null default 'pending',
  payment_status payment_status not null default 'unpaid',
  currency_code text not null references currencies,
  subtotal numeric(14,2) not null, discount numeric(14,2) not null default 0,
  delivery_fee numeric(14,2) not null default 0, total numeric(14,2) not null check (total >= 0),
  coupon_id uuid references coupons,
  delivery_method_id uuid not null references delivery_methods,
  delivery_method_name text not null,
  payment_method_id uuid not null references payment_methods,
  payment_kind text not null,
  customer_name text not null, customer_phone text not null,
  shipping_address jsonb not null,
  estimated_min date, estimated_max date,
  delivery_user_id uuid references profiles,
  delivery_note text,
  cancel_requested_at timestamptz, cancel_reason text,
  idempotency_key uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, idempotency_key)
);
create index on orders (user_id, created_at desc);
create index on orders (business_location_id, status, created_at desc);
create index on orders (delivery_user_id) where delivery_user_id is not null;
create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders on delete cascade,
  product_id uuid not null references products,
  variant_id uuid not null references product_variants,
  product_name text not null, variant_label text not null default '', sku text not null,
  unit_price numeric(14,2) not null, quantity int not null check (quantity > 0),
  line_total numeric(14,2) not null
);
create index on order_items (order_id);
create index on order_items (product_id);
create table order_events (
  id bigint generated always as identity primary key,
  order_id uuid not null references orders on delete cascade,
  status order_status not null, note text not null default '',
  actor_id uuid, created_at timestamptz not null default now()
);
create table payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references orders on delete cascade,
  amount numeric(14,2) not null, currency_code text not null references currencies,
  kind text not null, status payment_status not null default 'unpaid',
  customer_reference text,
  verified_by uuid references profiles, verified_at timestamptz,
  created_at timestamptz not null default now()
);
-- Append-only payment history
create table transactions (
  id bigint generated always as identity primary key,
  payment_id uuid not null references payments on delete cascade,
  type text not null check (type in ('submitted','verified','rejected','cash_collected','refund')),
  amount numeric(14,2) not null, reference text not null default '',
  actor_id uuid, created_at timestamptz not null default now()
);
create table reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products on delete cascade,
  user_id uuid not null references profiles on delete cascade,
  author_name text not null default '',
  rating int not null check (rating between 1 and 5),
  comment text not null default '' check (length(comment) <= 1000),
  is_hidden boolean not null default false,
  created_at timestamptz not null default now(),
  unique (product_id, user_id)
);
create table banners (
  id uuid primary key default gen_random_uuid(),
  title text not null, subtitle text not null default '', image_url text,
  product_id uuid references products on delete set null,
  category_id uuid references categories on delete set null,
  business_location_id uuid references business_locations on delete cascade,
  sort int not null default 0, is_active boolean not null default true
);
create table notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  type text not null, title text not null, body text not null,
  order_id uuid references orders on delete cascade,
  read_at timestamptz, pushed_at timestamptz,
  created_at timestamptz not null default now()
);
create index on notifications (user_id, created_at desc);
create table store_settings (
  key text primary key, value text not null default '',
  updated_at timestamptz not null default now()
);
create table support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  order_id uuid references orders on delete set null,
  subject text not null check (length(trim(subject)) between 1 and 150),
  message text not null check (length(trim(message)) between 1 and 3000),
  status text not null default 'open' check (status in ('open','answered','closed')),
  reply text not null default '',
  created_at timestamptz not null default now()
);
