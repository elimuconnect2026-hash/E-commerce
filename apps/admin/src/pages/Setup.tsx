import { ReactElement, useEffect, useState } from 'react';
import { act, Crud, FieldInput, Field, options, q, Status, supabase, useAccess, useLoad } from '../lib';

const useRefs = () => useLoad(async () => {
  const get = (t: string, order = 'name') => q<any[]>(supabase.from(t).select('*').order(order));
  const [currencies, countries, markets, regions, cities, districts, zones, methods, products, categories] = await Promise.all([
    get('currencies', 'code'), get('countries'), get('business_locations'), get('regions'), get('cities'), get('districts'),
    get('delivery_zones'), get('delivery_methods'), q<any[]>(supabase.from('products').select('id,name').eq('is_deleted', false).order('name').limit(1000)), get('categories', 'sort')]);
  return { currencies, countries, markets, regions, cities, districts, zones, methods, products, categories };
});
const codes = (r: any) => options(r?.currencies, 'code', 'code');
const name: Field = { k: 'name', label: 'Name', required: true };
const active: Field = { k: 'is_active', label: 'Active', type: 'checkbox', def: true };

function Tabs({ tabs }: { tabs: Record<string, () => ReactElement> }) {
  const [tab, setTab] = useState(Object.keys(tabs)[0]);
  return <><div className="row">{Object.keys(tabs).map((t) => <button key={t} className={t === tab ? '' : 'ghost'} onClick={() => setTab(t)}>{t}</button>)}</div>{tabs[tab]()}</>;
}

