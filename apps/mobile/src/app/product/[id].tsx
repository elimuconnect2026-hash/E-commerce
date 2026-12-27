import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, Share, useWindowDimensions, View } from 'react-native';
import { Product, ProductCard } from '../../components/ProductCard';
import { Button, Card, Chips, Empty, Input, notify, Row, Screen, State, T } from '../../components/ui';
import { day, label, money } from '../../lib/format';
import { useStore } from '../../lib/store';
import { q, supabase } from '../../lib/supabase';
import { c } from '../../lib/theme';
import { useLoad } from '../../lib/useLoad';
import { tr } from '../../lib/i18n';

const attrs = ['size', 'colour', 'material', 'ram', 'storage'] as const;

export default function ProductDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { place, session, wishlist, toggleWishlist, refresh } = useStore();
  const width = Math.min(useWindowDimensions().width, 720);
  const size = Math.min(width, 720) - 32;
  const [variant, setVariant] = useState<string>();
  const [qty, setQty] = useState(1);
  const [zoom, setZoom] = useState<string>();
  const [big, setBig] = useState(false);
  const [rating, setRating] = useState('5');
  const [comment, setComment] = useState('');
  const load = useLoad(async () => {
    if (!place) return null;
    const p = await q<any>(supabase.rpc('get_product', { p_id: id, p_location: place.marketId }));
    if (!p) return null;
    const [reviews, related] = await Promise.all([
      q<any[]>(supabase.from('reviews').select('*').eq('product_id', id).eq('is_hidden', false).order('created_at', { ascending: false }).limit(20)),
      q<Product[]>(supabase.rpc('list_products', { p_location: place.marketId, p_category: p.category_id, p_limit: 9 })),
    ]);
    const recent: string[] = JSON.parse((await AsyncStorage.getItem('recent')) || '[]');
    await AsyncStorage.setItem('recent', JSON.stringify([id, ...recent.filter((x) => x !== id)].slice(0, 12)));
    return { p, reviews, related: related.filter((x) => x.id !== id) };
  }, [id, place?.marketId]);

  return (
    <Screen>
      <State {...load}>{(d) => {
        if (!d) return <Empty icon="alert-circle-outline" title="This product is not available in your location." />;
        const { p, reviews, related } = d;
        const sel = p.variants.find((v: any) => v.id === variant) ?? p.variants.find((v: any) => v.stock > 0) ?? p.variants[0];
        const price = sel?.price ?? p.final_price;
        // show the photo of the chosen colour first
        const images: string[] = sel?.image_url ? [sel.image_url, ...p.images.filter((u: string) => u !== sel.image_url)] : p.images;
        const add = async () => {
          if (!session) { router.push('/auth/login'); return false; }
          const existing = await q<any>(supabase.from('cart_items').select('quantity').eq('variant_id', sel.id).maybeSingle());
          const total = (existing?.quantity ?? 0) + qty;
          if (total > sel.stock) throw new Error(tr('Only {n} available', { n: sel.stock }));
          await q(supabase.rpc('set_cart_item', { p_variant: sel.id, p_quantity: total }));
          await refresh();
          return true;
        };
        return <>
          {images.length ? (
            <ScrollView key={images[0]} horizontal pagingEnabled showsHorizontalScrollIndicator={false} style={{ width: size, alignSelf: 'center' }}>
              {images.map((u) => (
                <Pressable key={u} accessibilityRole="imagebutton" accessibilityLabel="Zoom image" onPress={() => setZoom(u)}>
                  <Image source={u} style={{ width: size, height: size, borderRadius: 8 }} contentFit="cover" />
                </Pressable>
              ))}
            </ScrollView>
          ) : <View style={{ height: 180, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EEF4F6', borderRadius: 8 }}><Ionicons name="image-outline" size={48} color={c.gold} /></View>}
          <Row>
            <T v="muted">{p.brand} · SKU {sel?.sku ?? p.sku}</T>
            <Row>
              <Pressable accessibilityRole="button" accessibilityLabel="Share product" style={{ padding: 8 }} onPress={() => Share.share({ message: `${p.name} — ${money(price, p.currency)} at HASSAN AMANA VIJORA` }).catch(() => notify('Sharing is not available on this device'))}>
                <Ionicons name="share-social-outline" size={24} color={c.ink} /></Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="Toggle wishlist" style={{ padding: 8 }} onPress={() => session ? toggleWishlist(p.id).catch((e) => notify('Wishlist', e.message)) : router.push('/auth/login')}>
                <Ionicons name={wishlist.includes(p.id) ? 'heart' : 'heart-outline'} size={24} color={c.goldDark} /></Pressable>
            </Row>
          </Row>
          <T v="h1">{p.name}</T>
          <Row style={{ justifyContent: 'flex-start' }}>
            <T v="h2">{money(price, p.currency)}</T>
            {p.final_price < p.regular_price && <T v="muted" style={{ textDecorationLine: 'line-through' }}>{money(Number(p.regular_price) + (price - p.final_price), p.currency)}</T>}
          </Row>
          {p.flash_ends && <T v="gold">{tr('Flash sale until {date}', { date: new Date(p.flash_ends).toLocaleString() })}</T>}
          {attrs.map((a) => {
            const values: string[] = [...new Set<string>(p.variants.map((v: any) => v[a]).filter(Boolean))];
            if (!values.length) return null;
            return <View key={a} style={{ gap: 6 }}>
              <T v="bold">{a === 'ram' ? 'RAM' : label(a)}</T>
              <Chips value={sel?.[a]} options={values.map((v) => ({ value: v, label: v }))} onChange={(v) => {
                // keep the other choices where a matching combination exists
                const best = p.variants.filter((x: any) => x[a] === v).sort((x: any, y: any) => score(y, sel) - score(x, sel))[0];
                setVariant(best.id); setQty(1);
              }} />
            </View>;
          })}
          <T style={{ color: sel?.stock ? c.green : c.red }}>{sel?.stock ? tr('In stock ({n} available)', { n: sel.stock }) : tr('Out of stock')}</T>
          <Row style={{ justifyContent: 'flex-start' }}>
            <Button kind="outline" title="−" disabled={qty <= 1} onPress={() => setQty(qty - 1)} />
            <T v="h2">{qty}</T>
            <Button kind="outline" title="+" disabled={qty >= (sel?.stock ?? 0)} onPress={() => setQty(qty + 1)} />
          </Row>
          <Button title="Add to cart" icon="bag-add-outline" disabled={!sel?.stock} onPress={async () => { if (await add()) notify('Added to cart'); }} />
          <Button kind="outline" title="Buy now" disabled={!sel?.stock} onPress={async () => { if (await add()) router.push('/cart'); }} />
          <Card><T v="h2">Description</T><T>{p.description || 'No description provided.'}</T></Card>
          {(Object.keys(p.specifications).length > 0 || p.warranty || p.item_condition) && <Card>
            <T v="h2">Specifications</T>
            {Object.entries({ ...p.specifications, ...(p.item_condition ? { Condition: p.item_condition } : {}), ...(p.warranty ? { Warranty: p.warranty } : {}) }).map(([k, v]) =>
              <Row key={k} style={{ alignItems: 'flex-start' }}><T v="muted">{tr(k)}</T><T style={{ flex: 1, textAlign: 'right' }}>{String(v)}</T></Row>)}
          </Card>}
          <Card>
            <T v="h2">Reviews</T>
            {!reviews.length && <T v="muted">No reviews yet.</T>}
            {reviews.map((r) => <View key={r.id}><T v="gold">{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</T><T>{r.comment}</T><T v="muted">{r.author_name} · {day(r.created_at)}</T></View>)}
            {session && <>
              <T v="bold">Your rating (after delivery)</T>
              <Chips value={rating} options={['1', '2', '3', '4', '5'].map((n) => ({ value: n, label: `${n} ★` }))} onChange={setRating} />
              <Input label="Comment" value={comment} onChangeText={setComment} multiline maxLength={1000} />
              <Button kind="outline" title="Submit review" onPress={async () => {
                await q(supabase.rpc('submit_review', { p_product: id, p_rating: Number(rating), p_comment: comment }));
                setComment(''); notify('Thank you for your review'); load.reload();
              }} />
            </>}
          </Card>
          {related.length > 0 && <><T v="h2">You may also like</T>
            <ScrollView horizontal contentContainerStyle={{ gap: 10 }}>{related.map((x) => <ProductCard key={x.id} p={x} width={160} />)}</ScrollView></>}
          <Modal visible={!!zoom} transparent animationType="fade" onRequestClose={() => setZoom(undefined)}>
            <View style={{ flex: 1, backgroundColor: c.black }}>
              <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}>
                <ScrollView horizontal contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center' }}>
                  <Pressable accessibilityRole="button" accessibilityLabel="Toggle zoom level" onPress={() => setBig(!big)}>
                    <Image source={zoom} style={{ width: width * (big ? 2.5 : 1), height: width * (big ? 2.5 : 1) }} contentFit="contain" />
                  </Pressable>
                </ScrollView>
              </ScrollView>
              <View style={{ padding: 20, backgroundColor: c.white }}>
                <T v="muted" style={{ textAlign: 'center' }}>Tap the image to zoom, drag to move</T>
                <Button kind="link" title="Close" onPress={() => { setZoom(undefined); setBig(false); }} />
              </View>
            </View>
          </Modal>
        </>;
      }}</State>
    </Screen>
  );
}
const score = (v: any, sel: any) => attrs.filter((a) => v[a] === sel?.[a]).length + (v.stock > 0 ? 0.5 : 0);
