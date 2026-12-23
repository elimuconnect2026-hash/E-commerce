import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Button, Chips, Input, Screen, State, T } from '../components/ui';
import { q, supabase } from '../lib/supabase';
import { useLoad } from '../lib/useLoad';

export default function Filters() {
  const initial = useLocalSearchParams<Record<string, string>>();
  const [f, setF] = useState<Record<string, string>>({ ...initial });
  const set = (k: string, v: string) => setF((p) => ({ ...p, [k]: v, ...(k === 'category' ? { subcategory: '' } : {}) }));
  const load = useLoad(() => q<any[]>(supabase.from('categories').select('id,name,subcategories(id,name)').eq('is_active', true).order('sort')), []);
  return (
    <Screen>
      <State {...load}>{(cats) => <>
        <T v="h2">Department</T>
        <Chips options={[{ value: '', label: 'All' }, ...cats.map((x) => ({ value: x.id as string, label: x.name as string }))]} value={f.category ?? ''} onChange={(v) => set('category', v)} />
        {f.category ? <><T v="h2">Type</T><Chips options={[{ value: '', label: 'All' }, ...(cats.find((x) => x.id === f.category)?.subcategories ?? []).map((x: any) => ({ value: x.id as string, label: x.name as string }))]} value={f.subcategory ?? ''} onChange={(v) => set('subcategory', v)} /></> : null}
      </>}</State>
      <Input label="Brand" value={f.brand ?? ''} onChangeText={(v) => set('brand', v)} />
      <Input label="Minimum price" keyboardType="numeric" value={f.min ?? ''} onChangeText={(v) => set('min', v.replace(/[^0-9.]/g, ''))} />
      <Input label="Maximum price" keyboardType="numeric" value={f.max ?? ''} onChangeText={(v) => set('max', v.replace(/[^0-9.]/g, ''))} />
      <T v="h2">Availability</T>
      <Chips options={[{ value: '', label: 'All' }, { value: '1', label: 'In stock only' }]} value={f.stock ?? ''} onChange={(v) => set('stock', v)} />
      <T v="h2">Sort by</T>
      <Chips options={[{ value: 'newest', label: 'Newest' }, { value: 'price_asc', label: 'Price: low to high' }, { value: 'price_desc', label: 'Price: high to low' }, { value: 'rating', label: 'Top rated' }]} value={f.sort || 'newest'} onChange={(v) => set('sort', v)} />
      <Button title="Show results" onPress={() => router.dismissTo({ pathname: '/products', params: f })} />
      <Button kind="link" title="Clear filters" onPress={() => setF(f.search ? { search: f.search } : {})} />
    </Screen>
  );
}
