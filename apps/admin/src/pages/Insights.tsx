import { useState } from 'react';
import { act, downloadCsv, money, nice, options, q, Status, supabase, useAccess, useLoad } from '../lib';

// calendar day in the store's time zone, matching how the database groups sales
const storeDay = (ms: number) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Dar_es_Salaam' }).format(ms);

export function Dashboard() {
  const { permissions } = useAccess();
  const stats = useLoad(() => q<any>(supabase.rpc('dashboard_stats')));
  const sales = useLoad(async () => {
    if (!permissions.includes('reports')) return [];
    return q<any[]>(supabase.rpc('report_sales', { p_from: storeDay(Date.now() - 13 * 86400000), p_to: storeDay(Date.now()) }));
  });
  const s = stats.data;
  const amounts = (o: Record<string, number>) => Object.entries(o).map(([c, v]) => money(v, c)).join(' · ') || '0';
  const byDay = [...Array(14)].map((_, i) => {
    const d = storeDay(Date.now() - (13 - i) * 86400000);
    return { d, n: (sales.data ?? []).filter((r) => r.period === d).reduce((a, r) => a + Number(r.orders), 0) };
  });
  const max = Math.max(1, ...byDay.map((x) => x.n));
  return <>
    <h1>Dashboard</h1>
    <Status {...stats} />
    {s && <div className="stats">
      {([['Revenue (money received)', amounts(s.revenue)], ['Sales (order value)', amounts(s.sales)], ['Total orders', s.orders], ['Pending orders', s.pending],
        ['Customers', s.customers], ['Products', s.products], ['Low-stock items', s.low_stock]] as const).map(([k, v]) => <div className="card" key={k}>{k}<strong>{v}</strong></div>)}
    </div>}
    {permissions.includes('reports') && <div className="card"><h2 style={{ marginTop: 0 }}>Orders, last 14 days</h2>
      <div className="bars" role="img" aria-label={byDay.map((x) => `${x.d}: ${x.n}`).join(', ')}>{byDay.map((x) => <div key={x.d} title={`${x.d}: ${x.n} orders`} style={{ height: `${(x.n / max) * 100}%` }} />)}</div>
      <div className="row muted" style={{ justifyContent: 'space-between', margin: 0 }}><span>{byDay[0].d}</span><span>Peak: {Math.max(...byDay.map((x) => x.n))}</span><span>{byDay[13].d}</span></div>
    </div>}
  </>;
}

export function Reports() {
  const [from, setFrom] = useState(storeDay(Date.now() - 30 * 86400000));
  const [to, setTo] = useState(storeDay(Date.now()));
  const [grain, setGrain] = useState('day');
  const [location, setLocation] = useState('');
  const markets = useLoad(() => q<any[]>(supabase.from('business_locations').select('id,name')));
  const data = useLoad(async () => {
    const args = { p_from: from, p_to: to, p_location: location || null };
    const [sales, best, customers] = await Promise.all([q<any[]>(supabase.rpc('report_sales', { ...args, p_grain: grain })),
      q<any[]>(supabase.rpc('report_best_sellers', args)), q<any[]>(supabase.rpc('report_customers'))]);
    return { sales, best, customers };
  }, [from, to, grain, location]);
  const table = (title: string, rows: any[]) => <div className="card">
    <div className="row" style={{ justifyContent: 'space-between' }}><h2 style={{ margin: 0 }}>{title}</h2><button className="ghost" onClick={() => downloadCsv(title.toLowerCase().replace(/ /g, '-'), rows)}>Export CSV</button></div>
    {!rows.length ? <p className="muted">No data for this selection.</p> : <div className="scroll"><table><thead><tr>{Object.keys(rows[0]).map((k) => <th key={k}>{nice(k)}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}>{Object.values(r).map((v: any, n) => <td key={n}>{v}</td>)}</tr>)}</tbody></table></div>}
  </div>;
  return <>
    <h1>Reports</h1>
    <div className="row">
      <label>From<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
      <label>To<input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
      <label>Group by<select value={grain} onChange={(e) => setGrain(e.target.value)}><option value="day">Daily</option><option value="week">Weekly</option><option value="month">Monthly</option><option value="year">Annual</option></select></label>
      <label>Location<select value={location} onChange={(e) => setLocation(e.target.value)}><option value="">All</option>{options(markets.data).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
    </div>
    <Status {...data} />
    {data.data && <>{table('Sales by location', data.data.sales)}{table('Best selling products', data.data.best)}{table('Customer report', data.data.customers)}</>}
  </>;
}

