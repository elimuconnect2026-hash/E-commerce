import { router } from 'expo-router';
import { useState } from 'react';
import { Button, Chips, Empty, Screen, State, T } from '../components/ui';
import { useStore } from '../lib/store';
import { q, supabase } from '../lib/supabase';
import { useLoad } from '../lib/useLoad';

export default function Location() {
  const { place, setPlace } = useStore();
  const [country, setCountry] = useState(place?.countryId);
  const [region, setRegion] = useState(place?.regionId);
  const [city, setCity] = useState<string | undefined>(place?.cityId ?? undefined);
  const [district, setDistrict] = useState(place?.districtId);
  const load = useLoad(async () => {
    const [countries, regions, cities, districts, markets] = await Promise.all([
      q<any[]>(supabase.from('countries').select('id,name').eq('is_active', true).order('name')),
      q<any[]>(supabase.from('regions').select('*').eq('is_active', true).order('name')),
      q<any[]>(supabase.from('cities').select('*').eq('is_active', true).order('name')),
      q<any[]>(supabase.from('districts').select('*').eq('is_active', true).order('name')),
      q<any[]>(supabase.from('business_locations').select('id').eq('is_active', true)),
    ]);
    const open = new Set(markets.map((m) => m.id));
    regions.sort((a, b) => Number(a.name.startsWith('Nyingine')) - Number(b.name.startsWith('Nyingine')));
    return { countries, regions: regions.filter((r) => open.has(r.business_location_id)), cities, districts };
  }, []);
  return (
    <Screen>
      <State {...load}>{(d) => {
        const regions = d.regions.filter((r) => r.country_id === country);
        const cities = d.cities.filter((x) => x.region_id === region);
        const districts = d.districts.filter((x) => x.region_id === region && (!city || x.city_id === city));
        const chosen = d.districts.find((x) => x.id === district && x.region_id === region);
        const reg = regions.find((r) => r.id === region);
        const opts = (a: any[]) => a.map((x) => ({ value: x.id as string, label: x.name as string }));
        if (!d.regions.length) return <Empty icon="location-outline" title="No delivery areas are open yet." />;
        return <>
          <T v="h2">Country</T>
          <Chips options={opts(d.countries)} value={country} onChange={(v) => { setCountry(v); setRegion(undefined); setCity(undefined); setDistrict(undefined); }} />
          {country && <><T v="h2">Region</T><Chips options={opts(regions)} value={region} onChange={(v) => { setRegion(v); setCity(undefined); setDistrict(undefined); }} />
            {!regions.length && <T v="muted">We do not serve this country yet.</T>}</>}
          {cities.length > 0 && <><T v="h2">City</T><Chips options={[{ value: '', label: 'All areas' }, ...opts(cities)]} value={city ?? ''} onChange={(v) => { setCity(v || undefined); setDistrict(undefined); }} /></>}
          {reg && <><T v="h2">District</T><Chips options={opts(districts)} value={district} onChange={setDistrict} /></>}
          <Button title="Save location" disabled={!chosen || !reg} onPress={async () => {
            await setPlace({ countryId: country!, regionId: region!, cityId: chosen.city_id, districtId: chosen.id,
              marketId: reg!.business_location_id, label: `${chosen.name}, ${reg!.name}` });
            if (router.canGoBack()) router.back(); else router.replace('/home');
          }} />
        </>;
      }}</State>
    </Screen>
  );
}
