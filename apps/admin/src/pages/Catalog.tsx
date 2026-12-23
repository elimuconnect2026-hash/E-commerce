import { FormEvent, useState } from 'react';
import { act, Crud, Field, FieldInput, options, q, Status, supabase, toRow, uploadImage, useLoad } from '../lib';

export function Categories() {
  const cats = useLoad(() => q<any[]>(supabase.from('categories').select('id,name').order('sort')));
  return <>
    <h1>Categories</h1>
    <Crud table="categories" title="Departments" order="sort" fields={[
      { k: 'name', label: 'Name', required: true }, { k: 'sort', label: 'Order', type: 'number', def: 0 },
      { k: 'image_url', label: 'Image', type: 'image' }, { k: 'is_featured', label: 'Show on home', type: 'checkbox', def: true },
      { k: 'is_active', label: 'Active', type: 'checkbox', def: true }]} />
    <Crud table="subcategories" title="Subcategories" order="category_id" fields={[
      { k: 'name', label: 'Name', required: true }, { k: 'category_id', label: 'Department', type: 'select', required: true, options: options(cats.data) },
      { k: 'sort', label: 'Order', type: 'number', def: 0 }, { k: 'is_active', label: 'Active', type: 'checkbox', def: true }]} />
  </>;
}

const specKeys: Record<string, string[]> = {
  'Mobile Phones': ['Model', 'RAM', 'Storage', 'Colour'],
  'Laptops & Computers': ['Processor', 'RAM', 'Storage', 'Screen size', 'Graphics', 'Operating system'],
  Clothing: ['Material'],
};

export function Products() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<any>(null); // product being edited, or {} for new
  const ref = useLoad(async () => ({
    cats: await q<any[]>(supabase.from('categories').select('*').order('sort')),
    subs: await q<any[]>(supabase.from('subcategories').select('*').order('sort')),
    currencies: await q<any[]>(supabase.from('currencies').select('code').eq('is_active', true)),
    markets: await q<any[]>(supabase.from('business_locations').select('*').order('name')),
  }));
  const list = useLoad(async () => {
    let query = supabase.from('products').select('*,categories(name)').eq('is_deleted', false).order('created_at', { ascending: false }).range(page * 25, page * 25 + 24);
    const term = search.replace(/[,()%*\\]/g, ' ').trim();
    if (term) query = query.or(`name.ilike.%${term}%,sku.ilike.%${term}%,brand.ilike.%${term}%`);
    return q<any[]>(query);
  }, [search, page]);
  if (open) return ref.data ? <ProductForm product={open} refs={ref.data} onClose={() => { setOpen(null); list.reload(); }} /> : <Status {...ref} />;
  return <>
    <h1>Products</h1>
    <div className="row"><input placeholder="Search name, brand, SKU" aria-label="Search products" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} />
      <button onClick={() => setOpen({})}>Add product</button></div>
    <Status {...list} />
    {list.data && <div className="scroll"><table><thead><tr><th>Name</th><th>SKU</th><th>Category</th><th>Price</th><th>Flags</th><th /></tr></thead>
      <tbody>{list.data.map((p) => <tr key={p.id}><td>{p.name}<div className="muted">{p.brand}</div></td><td>{p.sku}</td><td>{p.categories?.name}</td>
        <td>{p.currency_code} {Number(p.discount_price ?? p.price).toLocaleString()}</td>
        <td>{[p.is_featured && 'Featured', p.is_new_arrival && 'New', !p.is_available && 'Hidden'].filter(Boolean).join(', ')}</td>
        <td style={{ whiteSpace: 'nowrap' }}><button className="ghost" onClick={() => setOpen(p)}>Edit</button>{' '}
          <button className="ghost" onClick={() => window.confirm(`Delete ${p.name}? Past orders keep their record.`) && act(async () => {
            const r = await q<any[]>(supabase.from('products').update({ is_deleted: true }).eq('id', p.id).select());
            if (!r.length) throw new Error('Not permitted'); list.reload();
          })}>Delete</button></td></tr>)}</tbody></table></div>}
    {list.data?.length === 0 && <p className="muted">No products found.</p>}
    <div className="row"><button className="ghost" disabled={!page} onClick={() => setPage(page - 1)}>Previous</button>
      <button className="ghost" disabled={(list.data?.length ?? 0) < 25} onClick={() => setPage(page + 1)}>Next</button></div>
  </>;
}