export function Customers() {
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState('');
  const list = useLoad(() => {
    let query = supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(100);
    const term = search.replace(/[,()%*\\]/g, ' ').trim();
    if (term) query = query.or(`full_name.ilike.%${term}%,email.ilike.%${term}%,phone.ilike.%${term}%`);
    return q<any[]>(query);
  }, [search]);
  const orders = useLoad(async () => (open ? q<any[]>(supabase.from('orders').select('id,order_no,status,total,currency_code,created_at').eq('user_id', open).order('created_at', { ascending: false })) : []), [open]);
  return <>
    <h1>Customers</h1>
    <div className="row"><input placeholder="Search name, email, phone" aria-label="Search customers" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
    <Status {...list} />
    {list.data && <div className="scroll"><table><thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Joined</th><th>Account</th><th /></tr></thead><tbody>
      {list.data.map((p) => <tr key={p.id}><td>{p.full_name}</td><td>{p.email}</td><td>{p.phone}</td><td>{p.created_at.slice(0, 10)}</td><td>{p.is_active ? 'Active' : <span className="error">Disabled</span>}</td>
        <td style={{ whiteSpace: 'nowrap' }}><button className="ghost" onClick={() => setOpen(p.id)}>Orders</button>{' '}
          <button className="ghost" onClick={() => window.confirm(`${p.is_active ? 'Disable' : 'Enable'} ${p.email}?`) && act(async () => { await q(supabase.rpc('set_account_active', { p_user: p.id, p_active: !p.is_active })); list.reload(); })}>{p.is_active ? 'Disable' : 'Enable'}</button></td></tr>)}
    </tbody></table></div>}
    {open && <div className="card"><h2 style={{ marginTop: 0 }}>Orders of {list.data?.find((p) => p.id === open)?.email}</h2>
      {orders.data?.length ? orders.data.map((o) => <div key={o.id}><a href={`/orders/${o.id}`}>#{o.order_no}</a> · {nice(o.status)} · {money(o.total, o.currency_code)} · {o.created_at.slice(0, 10)}</div>) : <p className="muted">No orders you can view.</p>}</div>}
  </>;
}

export function Support() {
  const list = useLoad(() => q<any[]>(supabase.from('support_tickets').select('*,profiles(full_name,email,phone),orders(order_no)').order('created_at', { ascending: false }).limit(100)));
  const [reply, setReply] = useState<Record<string, string>>({});
  const send = (t: any, status: string) => act(async () => {
    const r = await q<any[]>(supabase.from('support_tickets').update({ reply: reply[t.id] ?? t.reply, status }).eq('id', t.id).select());
    if (!r.length) throw new Error('Not permitted'); list.reload();
  });
  return <>
    <h1>Customer support</h1>
    <Status {...list} />
    {list.data?.length === 0 && <p className="muted">No inquiries yet.</p>}
    {list.data?.map((t) => <div className="card" key={t.id}>
      <b>{t.subject}</b> <span className="pill">{t.status}</span>{t.orders && <span className="muted"> Order #{t.orders.order_no}</span>}
      <div className="muted">{t.profiles?.full_name} · {t.profiles?.email} · {t.profiles?.phone} · {new Date(t.created_at).toLocaleString()}</div>
      <p style={{ whiteSpace: 'pre-wrap' }}>{t.message}</p>
      <textarea aria-label="Reply" style={{ width: '100%' }} value={reply[t.id] ?? t.reply} onChange={(e) => setReply({ ...reply, [t.id]: e.target.value })} />
      <div className="row"><button onClick={() => send(t, 'answered')}>Send reply</button><button className="ghost" onClick={() => send(t, 'closed')}>Close</button></div>
    </div>)}
  </>;
}
