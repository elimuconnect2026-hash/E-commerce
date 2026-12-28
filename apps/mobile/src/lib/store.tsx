import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session } from '@supabase/supabase-js';
import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { registerCurrencies } from './format';
import { Lang, setCurrentLang } from './i18n';
import { q, supabase } from './supabase';
import { announcePayments } from './paymentAlerts';

export type Place = { countryId: string; regionId: string; cityId: string | null; districtId: string; marketId: string; label: string };
export type Checkout = { addressId?: string; methodId?: string; pickup?: boolean; paymentId?: string; coupon: string; key?: string };
type Store = {
  lang: Lang; setLang: (l: Lang) => void;
  ready: boolean; session: Session | null; place: Place | null; setPlace: (p: Place) => Promise<void>;
  onboarded: boolean; finishOnboarding: () => void;
  settings: Record<string, string>; reloadSettings: () => Promise<void>; wishlist: string[]; toggleWishlist: (id: string) => Promise<void>;
  cartCount: number; unread: number; refresh: () => Promise<void>;
  checkout: Checkout; setCheckout: (c: Partial<Checkout>) => void;
};
const Ctx = createContext<Store>(null as never);
export const useStore = () => useContext(Ctx);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [lang, setLangState] = useState<Lang>('sw');
  setCurrentLang(lang);
  const [session, setSession] = useState<Session | null>(null);
  const [place, setPlaceState] = useState<Place | null>(null);
  const [onboarded, setOnboarded] = useState(false);
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [cartCount, setCartCount] = useState(0);
  const [unread, setUnread] = useState(0);
  const [checkout, setCheckoutState] = useState<Checkout>({ coupon: '' });
  const setCheckout = useCallback((c: Partial<Checkout>) => setCheckoutState((p) => ({ ...p, ...c })), []);

  const reloadSettings = useCallback(async () => {
    const rows = await q<{ key: string; value: string }[]>(supabase.from('store_settings').select('key,value'));
    setSettings(Object.fromEntries(rows.map((r) => [r.key, r.value])));
  }, []);

  useEffect(() => {
    (async () => {
      const [saved, seen] = await Promise.all([AsyncStorage.getItem('place'), AsyncStorage.getItem('onboarded')]).catch(() => [null, null]);
      if ((await AsyncStorage.getItem('lang').catch(() => null)) === 'en') setLangState('en');
      if (saved) setPlaceState(JSON.parse(saved));
      setOnboarded(seen === '1');
      const { data } = await supabase.auth.getSession();
      setSession(data.session);
      setReady(true);
      try {
        registerCurrencies(await q(supabase.from('currencies').select('code,symbol,decimals')));
        await reloadSettings();
      } catch { /* screens show their own connection errors */ }
    })();
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const uid = session?.user.id;
  const refresh = useCallback(async () => {
    if (!uid) { setWishlist([]); setCartCount(0); setUnread(0); return; }
    const [w, cart, n] = await Promise.all([
      supabase.from('wishlist_items').select('product_id'),
      supabase.from('cart_items').select('quantity'),
      supabase.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null),
    ]);
    setWishlist((w.data ?? []).map((r: any) => r.product_id));
    setCartCount((cart.data ?? []).reduce((a: number, r: any) => a + r.quantity, 0));
    setUnread(n.count ?? 0);
    await announcePayments().catch(() => {});
  }, [uid]);
  // look for new notifications while the app is open
  useEffect(() => {
    if (!uid) return;
    const timer = setInterval(() => { refresh().catch(() => {}); }, 20000);
    return () => clearInterval(timer);
  }, [refresh, uid]);
  useEffect(() => { refresh(); if (!uid) setCheckoutState({ coupon: '' }); }, [refresh, uid]);

  const value: Store = {
    lang, setLang: (l) => { setLangState(l); AsyncStorage.setItem('lang', l); },
    ready, session, place, onboarded, settings, reloadSettings, wishlist, cartCount, unread, refresh, checkout, setCheckout,
    finishOnboarding: () => { setOnboarded(true); AsyncStorage.setItem('onboarded', '1'); },
    setPlace: async (p) => {
      setPlaceState(p);
      setCheckoutState({ coupon: '' });
      await AsyncStorage.setItem('place', JSON.stringify(p));
    },
    toggleWishlist: async (id) => {
      const row = await q<{ id: string }>(supabase.from('wishlists').select('id').single());
      if (wishlist.includes(id)) await q(supabase.from('wishlist_items').delete().eq('wishlist_id', row.id).eq('product_id', id));
      else await q(supabase.from('wishlist_items').insert({ wishlist_id: row.id, product_id: id }));
      await refresh();
    },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
