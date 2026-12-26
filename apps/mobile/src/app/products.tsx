import { router, useLocalSearchParams, Stack } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, View } from 'react-native';
import { useGrid } from '../lib/useGrid';
import { CategoryPills } from '../components/CategoryPills';
import { Product, ProductCard } from '../components/ProductCard';
import { Button, Empty, Row, T } from '../components/ui';
import { useStore } from '../lib/store';
import { q, supabase } from '../lib/supabase';
import { c } from '../lib/theme';
import { tr } from '../lib/i18n';

const PAGE = 20;
export default function Products() {
  const grid = useGrid();
  const f = useLocalSearchParams<Record<string, string>>();
  const { place } = useStore();
  const [items, setItems] = useState<Product[]>([]);
  const [state, setState] = useState<'loading' | 'more' | 'end' | string>('loading');
  const seq = useRef(0);
  const load = async (offset: number) => {
    if (!place) return;
    const n = ++seq.current;
    setState('loading');
    try {
      const rows = await q<Product[]>(supabase.rpc('list_products', {
        p_location: place.marketId, p_search: f.search || null, p_category: f.category || null, p_subcategory: f.subcategory || null,
        p_brand: f.brand || null, p_min: f.min ? Number(f.min) : null, p_max: f.max ? Number(f.max) : null,
        p_in_stock: f.stock === '1', p_flag: f.flag || null, p_sort: f.sort || 'newest', p_limit: PAGE, p_offset: offset }));
      if (n !== seq.current) return;
      setItems((old) => (offset ? [...old, ...rows] : rows));
      setState(rows.length < PAGE ? 'end' : 'more');
    } catch (e: any) { if (n === seq.current) setState(e.message); }
  };
  useEffect(() => { load(0); }, [JSON.stringify(f), place?.marketId]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <View style={{ flex: 1, backgroundColor: c.cream }}>
      <Stack.Screen options={{ title: f.title || tr('Products') }} />
      <View style={{ paddingHorizontal: 16, paddingTop: 10 }}><CategoryPills value={f.category} replace /></View>
      <Row style={{ paddingHorizontal: 16, paddingTop: 10 }}>
        <T v="muted">{f.search ? tr('Results for “{term}”', { term: f.search }) : ' '}</T>
        <Button kind="link" icon="options-outline" title="Filters" onPress={() => router.push({ pathname: '/filters', params: f })} />
      </Row>
      <FlatList data={items} key={grid.columns} numColumns={grid.columns} keyExtractor={(p) => p.id} columnWrapperStyle={{ gap: 10 }}
        contentContainerStyle={{ padding: 16, gap: 10 }}
        renderItem={({ item }) => <ProductCard p={item} width={grid.card} />}
        onEndReached={() => state === 'more' && load(items.length)} onEndReachedThreshold={0.4}
        ListEmptyComponent={state === 'end' ? <Empty icon="search-outline" title="No products match your selection." /> : undefined}
        ListFooterComponent={state === 'loading' ? <ActivityIndicator color={c.gold} /> : state !== 'end' && state !== 'more'
          ? <Empty icon="cloud-offline-outline" title={state} action="Try again" onPress={() => load(items.length)} /> : undefined} />
    </View>
  );
}
