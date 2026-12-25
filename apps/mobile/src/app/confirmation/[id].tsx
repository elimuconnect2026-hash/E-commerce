import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { Button, Card, Screen, State, T } from '../../components/ui';
import { money } from '../../lib/format';
import { q, supabase } from '../../lib/supabase';
import { c } from '../../lib/theme';
import { useLoad } from '../../lib/useLoad';
import { tr } from '../../lib/i18n';

export default function Confirmation() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const load = useLoad(() => q<any>(supabase.from('orders').select('*,payment_methods(name,instructions)').eq('id', id).single()), [id]);
  return (
    <Screen>
      <State {...load}>{(o) => <>
        <View style={{ alignItems: 'center', gap: 8, padding: 16 }}>
          <Ionicons name="checkmark-circle-outline" size={72} color={c.gold} />
          <T v="h1">{tr('Order #{n} received', { n: o.order_no })}</T>
          <T style={{ textAlign: 'center' }}>{tr('Total {total}. We will notify you when it is confirmed.', { total: money(o.total, o.currency_code) })}</T>
        </View>
        {o.payment_kind !== 'cash_on_delivery' && <Card>
          <T v="h2">Complete your payment</T>
          <T>{tr(o.payment_methods?.instructions || 'Contact support for payment details.')}</T>
        </Card>}
        <Button title={o.payment_kind === 'mobile_money' && o.payment_status !== 'paid' ? 'Pay now' : 'View order'} onPress={() => router.replace(`/order/${o.id}`)} />
        <Button kind="outline" title="Continue shopping" onPress={() => router.dismissTo('/home')} />
      </>}</State>
    </Screen>
  );
}