export function Locations() {
  const refs = useRefs();
  const r = refs.data;
  const { global } = useAccess();
  if (!r) return <Status {...refs} />;
  const sel = (k: string, label: string, rows: any[], required = true): Field => ({ k, label, type: 'select', required, options: options(rows) });
  return <>
    <h1>Locations</h1>
    <p className="muted">A market is an operating location with its own stock, currency, delivery and payment settings. Regions are assigned to a market. Reload this page after adding a record to use it in other lists.</p>
    <Tabs tabs={{
      Markets: () => <>
        {global.includes('locations') && <div className="card"><label style={{ maxWidth: 320 }}>Main business location
          <select value={r.markets.find((m) => m.is_main)?.id ?? ''} onChange={(e) => act(async () => { await q(supabase.rpc('set_main_location', { p_location: e.target.value })); await refs.reload(); })}>
            {r.markets.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label></div>}
        <Crud key="m" table="business_locations" title="Markets" order="name" canDelete={false} fields={[name, sel('country_id', 'Country', r.countries),
          { k: 'currency_code', label: 'Currency', type: 'select', required: true, options: codes(r) }, active]} />
        <Crud key="ls" table="location_settings" title="Location-specific settings (readable by the app: never store secrets here)" order="key" keys={['business_location_id', 'key']} transform={(x) => ({ ...x, value: x.value ?? '' })}
          fields={[sel('business_location_id', 'Market', r.markets), { k: 'key', label: 'Setting', required: true }, { k: 'value', label: 'Value', required: true }]} />
      </>,
      Countries: () => <Crud key="c" table="countries" title="Countries" fields={[name, { k: 'iso_code', label: 'ISO code' }, { k: 'currency_code', label: 'Default currency', type: 'select', required: true, options: codes(r) }, active]} />,
      Regions: () => <Crud key="r" table="regions" title="Regions" fields={[name, sel('country_id', 'Country', r.countries), sel('business_location_id', 'Served by market', r.markets, false), active]} />,
      Cities: () => <Crud key="ci" table="cities" title="Cities" fields={[name, sel('region_id', 'Region', r.regions), active]} />,
      Districts: () => <Crud key="d" table="districts" title="Districts" fields={[name, sel('region_id', 'Region', r.regions), sel('city_id', 'City', r.cities, false), active]} />,
      Currencies: () => <>
        <Crud key="cu" table="currencies" title="Currencies" order="code" keys={['code']} canDelete={false} fields={[{ k: 'code', label: 'Code (3 letters)', required: true }, name, { k: 'symbol', label: 'Symbol', required: true }, { k: 'decimals', label: 'Decimals', type: 'number', def: 2 }, active]} />
        <Crud key="er" table="exchange_rates" title="Exchange rates (1 base = rate × quote). The newest effective rate is used." order="effective_at" fields={[
          { k: 'base_code', label: 'Base', type: 'select', required: true, options: codes(r) }, { k: 'quote_code', label: 'Quote', type: 'select', required: true, options: codes(r) },
          { k: 'rate', label: 'Rate', type: 'number', required: true }, { k: 'source', label: 'Source', def: 'administrator' }, { k: 'effective_at', label: 'Effective from', type: 'datetime' }]} />
      </>,
    }} />
  </>;
}

export function Delivery() {
  const refs = useRefs();
  const r = refs.data;
  if (!r) return <Status {...refs} />;
  const sel = (k: string, label: string, rows: any[], required = false): Field => ({ k, label, type: 'select', required, options: options(rows) });
  return <>
    <h1>Delivery</h1>
    <p className="muted">1. Create methods. 2. Create zones for a market (leave region, city and district empty to cover the whole market). 3. Set a charge and delivery time for each zone and method. The most specific zone wins.</p>
    <Tabs tabs={{
      Methods: () => <Crud key="m" table="delivery_methods" title="Delivery methods" transform={(x) => ({ ...x, description: x.description ?? '' })} fields={[name, { k: 'description', label: 'Description' }, active]} />,
      Zones: () => <Crud key="z" table="delivery_zones" title="Delivery zones" fields={[name, sel('business_location_id', 'Market', r.markets, true), sel('region_id', 'Region', r.regions), sel('city_id', 'City', r.cities), sel('district_id', 'District', r.districts), active]} />,
      Charges: () => <Crud key="ra" table="delivery_rates" title="Charges and delivery times" order="zone_id" fields={[sel('zone_id', 'Zone', r.zones, true), sel('method_id', 'Method', r.methods, true),
        { k: 'fee', label: "Charge (market currency)", type: 'number', required: true }, { k: 'free_over', label: 'Free above', type: 'number' },
        { k: 'min_days', label: 'Min days', type: 'number', def: 0 }, { k: 'max_days', label: 'Max days', type: 'number', def: 1 }, active]} />,
    }} />
  </>;
}

export function Marketing() {
  const refs = useRefs();
  const r = refs.data;
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [type, setType] = useState('promotion');
  if (!r) return <Status {...refs} />;
  const product: Field = { k: 'product_id', label: 'Product', type: 'select', options: options(r.products) };
  return <>
    <h1>Marketing</h1>
    <p className="muted">Featured products and new arrivals are switched on from each product's page.</p>
    <Tabs tabs={{
      Banners: () => <Crud key="b" table="banners" title="Promotional banners" order="sort" transform={(x) => ({ ...x, subtitle: x.subtitle ?? '', sort: x.sort ?? 0 })} fields={[
        { k: 'title', label: 'Title', required: true }, { k: 'subtitle', label: 'Subtitle' }, { k: 'image_url', label: 'Image', type: 'image' }, product,
        { k: 'category_id', label: 'Category', type: 'select', options: options(r.categories) }, { k: 'business_location_id', label: 'Market (empty = all)', type: 'select', options: options(r.markets) },
        { k: 'sort', label: 'Order', type: 'number', def: 0 }, active]} />,
      Coupons: () => <Crud key="c" table="coupons" title="Discount coupons" order="code" transform={(x) => ({ ...x, code: x.code?.toUpperCase(), min_subtotal: x.min_subtotal ?? 0, per_user_limit: x.per_user_limit ?? 1 })} fields={[
        { k: 'code', label: 'Code', required: true }, { k: 'percent_off', label: '% off', type: 'number' }, { k: 'amount_off', label: 'or amount off', type: 'number' },
        { k: 'currency_code', label: 'Currency (for amounts)', type: 'select', options: codes(r) }, { k: 'min_subtotal', label: 'Minimum order', type: 'number', def: 0 },
        { k: 'max_uses', label: 'Total uses', type: 'number' }, { k: 'per_user_limit', label: 'Per customer', type: 'number', def: 1 }, { k: 'ends_at', label: 'Ends', type: 'datetime' }, active]} />,
      'Flash sales': () => <Crud key="f" table="flash_sales" title="Flash sales" order="starts_at" fields={[{ ...product, required: true },
        { k: 'discount_percent', label: '% off', type: 'number', required: true }, { k: 'starts_at', label: 'Starts', type: 'datetime', required: true }, { k: 'ends_at', label: 'Ends', type: 'datetime', required: true }, active]} />,
      Campaigns: () => <div className="card"><h2 style={{ marginTop: 0 }}>Send a campaign</h2>
        <p className="muted">Reaches only customers who turned offers on. It appears in their notifications and is pushed to phones when push is set up.</p>
        <div className="row"><select aria-label="Type" value={type} onChange={(e) => setType(e.target.value)}><option value="promotion">Promotional offer</option><option value="new_product">New products</option></select>
          <input aria-label="Title" placeholder="Title" maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} />
          <input aria-label="Message" placeholder="Message" maxLength={500} style={{ flex: 1 }} value={body} onChange={(e) => setBody(e.target.value)} />
          <button disabled={!title || !body} onClick={() => window.confirm('Send now?') && act(async () => { const n = await q(supabase.rpc('send_promotion', { p_title: title, p_body: body, p_type: type })); setTitle(''); setBody(''); window.alert(`Sent to ${n} customer(s)`); })}>Send</button></div></div>,
      Reviews: () => <Reviews />,
    }} />
  </>;
}
function Reviews() {
  const list = useLoad(() => q<any[]>(supabase.from('reviews').select('*,products(name)').order('created_at', { ascending: false }).limit(100)));
  return <div className="card"><Status {...list} />{list.data?.length === 0 && <p className="muted">No reviews yet.</p>}
    {list.data?.map((r) => <div className="row" key={r.id}><span style={{ flex: 1 }}>{r.products?.name} · {'★'.repeat(r.rating)} · {r.author_name}: {r.comment}</span>
      <button className="ghost" onClick={() => act(async () => { await q(supabase.from('reviews').update({ is_hidden: !r.is_hidden }).eq('id', r.id)); list.reload(); })}>{r.is_hidden ? 'Show' : 'Hide'}</button></div>)}</div>;
}

