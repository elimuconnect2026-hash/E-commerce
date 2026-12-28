import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { act, money, nice, q, Status, supabase, useLoad } from '../lib';

export function Inventory() {
  const markets = useLoad(() => q<any[]>(supabase.from('business_locations').select('id,name,is_main').order('name')));
  const [picked, setPicked] = useState('');
  const [search, setSearch] = useState('');
  const [low, setLow] = useState(false);
  const market = picked || markets.data?.find((m) => m.is_main)?.id;
  const list = useLoad(async () => {
    if (!market) return [];
    const [variants, stock] = await Promise.all([
      q<any[]>(supabase.from('product_variants').select('*,products!inner(name,is_deleted)').eq('products.is_deleted', false).order('sku').limit(1000)),
      q<any[]>(supabase.from('location_inventory').select('*').eq('business_location_id', market).limit(1000)),
    ]);
    return variants.map((v) => ({ ...v, row: stock.find((s) => s.variant_id === v.id) }));
  }, [market]);
  const rows = list.data?.filter((v) => `${v.products.name} ${v.sku}`.toLowerCase().includes(search.toLowerCase()) && (!low || (v.row && v.row.quantity <= v.row.low_stock_threshold)));
  const adjust = (v: any) => {
    const n = window.prompt(`Change stock of ${v.products.name} (${v.sku}). Use a negative number to remove.`);
    if (n === null) return;
    const change = Number(n);
    if (!Number.isInteger(change)) return window.alert('Enter a whole number');
    const reason = window.prompt('Reason (for the stock record)');
    if (reason) act(async () => { await q(supabase.rpc('adjust_stock', { p_variant: v.id, p_location: market, p_change: change, p_reason: reason })); await list.reload(); });
  };
  return <>
    <h1>Inventory</h1>
    <div className="row">
      <select aria-label="Market" value={market ?? ''} onChange={(e) => setPicked(e.target.value)}>{markets.data?.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
      <input placeholder="Search product or SKU" aria-label="Search stock" value={search} onChange={(e) => setSearch(e.target.value)} />
      <label style={{ flexDirection: 'row' }}><input type="checkbox" checked={low} onChange={(e) => setLow(e.target.checked)} /> Low stock only</label>
    </div>
    <Status {...list} />
    {rows && <div className="scroll"><table><thead><tr><th>Product</th><th>SKU</th><th>Variation</th><th>In stock</th><th /></tr></thead><tbody>
      {rows.map((v) => <tr key={v.id}><td>{v.products.name}</td><td>{v.sku}</td><td>{[v.size, v.colour, v.material, v.ram, v.storage].filter(Boolean).join(' / ') || '—'}</td>
        <td className={v.row && v.row.quantity <= v.row.low_stock_threshold ? 'error' : ''}>{v.row ? v.row.quantity : 'Not stocked'}</td>
        <td><button className="ghost" onClick={() => adjust(v)}>Adjust</button></td></tr>)}
    </tbody></table></div>}
  </>;
}

const statuses = ['pending', 'confirmed', 'processing', 'shipped', 'out_for_delivery', 'delivered', 'cancelled', 'refunded'];
const next: Record<string, string[]> = { pending: ['confirmed', 'cancelled'], confirmed: ['processing', 'cancelled'], processing: ['shipped', 'cancelled'], shipped: ['out_for_delivery'], out_for_delivery: ['delivered'] };

export function Orders() {
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(0);
  const list = useLoad(() => {
    let query = supabase.from('orders').select('*,business_locations(name)').order('created_at', { ascending: false }).range(page * 30, page * 30 + 29);
    if (status) query = query.eq('status', status);
    return q<any[]>(query);
  }, [status, page]);
  return <>
    <h1>Orders</h1>
    <div className="row">
      <select aria-label="Status filter" value={status} onChange={(e) => { setStatus(e.target.value); setPage(0); }}><option value="">All statuses</option>{statuses.map((s) => <option key={s} value={s}>{nice(s)}</option>)}</select>
      <button className="ghost" onClick={list.reload}>Refresh</button>
    </div>
    <Status {...list} />
    {list.data && <div className="scroll"><table><thead><tr><th>Order</th><th>Date</th><th>Customer</th><th>Location</th><th>Total</th><th>Status</th><th>Payment</th></tr></thead><tbody>
      {list.data.map((o) => <tr key={o.id}><td><Link to={`/orders/${o.id}`}>#{o.order_no}</Link>{o.cancel_requested_at && !['cancelled', 'refunded'].includes(o.status) && <div className="error">Cancel requested</div>}</td>
        <td>{new Date(o.created_at).toLocaleString()}</td><td>{o.customer_name}<div className="muted">{o.customer_phone}</div></td><td>{o.business_locations?.name}</td>
        <td>{money(o.total, o.currency_code)}</td><td><span className="pill">{nice(o.status)}</span></td><td>{o.payment_status}</td></tr>)}
    </tbody></table></div>}
    {list.data?.length === 0 && <p className="muted">No orders.</p>}
    <div className="row"><button className="ghost" disabled={!page} onClick={() => setPage(page - 1)}>Previous</button><button className="ghost" disabled={(list.data?.length ?? 0) < 30} onClick={() => setPage(page + 1)}>Next</button></div>
  </>;
}

export function OrderDetail() {
  const { id } = useParams();
  const load = useLoad(async () => {
    const o = await q<any>(supabase.from('orders').select('*,order_items(*),payments(*,transactions(*)),order_events(*),payment_methods(name)').eq('id', id).single());
    return { o, staff: await q<any[]>(supabase.rpc('list_delivery_staff', { p_location: o.business_location_id })) };
  }, [id]);
  if (!load.data) return <Status {...load} />;
  const { o, staff } = load.data;
  const pay = Array.isArray(o.payments) ? o.payments[0] : o.payments;
  const run = (fn: string, args: object) => act(async () => { await q(supabase.rpc(fn, args)); await load.reload(); });
  const a = o.shipping_address;
  const open = !['delivered', 'cancelled', 'refunded'].includes(o.status);
  const pickup = !!a.pickup;
  const steps = pickup && o.status === 'shipped' ? ['delivered'] : next[o.status] ?? [];
  const stepName = (s: string) => (pickup && s === 'shipped' ? 'ready for pickup' : pickup && s === 'delivered' ? 'collected' : nice(s));
  return <>
    <div className="row noprint"><Link to="/orders">← All orders</Link><button className="ghost" onClick={() => window.print()}>Print</button></div>
    <h1>Order #{o.order_no} <span className="pill">{stepName(o.status)}</span></h1>
    {o.cancel_requested_at && open && <p className="error">The customer asked to cancel: {o.cancel_reason || 'no reason given'}</p>}
    <div className="stats">
      <div className="card">Customer<div>{a.recipient}<br />{a.phone}</div></div>
      {pickup ? <div className="card">Pick up at shop<div>The customer will collect this order. No delivery needed.</div></div> : <div className="card">Deliver to<div>{[a.street, a.area, a.district, a.region, a.country].filter(Boolean).join(', ')}<br /><span className="muted">{a.notes}</span>
        {a.latitude != null && a.longitude != null && <><br /><a href={`https://www.google.com/maps?q=${a.latitude},${a.longitude}`} target="_blank" rel="noreferrer">Open customer pin in Maps</a></>}</div></div>}
      <div className="card">{o.delivery_method_name}<div>{o.estimated_min} – {o.estimated_max}<br /><span className="muted">{o.delivery_note}</span></div></div>
    </div>
    <div className="card scroll"><table><thead><tr><th>Item</th><th>SKU</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead><tbody>
      {o.order_items.map((i: any) => <tr key={i.id}><td>{i.product_name} <span className="muted">{i.variant_label}</span></td><td>{i.sku}</td><td>{i.quantity}</td><td>{money(i.unit_price, o.currency_code)}</td><td>{money(i.line_total, o.currency_code)}</td></tr>)}
    </tbody></table>
      <p>Subtotal {money(o.subtotal, o.currency_code)} · Discount {money(o.discount, o.currency_code)} · Delivery {money(o.delivery_fee, o.currency_code)} · <b>Total {money(o.total, o.currency_code)}</b></p></div>
    <div className="card noprint"><h2 style={{ marginTop: 0 }}>Fulfilment</h2>
      <div className="row">{steps.map((s) => <button key={s} className={s === 'cancelled' ? 'ghost' : ''} onClick={() => {
        const note = s === 'delivered' ? window.prompt(pickup ? 'Who collected the order?' : 'Delivery confirmation: who received it?') : s === 'cancelled' ? window.prompt('Reason for cancelling') : '';
        if (note !== null) run('update_order_status', { p_order: o.id, p_status: s, p_note: note });
      }}>Mark {stepName(s)}</button>)}</div>
      {open && !pickup && <label style={{ maxWidth: 300 }}>Delivery person
        <select value={o.delivery_user_id ?? ''} onChange={(e) => run('assign_delivery', { p_order: o.id, p_user: e.target.value || null })}>
          <option value="">Not assigned</option>{staff.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}</select></label>}
    </div>
    <div className="card"><h2 style={{ marginTop: 0 }}>Payment: {o.payment_methods?.name} <span className="pill">{o.payment_status}</span></h2>
      {pay?.customer_reference && <p>Customer's reference: <b>{pay.customer_reference}</b>. Check it against your statement before confirming.</p>}
      <div className="row noprint">
        {!['paid', 'refunded'].includes(o.payment_status) && !['cancelled', 'refunded'].includes(o.status) && <>
          <button onClick={() => {
            const cod = o.payment_kind === 'cash_on_delivery';
            const ref = window.prompt(cod ? 'Confirm the cash was received. Receipt number (optional):' : 'Enter the reference exactly as shown on your statement:', cod ? '' : pay?.customer_reference ?? '');
            if (ref !== null) run('record_payment', { p_order: o.id, p_received: true, p_reference: ref });
          }}>Confirm money received</button>
          <button className="ghost" onClick={() => window.confirm('Mark this payment as not received?') && run('record_payment', { p_order: o.id, p_received: false, p_reference: '' })}>Not received</button>
        </>}
        {o.payment_status === 'paid' && ['cancelled', 'delivered'].includes(o.status) && <button onClick={() => {
          const ref = window.prompt('Send the refund through your bank or mobile money first, then enter its reference here:');
          if (ref) run('record_refund', { p_order: o.id, p_reference: ref });
        }}>Record refund</button>}
      </div>
      {pay?.transactions?.map((t: any) => <div key={t.id} className="muted">{new Date(t.created_at).toLocaleString()} · {nice(t.type)} · {money(t.amount, o.currency_code)} {t.reference}</div>)}
    </div>
    <div className="card"><h2 style={{ marginTop: 0 }}>History</h2>{[...o.order_events].sort((x: any, y: any) => x.id - y.id).map((e: any) => <div key={e.id}>{new Date(e.created_at).toLocaleString()} · {nice(e.status)} <span className="muted">{e.note}</span></div>)}</div>
  </>;
}
