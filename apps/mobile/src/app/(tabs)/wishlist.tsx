import { useGrid } from '../../lib/useGrid';
import { router } from 'expo-router';
import { View } from 'react-native';
import { Product, ProductCard } from '../../components/ProductCard';
import { Empty, Screen, SignInPrompt, State } from '../../components/ui';
import { useStore } from '../../lib/store';
import { q, supabase } from '../../lib/supabase';
import { useLoad } from '../../lib/useLoad';

export default function Wishlist() {
  const grid = useGrid();
  const { session, place, wishlist } = useStore();
  const load = useLoad(async () => (session && place && wishlist.length
    ? q<Product[]>(supabase.rpc('list_products', { p_location: place.marketId, p_ids: wishlist, p_limit: 50 })) : []), [session?.user.id, place?.marketId, wishlist.join()]);
  if (!session) return <SignInPrompt what="use your wishlist" />;
  return (
    <Screen>
      <State {...load}>{(items) => !items.length
        ? <Empty icon="heart-outline" title={wishlist.length ? 'Your saved items are not available in this location.' : 'Your wishlist is empty.'} action="Browse products" onPress={() => router.push('/products')} />
        : <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{items.map((p) => <ProductCard key={p.id} p={p} width={grid.card} />)}</View>}</State>
    </Screen>
  );
}