const settingFields: Field[] = [
  { k: 'store_name', label: 'Store name' }, { k: 'logo_url', label: 'Logo', type: 'image' }, { k: 'support_phone', label: 'Phone' },
  { k: 'support_whatsapp', label: 'WhatsApp number (with country code)' }, { k: 'support_email', label: 'Email' }, { k: 'business_address', label: 'Business address' },
  { k: 'about', label: 'About us', type: 'textarea' }, { k: 'faq', label: 'FAQ (question on the first line, answer below, blank line between entries)', type: 'textarea' },
  { k: 'privacy_policy', label: 'Privacy policy', type: 'textarea' }, { k: 'terms', label: 'Terms and conditions (include cancellation and refund policy)', type: 'textarea' },
];
export function Settings() {
  const refs = useRefs();
  const { global } = useAccess();
  const load = useLoad(() => q<any[]>(supabase.from('store_settings').select('*')));
  const [form, setForm] = useState<Record<string, string>>({});
  useEffect(() => { if (load.data) setForm(Object.fromEntries(load.data.map((r) => [r.key, r.value]))); }, [load.data]);
  return <>
    <h1>Business settings</h1>
    <Status {...load} />
    {global.includes('settings') && <form className="card grid" onSubmit={(e) => { e.preventDefault(); act(async () => {
      await q(supabase.from('store_settings').upsert(settingFields.map((f) => ({ key: f.k, value: form[f.k] ?? '', updated_at: new Date().toISOString() }))));
      window.alert('Saved'); }); }}>
      {settingFields.map((f) => <FieldInput key={f.k} f={f} value={form[f.k]} onChange={(v) => setForm((p) => ({ ...p, [f.k]: v }))} />)}
      <button type="submit">Save settings</button>
    </form>}
    {refs.data && <Crud table="payment_methods" title="Payment methods per market" order="name"
      transform={(x) => ({ ...x, instructions: x.instructions ?? '' })} fields={[
        { k: 'name', label: 'Name shown to customer', required: true }, { k: 'business_location_id', label: 'Market', type: 'select', required: true, options: options(refs.data.markets) },
        { k: 'kind', label: 'Type', type: 'select', required: true, options: [{ value: 'cash_on_delivery', label: 'Cash on delivery' }, { value: 'bank_transfer', label: 'Bank transfer (manual check)' }, { value: 'mobile_money', label: 'Mobile money (manual check)' }, { value: 'card', label: 'Card (needs gateway; cannot be enabled yet)' }] },
        { k: 'instructions', label: 'Payment instructions', type: 'textarea' }, { k: 'is_enabled', label: 'Enabled', type: 'checkbox' }]} />}
    <p className="muted">Delivery charges are on the Delivery page; currency and location on the Locations page.</p>
  </>;
}

export function Staff() {
  const markets = useLoad(() => q<any[]>(supabase.from('business_locations').select('id,name')));
  const list = useLoad(() => q<any[]>(supabase.from('user_roles').select('*,profiles(full_name,email),business_locations(name)').neq('role', 'customer').order('created_at')));
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('store_manager');
  const [location, setLocation] = useState('');
  const roles = ['super_admin', 'administrator', 'store_manager', 'inventory_manager', 'order_manager', 'delivery'];
  return <>
    <h1>Staff and roles</h1>
    <form className="card grid" onSubmit={(e) => { e.preventDefault(); act(async () => {
      await q(supabase.rpc('grant_role', { p_email: email, p_role: role, p_location: role === 'super_admin' ? null : location || null })); setEmail(''); list.reload(); }); }}>
      <label>Email of a registered account<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
      <label>Role<select value={role} onChange={(e) => setRole(e.target.value)}>{roles.map((r) => <option key={r} value={r}>{r.replace(/_/g, ' ')}</option>)}</select></label>
      <label>Location<select value={location} onChange={(e) => setLocation(e.target.value)}><option value="">All locations</option>{options(markets.data).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
      <button type="submit">Grant role</button>
    </form>
    <Status {...list} />
    {list.data && <table><thead><tr><th>Person</th><th>Role</th><th>Location</th><th /></tr></thead><tbody>
      {list.data.map((r) => <tr key={r.id}><td>{r.profiles?.full_name} <span className="muted">{r.profiles?.email}</span></td><td>{r.role.replace(/_/g, ' ')}</td><td>{r.business_locations?.name ?? 'All'}</td>
        <td><button className="ghost" onClick={() => window.confirm('Remove this role?') && act(async () => { await q(supabase.rpc('revoke_role', { p_id: r.id })); list.reload(); })}>Remove</button></td></tr>)}
    </tbody></table>}
  </>;
}