function ProductForm({ product, refs, onClose }: { product: any; refs: any; onClose: () => void }) {
  const [id, setId] = useState<string | undefined>(product.id);
  const [form, setForm] = useState<any>({ currency_code: refs.markets.find((m: any) => m.is_main)?.currency_code, is_available: true, ...product });
  const [specs, setSpecs] = useState<[string, string][]>(Object.entries(product.specifications ?? {}).map(([k, v]) => [k, String(v)]));
  const set = (k: string, v: unknown) => setForm((p: any) => ({ ...p, [k]: v }));
  const fields: Field[] = [
    { k: 'name', label: 'Product name', required: true }, { k: 'brand', label: 'Brand' }, { k: 'sku', label: 'SKU', required: true },
    { k: 'category_id', label: 'Category', type: 'select', required: true, options: options(refs.cats) },
    { k: 'subcategory_id', label: 'Subcategory', type: 'select', options: options(refs.subs.filter((s: any) => s.category_id === form.category_id)) },
    { k: 'currency_code', label: 'Price currency', type: 'select', required: true, options: options(refs.currencies, 'code', 'code') },
    { k: 'price', label: 'Selling price', type: 'number', required: true }, { k: 'discount_price', label: 'Discount price', type: 'number' },
    { k: 'item_condition', label: 'Condition' }, { k: 'warranty', label: 'Warranty' },
    { k: 'is_available', label: 'Available for sale', type: 'checkbox' }, { k: 'is_featured', label: 'Featured', type: 'checkbox' },
    { k: 'is_new_arrival', label: 'New arrival', type: 'checkbox' }, { k: 'description', label: 'Description', type: 'textarea' },
  ];
  const save = (e: FormEvent) => {
    e.preventDefault();
    act(async () => {
      const row: any = toRow(fields, form);
      for (const k of ['brand', 'description', 'warranty', 'item_condition']) row[k] ??= '';
      row.specifications = Object.fromEntries(specs.filter(([k, v]) => k.trim() && v.trim()));
      const saved = await q<any[]>(id ? supabase.from('products').update(row).eq('id', id).select() : supabase.from('products').insert(row).select());
      if (!saved.length) throw new Error('Not permitted');
      setId(saved[0].id); window.alert('Product saved');
    });
  };
  const suggested = specKeys[refs.cats.find((x: any) => x.id === form.category_id)?.name] ?? [];
  return <>
    <div className="row"><button className="ghost" onClick={onClose}>← All products</button></div>
    <h1>{id ? form.name : 'New product'}</h1>
    <form className="card grid" onSubmit={save}>
      {fields.map((f) => <FieldInput key={f.k} f={f} value={form[f.k]} onChange={(v) => set(f.k, v)} />)}
      <div className="wide" style={{ gridColumn: '1/-1' }}>
        <h2>Specifications</h2>
        {specs.map(([k, v], i) => <div className="row" key={i}>
          <input aria-label="Specification name" placeholder="Name" value={k} onChange={(e) => setSpecs(specs.map((s, n) => (n === i ? [e.target.value, s[1]] : s)))} />
          <input aria-label="Specification value" placeholder="Value" value={v} onChange={(e) => setSpecs(specs.map((s, n) => (n === i ? [s[0], e.target.value] : s)))} />
          <button type="button" className="ghost" onClick={() => setSpecs(specs.filter((_, n) => n !== i))}>Remove</button></div>)}
        <button type="button" className="ghost" onClick={() => setSpecs([...specs, ['', '']])}>Add specification</button>{' '}
        {suggested.length > 0 && <button type="button" className="ghost" onClick={() => setSpecs([...specs, ...suggested.filter((k) => !specs.some((s) => s[0] === k)).map((k) => [k, ''] as [string, string])])}>Use category template</button>}
      </div>
      <button type="submit">Save product</button>
    </form>
    {!id ? <p className="muted">Save the product to add images, variations, market prices and stock.</p> : <>
      <Images productId={id} />
      <Crud table="product_variants" title="Variations (stock is kept per variation)" order="sku" filter={['product_id', id]}
        transform={(r) => ({ ...r, size: r.size ?? '', colour: r.colour ?? '', material: r.material ?? '', ram: r.ram ?? '', storage: r.storage ?? '', price_adjustment: r.price_adjustment ?? 0 })}
        canDelete={false} fields={[
          { k: 'sku', label: 'SKU', required: true }, { k: 'size', label: 'Size' }, { k: 'colour', label: 'Colour' }, { k: 'material', label: 'Material' },
          { k: 'ram', label: 'RAM' }, { k: 'storage', label: 'Storage' }, { k: 'price_adjustment', label: 'Price +/-', type: 'number', def: 0 },
          { k: 'is_active', label: 'Active', type: 'checkbox', def: true }]} />
      <Crud table="product_prices" title="Market-specific prices (optional, in that market's currency)" order="business_location_id" keys={['product_id', 'business_location_id']}
        filter={['product_id', id]} fields={[
          { k: 'business_location_id', label: 'Market', type: 'select', required: true, options: options(refs.markets) },
          { k: 'price', label: 'Price', type: 'number', required: true }, { k: 'discount_price', label: 'Discount price', type: 'number' }]} />
      <p className="muted">Add stock for each variation and market on the Inventory page. A product appears in a market once stock has been recorded there.</p>
    </>}
  </>;
}

function Images({ productId }: { productId: string }) {
  const { data, error, reload } = useLoad(() => q<any[]>(supabase.from('product_images').select('*').eq('product_id', productId).order('sort')), [productId]);
  return (
    <section className="card">
      <h2 style={{ marginTop: 0 }}>Images</h2>
      <input type="file" multiple accept="image/jpeg,image/png,image/webp" aria-label="Upload product images" onChange={(e) => {
        const files = [...(e.target.files ?? [])]; e.target.value = '';
        act(async () => {
          let sort = Math.max(0, ...(data ?? []).map((i) => i.sort));
          for (const f of files) await q(supabase.from('product_images').insert({ product_id: productId, url: await uploadImage(f, `products/${productId}`), sort: ++sort }));
          await reload();
        });
      }} />
      <Status error={error} data={data} />
      <div className="row">{data?.map((i, n) => <div key={i.id}><img src={i.url} alt="" height={90} /><br />
        {n > 0 && <button className="ghost" onClick={() => act(async () => { await q(supabase.from('product_images').update({ sort: data[0].sort - 1 }).eq('id', i.id)); reload(); })}>Make main</button>}
        <button className="ghost" onClick={() => act(async () => { await q(supabase.from('product_images').delete().eq('id', i.id)); reload(); })}>Remove</button></div>)}</div>
    </section>
  );
}
