import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Button, Card, Row, Screen, State, T } from '../../components/ui';
import { useStore } from '../../lib/store';
import { q, supabase } from '../../lib/supabase';
import { c } from '../../lib/theme';
import { useLoad } from '../../lib/useLoad';

export default function Account() {
  const { session, place, unread } = useStore();
  const load = useLoad(async () => {
    if (!session) return { name: '', courier: false };
    const [p, access] = await Promise.all([q<any>(supabase.from('profiles').select('full_name').eq('id', session.user.id).single()), q<any>(supabase.rpc('my_access'))]);
    return { name: p.full_name, courier: access.roles.some((r: any) => r.role === 'delivery') };
  }, [session?.user.id]);
  const item = (title: string, icon: any, to: any) => (
    <Card key={title} onPress={() => router.push(to)}>
      <Row><Row><Ionicons name={icon} size={22} color={c.goldDark} /><T>{title}</T></Row><Ionicons name="chevron-forward" size={18} color={c.grey} /></Row>
    </Card>
  );
  return (
    <Screen>
      {session ? <Card><T v="h2">{load.data?.name || 'My account'}</T><T v="muted">{session.user.email}</T></Card>
        : <><Button title="Sign in" onPress={() => router.push('/auth/login')} /><Button kind="outline" title="Create account" onPress={() => router.push('/auth/register')} /></>}
      {session && [item('My orders', 'receipt-outline', '/orders'), item('My profile', 'person-outline', '/profile'),
        item('Delivery addresses', 'home-outline', '/addresses'), item(`Notifications${unread ? ` (${unread})` : ''}`, 'notifications-outline', '/notifications')]}
      {load.data?.courier && item('My deliveries', 'bicycle-outline', '/deliveries')}
      {item(`Location: ${place?.label ?? 'choose'}`, 'location-outline', '/location')}
      {item('Customer support', 'chatbubbles-outline', '/support')}
      {item('About us', 'information-circle-outline', '/about')}
      {item('Privacy policy', 'shield-checkmark-outline', '/privacy')}
      {item('Terms and conditions', 'document-text-outline', '/terms')}
      {session && <Button kind="link" title="Sign out" onPress={async () => {
        await supabase.from('profiles').update({ push_token: null }).eq('id', session.user.id);
        await supabase.auth.signOut(); router.dismissTo('/home');
      }} />}
    </Screen>
  );
}
