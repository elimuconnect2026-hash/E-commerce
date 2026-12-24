import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Redirect, router } from 'expo-router';
import { Pressable, RefreshControl, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Product, ProductCard } from '../../components/ProductCard';
import { Button, Empty, LangToggle, Row, State, T } from '../../components/ui';
import { tr } from '../../lib/i18n';
import { useStore } from '../../lib/store';
import { q, supabase } from '../../lib/supabase';
import { c } from '../../lib/theme';
import { useLoad } from '../../lib/useLoad';

const sections = [['flash', 'Flash sales'], ['offers', 'Special offers'], ['bestselling', 'Best sellers'], ['new', 'New arrivals'], ['featured', 'Recommended for you']] as const;

export default function Home() {
  const { ready, place, settings, cartCount, unread, refresh, session } = useStore();
  const banner = Math.min(useWindowDimensions().width, 720) - 32;
  const load = useLoad(async () => {
    if (!place) return null;
    const list = (args: object) => q<Product[]>(supabase.rpc('list_products', { p_location: place.marketId, p_limit: 10, ...args }));
    const recent: string[] = JSON.parse((await AsyncStorage.getItem('recent')) || '[]');
    const [categories, banners, viewed, ...rows] = await Promise.all([
      q<any[]>(supabase.from('categories').select('*').eq('is_active', true).eq('is_featured', true).order('sort')),
      q<any[]>(supabase.from('banners').select('*').eq('is_active', true).or(`business_location_id.is.null,business_location_id.eq.${place.marketId}`).order('sort')),
      recent.length ? list({ p_ids: recent }) : Promise.resolve([]),
      ...sections.map(([flag]) => list({ p_flag: flag })),
    ]);
    refresh();
    return { categories, banners, viewed: recent.map((id) => viewed.find((p) => p.id === id)).filter(Boolean) as Product[], rows };
  }, [place?.marketId]);
  if (!ready) return null;
  if (!place) return <Redirect href="/location" />;

  const rail = (title: string, items: Product[], flag?: string) => items.length ? (
    <View key={title} style={{ gap: 8 }}>
      <Row><T v="h2">{title}</T>{flag && <Pressable onPress={() => router.push({ pathname: '/products', params: { flag, title: tr(title) } })}><T v="gold">See all</T></Pressable>}</Row>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
        {items.map((p) => <ProductCard key={p.id} p={p} width={164} />)}
      </ScrollView>
    </View>
  ) : null;
  const iconBtn = (name: any, to: any, lbl: string, count = 0) => (
    <Pressable accessibilityRole="button" accessibilityLabel={lbl} onPress={() => router.push(to)} style={{ padding: 8 }}>
      <Ionicons name={name} size={23} color={c.white} />
      {count > 0 && <Text style={{ position: 'absolute', right: 0, top: 0, backgroundColor: c.gold, color: c.black, fontSize: 10, borderRadius: 8, paddingHorizontal: 5, fontWeight: '700' }}>{count}</Text>}
    </Pressable>
  );
  return (
    <View style={{ flex: 1, backgroundColor: c.cream }}>
      <SafeAreaView edges={['top']} style={{ backgroundColor: c.black, padding: 14, gap: 10 }}>
        <Row>
          <Image source={settings.logo_url || require('../../../assets/splash-icon.png')} style={{ width: 40, height: 40 }} contentFit="contain" />
          <Pressable style={{ flex: 1 }} accessibilityRole="button" accessibilityLabel="Change location" onPress={() => router.push('/location')}>
            <Text numberOfLines={2} style={{ color: c.white, fontWeight: '700', fontSize: 13 }}>{settings.store_name || 'HASSAN AMANA VIJORA'}</Text>
            <Text numberOfLines={1} style={{ color: '#D5EEF5', fontSize: 12 }}>📍 {place.label} ▾</Text>
          </Pressable>
          {iconBtn('notifications-outline', '/notifications', 'Notifications', unread)}
          {iconBtn('heart-outline', '/wishlist', 'Wishlist')}
          {iconBtn('bag-outline', '/cart', 'Cart', cartCount)}
        </Row>
        <Pressable accessibilityRole="search" onPress={() => router.push('/search')} style={{ backgroundColor: c.white, borderRadius: 999, padding: 12, flexDirection: 'row', gap: 8 }}>
          <Ionicons name="search" size={18} color={c.grey} /><T v="muted">Search products and brands</T>
        </Pressable>
      </SafeAreaView>
      <ScrollView refreshControl={<RefreshControl refreshing={false} onRefresh={load.reload} />} contentContainerStyle={{ padding: 16, gap: 18, maxWidth: 720, width: '100%', alignSelf: 'center' }}>
        <Row>
          {session ? <View /> : <View style={{ flex: 1, flexDirection: 'row', gap: 8 }}>
            <Button title="Create account" onPress={() => router.push('/auth/register')} />
            <Button kind="outline" title="Sign in" onPress={() => router.push('/auth/login')} />
          </View>}
          <LangToggle />
        </Row>
        <State {...load}>{(d) => !d ? null : <>
          {d.banners.length > 0 && <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false}>
            {d.banners.map((b) => (
              <Pressable key={b.id} style={{ width: banner, height: 160, backgroundColor: c.black, borderRadius: 8, overflow: 'hidden', justifyContent: 'flex-end' }}
                onPress={() => b.product_id ? router.push(`/product/${b.product_id}`) : router.push({ pathname: '/products', params: b.category_id ? { category: b.category_id, title: b.title } : { title: b.title } })}>
                {b.image_url && <Image source={b.image_url} style={{ position: 'absolute', width: '100%', height: '100%', opacity: 0.7 }} contentFit="cover" />}
                <View style={{ padding: 14 }}><T v="h2" style={{ color: c.gold }}>{b.title}</T><T style={{ color: c.white }}>{b.subtitle}</T></View>
              </Pressable>
            ))}
          </ScrollView>}
          <Row style={{ alignItems: 'stretch' }}>
            {d.categories.slice(0, 4).map((x) => (
              <Pressable key={x.id} accessibilityRole="button" style={{ flex: 1, alignItems: 'center', gap: 4, backgroundColor: c.white, borderWidth: 1, borderColor: c.line, borderRadius: 8, padding: 10 }}
                onPress={() => router.push({ pathname: '/products', params: { category: x.id, title: tr(x.name) } })}>
                {x.image_url ? <Image source={x.image_url} style={{ width: 38, height: 38, borderRadius: 19 }} /> : <Ionicons name="pricetags-outline" size={26} color={c.goldDark} />}
                <Text style={{ fontSize: 11, textAlign: 'center' }}>{tr(x.name)}</Text>
              </Pressable>
            ))}
          </Row>
          {sections.map(([flag, title], i) => rail(title, d.rows[i], flag))}
          {rail('Recently viewed', d.viewed)}
          {d.rows.every((r) => !r.length) && <Empty icon="storefront-outline" title="New products are coming to your area soon." />}
        </>}</State>
      </ScrollView>
    </View>
  );
}
