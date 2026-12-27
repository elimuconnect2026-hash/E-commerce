import { router } from 'expo-router';
import { useState } from 'react';
import { Button, Chips, Input, notify, Screen, T } from '../../components/ui';
import { tr } from '../../lib/i18n';
import { useStore } from '../../lib/store';
import { q, supabase } from '../../lib/supabase';
import { useLoad } from '../../lib/useLoad';

/** One short form: who the customer is and where to deliver. */
export default function Register() {
  const { setPlace } = useStore();
  const [f, setF] = useState({ name: '', phone: '', email: '', password: '', street: '' });
  const [region, setRegion] = useState<string>();
  const [district, setDistrict] = useState<string>();
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const areas = useLoad(() => q<any[]>(supabase.from('regions')
    .select('id,name,country_id,business_location_id,districts(id,name,city_id,is_active,is_other)').eq('is_active', true).order('name')), []);
  const regions = (areas.data ?? []).map((r) => ({ ...r, districts: r.districts.filter((d: any) => d.is_active && !d.is_other) })).filter((r) => r.districts.length);
  const chosenRegion = regions.find((r) => r.id === region);
  const chosen = chosenRegion?.districts.find((d: any) => d.id === district);
  return (
    <Screen>
      <T v="h1">Create your account</T>
      <Input label="Full name" value={f.name} onChangeText={set('name')} autoComplete="name" />
      <Input label="Phone number" value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" />
      <Input label="Email" value={f.email} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" />
      <Input label="Password (at least 8 characters)" value={f.password} onChangeText={set('password')} secureTextEntry />
      <T v="bold">Region</T>
      <Chips value={region} options={regions.map((r) => ({ value: r.id as string, label: r.name as string }))} onChange={(v) => { setRegion(v); setDistrict(undefined); }} />
      {chosenRegion && <>
        <T v="bold">District</T>
        <Chips value={district} options={chosenRegion.districts.map((d: any) => ({ value: d.id as string, label: d.name as string }))} onChange={setDistrict} />
      </>}
      <Input label="Ward and street (where we deliver)" value={f.street} onChangeText={set('street')} />
      <Button kind="link" title="Read the terms and privacy policy" onPress={() => router.push('/terms')} />
      <Button title="Create account" onPress={async () => {
        if (!f.name.trim()) throw new Error('Enter your name.');
        if (!/^\+?[0-9 ]{7,18}$/.test(f.phone.trim())) throw new Error('Enter a valid phone number.');
        if (f.password.length < 8) throw new Error('Password must be at least 8 characters.');
        if (!chosen || !chosenRegion) throw new Error('Choose your region and district.');
        if (!f.street.trim()) throw new Error('Enter your ward and street.');
        const { data, error } = await supabase.auth.signUp({ email: f.email.trim(), password: f.password, options: { data: { full_name: f.name.trim(), phone: f.phone.trim() } } });
        if (error) throw new Error(tr(error.message));
        await setPlace({ countryId: chosenRegion.country_id, regionId: chosenRegion.id, cityId: chosen.city_id, districtId: chosen.id,
          marketId: chosenRegion.business_location_id, label: `${chosen.name}, ${chosenRegion.name}` });
        if (!data.session) { notify('Check your email', 'Confirm your address, then sign in.'); router.replace('/auth/login'); return; }
        // the account exists now: a failed address must not invite a second sign-up
        try {
          await q(supabase.from('addresses').insert({ user_id: data.session.user.id, label: 'Home', recipient_name: f.name.trim(), phone: f.phone.trim(),
            district_id: chosen.id, street: f.street.trim(), is_default: true }));
        } catch { notify('Account created', 'Add your delivery address under Account.'); }
        router.dismissTo('/home');
      }} />
    </Screen>
  );
}
