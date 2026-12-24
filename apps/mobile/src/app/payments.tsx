import { router } from 'expo-router';
import { Card, Empty, Row, Screen, State, T } from '../components/ui';
import { day, label, money } from '../lib/format';
import { tr } from '../lib/i18n';
import { useStore } from '../lib/store';
import { q, supabase } from '../lib/supabase';
import { useLoad } from '../lib/useLoad';

export default function Payments() {
  const { session } = useStore();
  const load = useLoad(() => q<any[]>(supabase.from('orders')
    .select('id,order_no,total,currency_code,payment_status,created_at,payment_methods(name),fimipay_attempts(id,status,environment,phone,created_at)')
    .eq('user_id', session?.user.id).order('created_at', { ascending: false }).limit(100)), [session?.user.id]);
  return (
    <Screen>
      <State {...load}>{(list) => !list.length ? <Empty icon="receipt-outline" title="You have no payments yet." />
        : <>{list.map((o) => (
          <Card key={o.id} onPress={() => router.push(`/order/${o.id}`)}>
            <Row><T v="h2">{tr('Order #{n}', { n: o.order_no })}</T><T v="gold">{money(o.total, o.currency_code)}</T></Row>
            <T>{o.payment_methods?.name} · {o.payment_status === 'submitted' ? tr('Awaiting verification') : label(o.payment_status)}</T>
            <T v="muted">{day(o.created_at)}</T>
            {[...(o.fimipay_attempts ?? [])].sort((a, b) => b.created_at.localeCompare(a.created_at)).map((a) => (
              <T key={a.id} v="muted">FimiPay{a.environment === 'test' ? ' (test)' : ''} · {day(a.created_at)} · {a.phone} · {label(a.status)}</T>
            ))}
          </Card>
        ))}</>}</State>
    </Screen>
  );
}
