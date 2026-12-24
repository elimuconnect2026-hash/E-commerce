import { router, useLocalSearchParams } from 'expo-router';
import { Button, Card, confirm, Empty, notify, Row, Screen, SignInPrompt, State, T } from '../components/ui';
import { useStore } from '../lib/store';
import { q, supabase } from '../lib/supabase';
import { useLoad } from '../lib/useLoad';

export default function Addresses() {
  const { pick } = useLocalSearchParams<{ pick?: string }>();
  const { session, setCheckout } = useStore();
  const load = useLoad(async () => (session ? q<any[]>(supabase.from('addresses').select('*,districts(name,regions(name))').eq('user_id', session.user.id).order('created_at')) : []), [session?.user.id]);
  if (!session) return <SignInPrompt what="save addresses" />;
  return (
    <Screen>
      <State {...load}>{(list) => <>
        {!list.length && <Empty icon="home-outline" title="No saved addresses yet." />}
        {list.map((a) => (
          <Card key={a.id} onPress={pick ? () => { setCheckout({ addressId: a.id }); router.back(); } : undefined}>
            <Row><T v="h2">{a.label}</T>{a.is_default && <T v="gold">Default</T>}</Row>
            <T>{a.recipient_name} · {a.phone}</T>
            <T v="muted">{[a.street, a.area, a.custom_district || a.districts.name, a.custom_region || a.districts.regions.name].filter(Boolean).join(', ')}</T>
            <Row>
              {pick ? <T v="gold">Tap to deliver here</T> : <T>{''}</T>}
              <Row>
                <Button kind="link" title="Edit" onPress={() => router.push({ pathname: '/address-form', params: { id: a.id } })} />
                <Button kind="link" title="Delete" onPress={() => confirm('Delete address', a.street, () => {
                  q(supabase.from('addresses').delete().eq('id', a.id)).then(load.reload).catch((e) => notify('Could not delete', e.message));
                })} />
              </Row>
            </Row>
          </Card>
        ))}
      </>}</State>
      <Button title="Add new address" onPress={() => router.push('/address-form')} />
    </Screen>
  );
}
