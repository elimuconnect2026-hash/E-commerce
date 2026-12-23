import { router } from 'expo-router';
import { Card, Chips, Empty, Screen, State, T } from '../../components/ui';
import { q, supabase } from '../../lib/supabase';
import { useLoad } from '../../lib/useLoad';

export default function Categories() {
  const load = useLoad(() => q<any[]>(supabase.from('categories').select('*,subcategories(*)').eq('is_active', true).order('sort').order('sort', { referencedTable: 'subcategories' })), []);
  return (
    <Screen>
      <State {...load}>{(list) => !list.length ? <Empty icon="grid-outline" title="No categories yet." /> : <>{list.map((x) => (
        <Card key={x.id}>
          <T v="h2">{x.name}</T>
          <Chips options={[{ value: '', label: `All ${x.name}` }, ...x.subcategories.filter((s: any) => s.is_active).map((s: any) => ({ value: s.id, label: s.name }))]}
            onChange={(id) => router.push({ pathname: '/products', params: { category: x.id, ...(id ? { subcategory: id } : {}), title: x.subcategories.find((s: any) => s.id === id)?.name ?? x.name } })} />
        </Card>
      ))}</>}</State>
    </Screen>
  );
}
