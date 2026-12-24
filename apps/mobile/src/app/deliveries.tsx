import { useState } from 'react';
import { Button, Card, confirm, Empty, Input, notify, Row, Screen, SignInPrompt, State, T } from '../components/ui';
import { label, money } from '../lib/format';
import { useStore } from '../lib/store';
import { q, supabase } from '../lib/supabase';
import { useLoad } from '../lib/useLoad';
import { tr } from '../lib/i18n';

export default function Deliveries() {
  const { session } = useStore();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const load = useLoad(async () => (session ? q<any[]>(supabase.from('orders').select('*').eq('delivery_user_id', session.user.id)
    .in('status', ['shipped', 'out_for_delivery']).order('created_at')) : []), [session?.user.id]);
  if (!session) return <SignInPrompt what="see deliveries" />;
  const run = (fn: string, args: object) => q(supabase.rpc(fn, args)).then(load.reload).catch((e) => notify('Could not update', e.message));
  return (
    <Screen>
      <State {...load}>{(list) => !list.length ? <Empty icon="bicycle-outline" title="No deliveries assigned to you." /> : <>{list.map((o) => {
        const a = o.shipping_address;
        const collect = o.payment_kind === 'cash_on_delivery' && o.payment_status !== 'paid';
        return <Card key={o.id}>
          <Row><T v="h2">#{o.order_no}</T><T v="gold">{label(o.status)}</T></Row>
          <T>{a.recipient} · {a.phone}</T><T v="muted">{[a.street, a.area, a.district, a.region].filter(Boolean).join(', ')}. {a.notes}</T>
          {collect && <T v="bold">{tr('Collect {amount}', { amount: money(o.total, o.currency_code) })}</T>}
          {o.status === 'shipped' && <Button title="Start delivery" onPress={() => run('update_order_status', { p_order: o.id, p_status: 'out_for_delivery' })} />}
          {o.status === 'out_for_delivery' && (collect
            ? <Button title="I have received the cash" onPress={() => confirm('Confirm cash', tr('Did you receive {amount}?', { amount: money(o.total, o.currency_code) }), () => run('record_payment', { p_order: o.id, p_received: true, p_reference: '' }))} />
            : <><Input label="Received by / note" value={notes[o.id] ?? ''} onChangeText={(v) => setNotes({ ...notes, [o.id]: v })} />
              <Button title="Confirm delivered" disabled={!notes[o.id]?.trim()} onPress={() => run('update_order_status', { p_order: o.id, p_status: 'delivered', p_note: notes[o.id] })} /></>)}
        </Card>;
      })}</>}</State>
    </Screen>
  );
}
