import * as Location from 'expo-location';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking } from 'react-native';
import { Button, Card, Chips, Input, Screen, T } from '../components/ui';
import { useStore } from '../lib/store';
import { q, supabase } from '../lib/supabase';

export default function AddressForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { session, place } = useStore();
  const [a, setA] = useState<any>({ label: 'Home', recipient_name: '', phone: '', street: '', notes: '', area: '', custom_region: '', custom_district: '',
    latitude: null, longitude: null, district_id: place?.districtId, is_default: false });
  const [districts, setDistricts] = useState<any[]>([]);
  const set = (k: string, v: unknown) => setA((p: any) => ({ ...p, [k]: v }));
  useEffect(() => {
    q<any[]>(supabase.from('districts').select('id,name,is_other,regions(name)').eq('is_active', true).order('is_other').order('name')).then(setDistricts).catch(() => {});
    if (id) q(supabase.from('addresses').select('*').eq('id', id).single()).then(setA).catch(() => {});
  }, [id]);
  const other = districts.find((d) => d.id === a.district_id)?.is_other;
  const pinned = a.latitude != null && a.longitude != null;

  const pin = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') throw new Error('Location permission was not granted.');
    try {
      const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setA((p: any) => ({ ...p, latitude: coords.latitude, longitude: coords.longitude }));
    } catch { throw new Error('Could not get your location. Turn on GPS and try again.'); }
  };

  return (
    <Screen>
      <Input label="Label (Home, Office…)" value={a.label} onChangeText={(v) => set('label', v)} />
      <Input label="Recipient name" value={a.recipient_name} onChangeText={(v) => set('recipient_name', v)} />
      <Input label="Contact number" value={a.phone} onChangeText={(v) => set('phone', v)} keyboardType="phone-pad" />
      <T v="bold">District</T>
      <Chips value={a.district_id} options={districts.map((d) => ({ value: d.id, label: d.is_other ? d.name : `${d.name} (${d.regions.name})` }))} onChange={(v) => set('district_id', v)} />
      {other && <>
        <Input label="Type your region" value={a.custom_region} onChangeText={(v) => set('custom_region', v)} />
        <Input label="Type your district" value={a.custom_district} onChangeText={(v) => set('custom_district', v)} />
      </>}
      <Input label="Ward or neighbourhood (Shehia / Mtaa)" value={a.area} onChangeText={(v) => set('area', v)} />
      <Input label="Street, building or landmark" value={a.street} onChangeText={(v) => set('street', v)} />
      <Input label="Delivery notes (optional)" value={a.notes} onChangeText={(v) => set('notes', v)} />
      <Button kind="outline" icon="location-outline" title={pinned ? 'Update location pin' : 'Pin my location'} onPress={pin} />
      {pinned && <Card>
        <T v="gold">Location pinned</T>
        <T v="muted">{`${Number(a.latitude).toFixed(5)}, ${Number(a.longitude).toFixed(5)}`}</T>
        <Button kind="link" title="Open in Maps" onPress={() => Linking.openURL(`https://www.google.com/maps?q=${a.latitude},${a.longitude}`)} />
        <Button kind="link" title="Remove pin" onPress={() => setA((p: any) => ({ ...p, latitude: null, longitude: null }))} />
      </Card>}
      <Chips value={a.is_default ? '1' : '0'} options={[{ value: '1', label: 'Default address' }, { value: '0', label: 'Not default' }]} onChange={(v) => set('is_default', v === '1')} />
      <Button title="Save address" onPress={async () => {
        if (!a.recipient_name.trim() || !a.street.trim() || !a.district_id) throw new Error('Enter the recipient, district and street.');
        if (other && (!a.custom_region.trim() || !a.custom_district.trim())) throw new Error('Type your region and district.');
        if (!/^\+?[0-9 ]{7,18}$/.test(a.phone.trim())) throw new Error('Enter a valid phone number.');
        const row = { user_id: session!.user.id, label: a.label.trim() || 'Home', recipient_name: a.recipient_name.trim(), phone: a.phone.trim(),
          district_id: a.district_id, street: a.street.trim(), notes: a.notes, is_default: a.is_default, area: a.area.trim(),
          custom_region: other ? a.custom_region.trim() : '', custom_district: other ? a.custom_district.trim() : '',
          latitude: a.latitude, longitude: a.longitude };
        if (row.is_default) await q(supabase.from('addresses').update({ is_default: false }).eq('user_id', session!.user.id));
        await q(id ? supabase.from('addresses').update(row).eq('id', id) : supabase.from('addresses').insert(row));
        router.back();
      }} />
    </Screen>
  );
}
