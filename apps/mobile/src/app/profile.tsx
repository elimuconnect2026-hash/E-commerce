import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Button, Chips, confirm, Input, notify, Screen, SignInPrompt, T } from '../components/ui';
import { deleteAccount } from '../lib/deleteAccount';
import { enablePush } from '../lib/push';
import { useStore } from '../lib/store';
import { q, supabase } from '../lib/supabase';

export default function Profile() {
  const { session } = useStore();
  const [p, setP] = useState<any>();
  useEffect(() => { if (session) q(supabase.from('profiles').select('full_name,phone,promo_opt_in').eq('id', session.user.id).single()).then(setP).catch((e) => notify('Profile', e.message)); }, [session?.user.id]); // eslint-disable-line
  if (!session) return <SignInPrompt what="edit your profile" />;
  if (!p) return <Screen><T v="muted">Loading…</T></Screen>;
  return (
    <Screen>
      <Input label="Full name" value={p.full_name ?? ''} onChangeText={(v) => setP({ ...p, full_name: v })} />
      <Input label="Phone number" value={p.phone ?? ''} onChangeText={(v) => setP({ ...p, phone: v })} keyboardType="phone-pad" />
      <T v="bold">Offers and new products</T>
      <Chips value={p.promo_opt_in ? '1' : '0'} options={[{ value: '1', label: 'Send me offers' }, { value: '0', label: 'No offers' }]} onChange={(v) => setP({ ...p, promo_opt_in: v === '1' })} />
      <Button title="Save" onPress={async () => {
        await q(supabase.from('profiles').update({ full_name: p.full_name, phone: p.phone, promo_opt_in: p.promo_opt_in }).eq('id', session.user.id));
        notify('Saved');
      }} />
      <Button kind="outline" title="Turn on push notifications" onPress={async () => notify(await enablePush(session.user.id))} />
      <Button kind="link" title="Delete my account" onPress={() => confirm('Delete account',
        'Your sign-in, profile, addresses, wishlist and reviews are removed. Order totals are kept without your contact details. This cannot be undone.',
        () => { deleteAccount().then(() => { notify('Account deleted'); router.dismissTo('/home'); }).catch((e) => notify('Not deleted', e.message)); })} />
    </Screen>
  );
}
