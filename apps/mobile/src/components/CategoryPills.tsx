import { router } from 'expo-router';
import { Pressable, ScrollView, Text } from 'react-native';
import { tr } from '../lib/i18n';
import { useStore } from '../lib/store';
import { q, supabase } from '../lib/supabase';
import { c } from '../lib/theme';
import { useLoad } from '../lib/useLoad';

/** One scrolling row of category pills, used to move between product types. */
export function CategoryPills({ value, replace }: { value?: string; replace?: boolean }) {
  useStore();
  const go = (params: Record<string, string>) => router[replace ? 'replace' : 'push']({ pathname: '/products', params });
  const load = useLoad(() => q<{ id: string; name: string }[]>(supabase.from('categories').select('id,name').eq('is_active', true).order('sort').order('name')), []);
  const pill = (id: string | undefined, label: string, onPress: () => void) => (
    <Pressable key={id ?? 'all'} accessibilityRole="button" accessibilityState={{ selected: id === value }} onPress={onPress}
      style={{ borderRadius: 999, borderWidth: 1, borderColor: id === value ? c.black : c.line, backgroundColor: id === value ? c.black : c.white, paddingHorizontal: 16, minHeight: 40, justifyContent: 'center' }}>
      <Text style={{ color: id === value ? c.white : c.ink, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 8 }}>
      {pill(undefined, tr('All'), () => go({ title: tr('Products') }))}
      {(load.data ?? []).map((x) => pill(x.id, tr(x.name), () => go({ category: x.id, title: tr(x.name) })))}
    </ScrollView>
  );
}
