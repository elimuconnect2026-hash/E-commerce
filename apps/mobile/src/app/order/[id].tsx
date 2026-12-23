import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Summary } from '../../components/Summary';
import { Button, Card, confirm, Input, notify, Row, Screen, State, T } from '../../components/ui';
import { day, label, money } from '../../lib/format';
import { q, supabase } from '../../lib/supabase';
import { useLoad } from '../../lib/useLoad';

export default function OrderDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [ref, setRef] = useState('');
  const [reason, setReason] = useState('');
  const load = useLoad(() => q<any>(supabase.from('orders').select('*,order_items(*),payment_methods(name,instructions),payments(status,customer_reference)').eq('id', id).single()), [id]);
  return (
    <Screen>
      <State {...load}>{(o) => {
        const pay = Array.isArray(o.payments) ? o.payments[0] : o.payments;
        const a = o.shipping_address;
        const open = !['delivered', 'cancelled', 'refunded'].includes(o.status);
        return <>
          <Card><Row><T v="h2">Order #{o.order_no}</T><T v="gold">{label(o.status)}</T></Row><T v="muted">Placed {day(o.created_at)}</T></Card>
          <Button title="Track order" icon="locate-outline" onPress={() => router.push(`/track/${o.id}`)} />
          <Card><T v="h2">Items</T>{o.order_items.map((i: any) => (
            <Row key={i.id}><T style={{ flex: 1 }} >{i.quantity} × {i.product_name}{i.variant_label ? ` (${i.variant_label})` : ''}</T><T>{money(i.line_total, o.currency_code)}</T></Row>
          ))}</Card>
          <Summary q={{ currency: o.currency_code, subtotal: o.subtotal, discount: o.discount, delivery_fee: o.delivery_fee, total: o.total }} />
          <Card><T v="h2">Delivery · {o.delivery_method_name}</T><T>{a.recipient} · {a.phone}</T><T v="muted">{a.street}, {a.district}, {a.region}, {a.country}</T></Card>
          <Card>
            <T v="h2">Payment · {o.payment_methods?.name ?? label(o.payment_kind)}</T>
            <T>Status: {o.payment_status === 'submitted' ? 'Awaiting verification' : label(o.payment_status)}</T>
            {open && ['bank_transfer', 'mobile_money'].includes(o.payment_kind) && ['unpaid', 'failed', 'submitted'].includes(o.payment_status) && <>
              <T v="muted">{o.payment_methods?.instructions}</T>
              {!!pay?.customer_reference && <T v="muted">Reference sent: {pay.customer_reference}</T>}
              <Input label="Transaction reference" value={ref} onChangeText={setRef} autoCapitalize="characters" />
              <Button title="Submit reference" disabled={!ref.trim()} onPress={async () => {
                await q(supabase.rpc('submit_payment_reference', { p_order: o.id, p_reference: ref })); setRef(''); load.reload();
              }} />
            </>}
          </Card>
          {open && <Card>
            <T v="h2">Cancel order</T>
            {o.cancel_requested_at ? <T v="muted">Cancellation requested. Our team will review it.</T> : <>
              <T v="muted">Unpaid orders that are not yet confirmed are cancelled immediately. Others are reviewed by our team.</T>
              <Input label="Reason" value={reason} onChangeText={setReason} />
              <Button kind="outline" title="Cancel order" onPress={() => confirm('Cancel order', 'Do you want to cancel this order?', () => {
                q(supabase.rpc('cancel_order', { p_order: o.id, p_reason: reason }))
                  .then((r) => { notify(r === 'cancelled' ? 'Order cancelled' : 'Cancellation requested'); load.reload(); })
                  .catch((e) => notify('Could not cancel', e.message));
              })} />
            </>}
          </Card>}
          {o.status === 'delivered' && <Card><T v="h2">Rate your items</T>
            {o.order_items.map((i: any) => <Button key={i.id} kind="link" title={`Review ${i.product_name}`} onPress={() => router.push(`/product/${i.product_id}`)} />)}</Card>}
          <Button kind="outline" title="Get help with this order" onPress={() => router.push({ pathname: '/support', params: { order: o.id, no: String(o.order_no) } })} />
        </>;
      }}</State>
    </Screen>
  );
}
