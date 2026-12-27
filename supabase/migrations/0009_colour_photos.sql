-- Each colour (variant) of a product can have its own photo.
alter table product_variants add column if not exists image_url text;

create or replace function get_product(p_id uuid, p_location uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select to_jsonb(p) - 'is_deleted' || jsonb_build_object(
    'regular_price', pr.regular, 'final_price', pr.final, 'currency', pr.currency, 'flash_ends', pr.flash_ends,
    'images', coalesce((select jsonb_agg(url order by sort) from product_images where product_id = p.id), '[]'),
    'variants', coalesce((select jsonb_agg(jsonb_build_object('id',v.id,'sku',v.sku,'size',v.size,'colour',v.colour,
        'material',v.material,'ram',v.ram,'storage',v.storage,'image_url',v.image_url,
        'price', pr.final + convert_amount(v.price_adjustment, p.currency_code, pr.currency),
        'stock', coalesce(li.quantity,0)) order by v.sku)
      from product_variants v left join location_inventory li on li.variant_id = v.id and li.business_location_id = p_location
      where v.product_id = p.id and v.is_active), '[]'))
  from products p cross join lateral product_price(p.id, p_location) pr
  where p.id = p_id and not p.is_deleted and p.is_available
$$;
