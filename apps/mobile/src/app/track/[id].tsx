import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';
import { Card, Row, Screen, State, T } from '../../components/ui';
import { day, statusLabel } from '../../lib/format';
import { q, supabase } from '../../lib/supabase';
import { c } from '../../lib/theme';
import { useLoad } from '../../lib/useLoad';
import { tr } from '../../lib/i18n';

const steps = ['pending', 'confirmed', 'processing', 'shipped', 'out_for_delivery', 'delivered'];

export default function Track() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const load = useLoad(async () => ({
    o: await q<any>(supabase.from('orders').select('order_no,status,estimated_min,estimated_max,shipping_address').eq('id', id).single()),
    events: await q<any[]>(supabase.from('order_events').select('status,created_at').eq('order_id', id).order('created_at')),
  }), [id]);
  useEffect(() => { const t = setInterval(load.reload, 30000); return () => clearInterval(t); }, [load.reload]);
  return (
    <Screen>
      <State {...load}>{({ o, events }) => {
        const closed = o.status === 'cancelled' || o.status === 'refunded';
        const pickup = !!o.shipping_address.pickup;
        const shown = closed ? events.map((e) => e.status) : steps.filter((s) => !pickup || s !== 'out_for_delivery');
        return <>
          <Card><T v="h2">{tr('Order #{n}', { n: o.order_no })}: {statusLabel(o.status, pickup)}</T>
            {!closed && o.status !== 'delivered' && !!o.estimated_max && <T v="muted">{tr('Expected {from} – {to}', { from: day(o.estimated_min), to: day(o.estimated_max) })}</T>}</Card>
          <Card>{shown.map((s: string) => {
            const e = events.find((x) => x.status === s);
            return <Row key={s} style={{ justifyContent: 'flex-start', minHeight: 44 }}>
              <Ionicons name={e ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={e ? c.gold : c.line} />
              <View><T v={e ? 'bold' : 'muted'}>{statusLabel(s, pickup)}</T>{e && <T v="muted">{new Date(e.created_at).toLocaleString()}</T>}</View>
            </Row>;
          })}</Card>
        </>;
      }}</State>
    </Screen>
  );
}
