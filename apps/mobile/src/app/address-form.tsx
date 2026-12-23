import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Button, Chips, Input, Screen, T } from '../components/ui';
import { useStore } from '../lib/store';
import { q, supabase } from '../lib/supabase';

export default function AddressForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { session, place } = useStore();
  const [a, setA] = useState<any>({ label: 'Home', recipient_name: '', phone: '', street: '', notes: '', district_id: place?.districtId, is_default: false });
  const [districts, setDistricts] = useState<any[]>([]);
  const set = (k: string, v: unknown) => setA((p: any) => ({ ...p, [k]: v }));
  useEffect(() => {
    q<any[]>(supabase.from('districts').select('id,name,regions(name)').eq('is_active', true).order('name')).then(setDistricts).catch(() => {});
    if (id) q(supabase.from('addresses').select('*').eq('id', id).single()).then(setA).catch(() => {});
  }, [id]);
  return (
    <Screen>
      <Input label="Label (Home, Office…)" value={a.label} onChangeText={(v) => set('label', v)} />
      <Input label="Recipient name" value={a.recipient_name} onChangeText={(v) => set('recipient_name', v)} />
      <Input label="Contact number" value={a.phone} onChangeText={(v) => set('phone', v)} keyboardType="phone-pad" />
      <T v="bold">District</T>
      <Chips value={a.district_id} options={districts.map((d) => ({ value: d.id, label: `${d.name} (${d.regions.name})` }))} onChange={(v) => set('district_id', v)} />
      <Input label="Street, building or landmark" value={a.street} onChangeText={(v) => set('street', v)} />
      <Input label="Delivery notes (optional)" value={a.notes} onChangeText={(v) => set('notes', v)} />
      <Chips value={a.is_default ? '1' : '0'} options={[{ value: '1', label: 'Default address' }, { value: '0', label: 'Not default' }]} onChange={(v) => set('is_default', v === '1')} />
      <Button title="Save address" onPress={async () => {
        if (!a.recipient_name.trim() || !a.street.trim() || !a.district_id) throw new Error('Enter the recipient, district and street.');
        if (!/^\+?[0-9 ]{7,18}$/.test(a.phone.trim())) throw new Error('Enter a valid phone number.');
        const row = { user_id: session!.user.id, label: a.label.trim() || 'Home', recipient_name: a.recipient_name.trim(), phone: a.phone.trim(),
          district_id: a.district_id, street: a.street.trim(), notes: a.notes, is_default: a.is_default };
        if (row.is_default) await q(supabase.from('addresses').update({ is_default: false }).eq('user_id', session!.user.id));
        await q(id ? supabase.from('addresses').update(row).eq('id', id) : supabase.from('addresses').insert(row));
        router.back();
      }} />
    </Screen>
  );
}
