import type { Session } from '@supabase/supabase-js';
import { ReactElement, StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, NavLink, Route, Routes } from 'react-router-dom';
import { Access, AccessCtx, configured, q, supabase } from './lib';
import logo from './logo.svg';
import { Categories, Products } from './pages/Catalog';
import { Customers, Dashboard, Reports, Support } from './pages/Insights';
import { Delivery, Locations, Marketing, Settings, Staff } from './pages/Setup';
import { Inventory, OrderDetail, Orders } from './pages/Operations';
import './style.css';

// [path, label, permission needed, element, needs global (all-locations) permission]
const pages: [string, string, string | null, ReactElement, boolean?][] = [
  ['/', 'Dashboard', null, <Dashboard />],
  ['/orders', 'Orders', 'orders', <Orders />],
  ['/products', 'Products', 'catalog', <Products />, true],
  ['/categories', 'Categories', 'catalog', <Categories />, true],
  ['/inventory', 'Inventory', 'inventory', <Inventory />],
  ['/customers', 'Customers', 'customers', <Customers />],
  ['/support', 'Support', 'customers', <Support />, true],
  ['/marketing', 'Marketing', 'marketing', <Marketing />, true],
  ['/locations', 'Locations', 'locations', <Locations />],
  ['/delivery', 'Delivery', 'locations', <Delivery />],
  ['/reports', 'Reports', 'reports', <Reports />],
  ['/settings', 'Settings', 'settings', <Settings />],
  ['/staff', 'Staff & roles', 'roles', <Staff />, true],
];

function Login({ message }: { message?: string }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  return (
    <form className="login" onSubmit={async (e) => {
      e.preventDefault(); setError('');
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setError(error.message);
    }}>
      <img src={logo} alt="HASSAN AMANA VIJORA" />
      <h1 style={{ textAlign: 'center' }}>Administration</h1>
      {message && <p className="error">{message}</p>}
      <input type="email" required placeholder="Email" aria-label="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <input type="password" required placeholder="Password" aria-label="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
      <button type="submit">Sign in</button>
      {error && <p className="error">{error}</p>}
    </form>
  );
}

// Public page: Google Play requires a web address where customers can delete their account.
function DeleteAccount() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form className="login" onSubmit={async (e) => {
      e.preventDefault();
      if (!window.confirm('Delete your account permanently?')) return;
      setBusy(true); setMessage('');
      const signIn = await supabase.auth.signInWithPassword({ email, password });
      if (signIn.error) { setMessage(signIn.error.message); setBusy(false); return; }
      const { error } = await supabase.functions.invoke('delete-account', { method: 'POST' });
      const body = error ? await (error as any).context?.json?.().catch(() => null) : null;
      await supabase.auth.signOut({ scope: 'local' });
      setMessage(error ? body?.error ?? 'Could not delete the account. Please try again.' : 'Your account has been deleted.');
      setBusy(false);
    }}>
      <img src={logo} alt="HASSAN AMANA VIJORA" />
      <h1 style={{ textAlign: 'center' }}>Delete your account</h1>
      <p>This removes your sign-in, profile, saved addresses, wishlist and reviews. Order and payment records are kept for the business, without your name or contact details on the order.</p>
      <input type="email" required placeholder="Email" aria-label="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <input type="password" required placeholder="Password" aria-label="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
      <button type="submit" disabled={busy}>Delete my account</button>
      {message && <p role="status">{message}</p>}
    </form>
  );
}

// Public page: the store listings need a web address for the privacy policy.
function Privacy() {
  const [text, setText] = useState<string>();
  useEffect(() => {
    supabase.from('store_settings').select('value').eq('key', 'privacy_policy').maybeSingle()
      .then(({ data, error }) => setText(error ? 'Could not load this page. Please try again.' : data?.value || 'This page has not been published yet.'));
  }, []);
  return (
    <div style={{ maxWidth: 720, margin: '0 auto', padding: 24 }}>
      <h1>Privacy policy</h1>
      <p style={{ whiteSpace: 'pre-wrap' }}>{text ?? 'Loading…'}</p>
    </div>
  );
}

function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [access, setAccess] = useState<Access>();
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    setAccess(undefined);
    if (session) q<Access>(supabase.rpc('my_access')).then(setAccess, () => setAccess({ permissions: [], global: [] }));
  }, [session?.user.id]); // eslint-disable-line

  if (!configured) return <p className="login">Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (see the installation guide).</p>;
  if (session === undefined || (session && !access)) return <p className="login">Loading…</p>;
  if (!session) return <Login />;
  if (!access!.permissions.length) return <div className="login"><p>This account has no administration access.</p><button onClick={() => supabase.auth.signOut()}>Sign out</button></div>;
  const allowed = pages.filter(([, , perm, , global]) => !perm || (global ? access!.global : access!.permissions).includes(perm));
  return (
    <AccessCtx.Provider value={access!}>
      <BrowserRouter>
        <div className="layout">
          <nav><img src={logo} alt="" /><b>HASSAN AMANA VIJORA</b>
            {allowed.map(([to, label]) => <NavLink key={to} to={to} end={to === '/'}>{label}</NavLink>)}
            <button onClick={() => supabase.auth.signOut()}>Sign out</button>
          </nav>
          <main><Routes>
            {allowed.map(([to, , , el]) => <Route key={to} path={to} element={el} />)}
            {access!.permissions.includes('orders') && <Route path="/orders/:id" element={<OrderDetail />} />}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes></main>
        </div>
      </BrowserRouter>
    </AccessCtx.Provider>
  );
}
createRoot(document.getElementById('root')!).render(<StrictMode>{window.location.pathname === '/delete-account' ? <DeleteAccount /> : window.location.pathname === '/privacy' ? <Privacy /> : <App />}</StrictMode>);
