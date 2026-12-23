import { router } from 'expo-router';
import { useState } from 'react';
import { Button, Card, Empty, Row, Screen, SignInPrompt, State, T } from '../components/ui';
import { day, label, money } from '../lib/format';
import { useStore } from '../lib/store';
import { q, supabase } from '../lib/supabase';
import { useLoad } from '../lib/useLoad';

export default function Orders() {
  const { session } = useStore();
  const [limit, setLimit] = useState(20);
  const load = useLoad(async () => (session ? q<any[]>(supabase.from('orders').select('id,order_no,status,total,currency_code,created_at')
    .eq('user_id', session.user.id).order('created_at', { ascending: false }).limit(limit)) : []), [session?.user.id, limit]);
  if (!session) return <SignInPrompt what="see your orders" />;
  return (
    <Screen>
      <State {...load}>{(list) => !list.length ? <Empty icon="receipt-outline" title="You have no orders yet." action="Start shopping" onPress={() => router.push('/home')} />
        : <>{list.map((o) => (
          <Card key={o.id} onPress={() => router.push(`/order/${o.id}`)}>
            <Row><T v="h2">#{o.order_no}</T><T v="gold">{label(o.status)}</T></Row>
            <Row><T v="muted">{day(o.created_at)}</T><T>{money(o.total, o.currency_code)}</T></Row>
          </Card>
        ))}{list.length === limit && <Button kind="outline" title="Load more" onPress={() => setLimit(limit + 20)} />}</>}</State>
    </Screen>
  );
}
