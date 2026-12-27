import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { tr } from '../lib/i18n';
import { money } from '../lib/format';
import { useStore } from '../lib/store';
import { c } from '../lib/theme';
import { notify } from './ui';

export type Product = { id: string; name: string; brand: string; regular_price: number; price: number; currency: string;
  image_url: string | null; stock: number; rating: number | null; review_count: number; is_new: boolean };

export function ProductCard({ p, width }: { p: Product; width: number | `${number}%` }) {
  const { wishlist, toggleWishlist, session } = useStore();
  const fade = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(fade, { toValue: 1, duration: 300, useNativeDriver: true }).start(); }, [fade]);
  const off = p.price < p.regular_price ? Math.round((1 - p.price / p.regular_price) * 100) : 0;
  const saved = wishlist.includes(p.id);
  return (
    <Animated.View style={{ width, opacity: fade }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${p.name}, ${money(p.price, p.currency)}`}
        onPress={() => router.push(`/product/${p.id}`)} style={s.card}>
        <View style={s.imageBox}>
          {p.image_url ? <Image source={p.image_url} style={s.image} contentFit="cover" transition={150} />
            : <Ionicons name="image-outline" size={36} color={c.gold} />}
          {off > 0 ? <Text style={s.badge}>-{off}%</Text> : p.is_new ? <Text style={s.badge}>NEW</Text> : null}
        </View>
        <View style={{ padding: 10, gap: 2 }}>
          <Text numberOfLines={1} style={s.brand}>{p.brand.toUpperCase()}</Text>
          <Text numberOfLines={2} style={s.name}>{p.name}</Text>
          <Text style={s.price}>{money(p.price, p.currency)}</Text>
          {off > 0 && <Text style={s.was}>{money(p.regular_price, p.currency)}</Text>}
          {p.stock === 0 ? <Text style={{ color: c.red, fontSize: 12 }}>{tr('Out of stock')}</Text>
            : p.review_count > 0 ? <Text style={s.brand}>★ {p.rating} ({p.review_count})</Text> : null}
        </View>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={saved ? 'Remove from wishlist' : 'Add to wishlist'} style={s.heart}
        onPress={() => session ? toggleWishlist(p.id).catch((e) => notify('Wishlist', e.message)) : router.push('/auth/login')}>
        <Ionicons name={saved ? 'heart' : 'heart-outline'} size={18} color={saved ? c.gold : c.ink} />
      </Pressable>
    </Animated.View>
  );
}
const s = StyleSheet.create({
  card: { backgroundColor: c.white, borderRadius: 18, borderWidth: 1, borderColor: c.line, overflow: 'hidden', boxShadow: '0 4px 14px rgba(20,86,110,0.10)' },
  imageBox: { aspectRatio: 1, backgroundColor: '#EEF4F6', alignItems: 'center', justifyContent: 'center' },
  image: { width: '100%', height: '100%' },
  badge: { position: 'absolute', left: 8, top: 8, backgroundColor: c.black, color: c.white, fontSize: 11, fontWeight: '700', paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, overflow: 'hidden' },
  heart: { position: 'absolute', right: 6, top: 6, width: 34, height: 34, borderRadius: 17, backgroundColor: c.white, alignItems: 'center', justifyContent: 'center' },
  brand: { color: c.grey, fontSize: 11, letterSpacing: 1 }, name: { color: c.ink, fontSize: 14, minHeight: 36 },
  price: { color: c.black, fontWeight: '800', fontSize: 16 }, was: { color: c.grey, fontSize: 12, textDecorationLine: 'line-through' },
});
