import { router } from 'expo-router';
import { Button, Card, Empty, Row, Screen, SignInPrompt, State, T } from '../components/ui';
import { day } from '../lib/format';
import { useStore } from '../lib/store';
import { q, supabase } from '../lib/supabase';
import { c } from '../lib/theme';
import { useLoad } from '../lib/useLoad';

export default function Notifications() {
  const { session, refresh } = useStore();
  const load = useLoad(async () => (session ? q<any[]>(supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(50)) : []), [session?.user.id]);
  if (!session) return <SignInPrompt what="see notifications" />;
  const read = async (id?: string) => {
    let query = supabase.from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null);
    query = id ? query.eq('id', id) : query.eq('user_id', session.user.id);
    await q(query); await Promise.all([load.reload(), refresh()]);
  };
  return (
    <Screen>
      <State {...load}>{(list) => !list.length ? <Empty icon="notifications-outline" title="No notifications yet." /> : <>
        {list.some((n) => !n.read_at) && <Button kind="link" title="Mark all as read" onPress={() => read()} />}
        {list.map((n) => (
          <Card key={n.id} style={n.read_at ? undefined : { borderLeftWidth: 4, borderLeftColor: c.gold }}
            onPress={() => { read(n.id).catch(() => {}); if (n.order_id) router.push(`/order/${n.order_id}`); }}>
            <Row><T v="bold">{n.title}</T><T v="muted">{day(n.created_at)}</T></Row><T>{n.body}</T>
          </Card>
        ))}</>}</State>
    </Screen>
  );
}
