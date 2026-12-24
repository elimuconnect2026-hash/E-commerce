import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Summary } from '../../components/Summary';
import { Button, Card, Empty, Input, Row, Screen, SignInPrompt, State, T } from '../../components/ui';
import { money } from '../../lib/format';
import { getQuote } from '../../lib/quote';
import { useStore } from '../../lib/store';
import { q, supabase } from '../../lib/supabase';
import { c } from '../../lib/theme';
import { useLoad } from '../../lib/useLoad';
import { tr } from '../../lib/i18n';

export default function Cart() {
  const { session, place, checkout, setCheckout, refresh } = useStore();
  const [code, setCode] = useState(checkout.coupon);
  const load = useLoad(async () => (session && place
    ? getQuote(place.marketId, place.districtId, undefined, checkout.coupon) : null), [session?.user.id, place?.marketId, place?.districtId, checkout.coupon]);
  if (!session) return <SignInPrompt what="use your cart" />;
  const set = async (variant: string, qty: number) => {
    await q(supabase.rpc('set_cart_item', { p_variant: variant, p_quantity: qty }));
    await Promise.all([load.reload(), refresh()]);
  };
  return (
    <Screen>
      <State {...load}>{(d) => !d || !d.lines.length
        ? <Empty icon="bag-outline" title="Your cart is empty." action="Start shopping" onPress={() => router.push('/home')} />
        : <>
          {d.lines.map((l) => (
            <Card key={l.variant_id}>
              <Row style={{ alignItems: 'flex-start' }}>
                <Image source={l.image_url} style={{ width: 72, height: 72, borderRadius: 6, backgroundColor: '#EEF4F6' }} />
                <View style={{ flex: 1, gap: 2 }}>
                  <T v="bold" lines={2}>{l.name}</T>
                  {!!l.variant_label && <T v="muted">{l.variant_label}</T>}
                  <T>{money(l.unit_price, d.currency)}</T>
                  {!l.available ? <T style={{ color: c.red }}>Not available in this location</T>
                    : l.quantity > l.stock ? <T style={{ color: c.red }}>{tr('Only {n} left', { n: l.stock })}</T> : null}
                </View>
              </Row>
              <Row>
                <Row>
                  <Button kind="outline" title="−" disabled={l.quantity <= 1} onPress={() => set(l.variant_id, l.quantity - 1)} />
                  <T v="h2">{l.quantity}</T>
                  <Button kind="outline" title="+" disabled={l.quantity >= l.stock} onPress={() => set(l.variant_id, l.quantity + 1)} />
                </Row>
                <Button kind="link" icon="trash-outline" title="Remove" onPress={() => set(l.variant_id, 0)} />
              </Row>
            </Card>
          ))}
          <Card>
            <Input label="Coupon code" value={code} onChangeText={setCode} autoCapitalize="characters" />
            <Button kind="outline" title={checkout.coupon && code === checkout.coupon ? 'Remove coupon' : 'Apply coupon'} disabled={!code.trim()}
              onPress={() => { if (checkout.coupon && code === checkout.coupon) { setCode(''); setCheckout({ coupon: '' }); } else setCheckout({ coupon: code.trim().toUpperCase() }); setCode((v) => v.trim().toUpperCase()); }} />
          </Card>
          {d.problems.map((p) => <T key={p} v="error">{p}</T>)}
          <Summary q={{ ...d, total: d.total }} />
          <Button title="Checkout" disabled={d.problems.length > 0} onPress={() => router.push('/checkout')} />
        </>}</State>
    </Screen>
  );
}
