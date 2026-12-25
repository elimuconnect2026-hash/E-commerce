import { useState } from 'react';
import { Button, Card, Chips, confirm, Empty, Input, notify, Row, Screen, State, T } from '../components/ui';
import { money } from '../lib/format';
import { tr } from '../lib/i18n';
import { addCategory } from '../lib/addCategory';
import { useStore } from '../lib/store';
import { q, supabase } from '../lib/supabase';
import { useLoad } from '../lib/useLoad';

/** Shop owner tools. The database checks permissions on every change. */
export default function Manage() {
  const { session, settings, reloadSettings } = useStore();
  const [address, setAddress] = useState<string>();
  const [name, setName] = useState('');
  const load = useLoad(async () => {
    if (!session) return null;
    const access = await q<any>(supabase.rpc('my_access'));
    const catalog = access.permissions.includes('catalog');
    if (!catalog) return { catalog, settingsAllowed: false, categories: [], products: [] };
    const [categories, products] = await Promise.all([
      q<any[]>(supabase.from('categories').select('id,name').eq('is_active', true).order('sort').order('name')),
      q<any[]>(supabase.from('products').select('id,name,price,currency_code,product_variants(location_inventory(quantity))').eq('is_deleted', false).order('created_at', { ascending: false }).limit(200)),
    ]);
    return { catalog, settingsAllowed: access.permissions.includes('settings') as boolean, categories, products };
  }, [session?.user.id]);

  // null when the signed-in person may not see stock numbers
  const stock = (p: any) => {
    const rows = (p.product_variants ?? []).flatMap((v: any) => v.location_inventory ?? []);
    return rows.length ? rows.reduce((n: number, r: any) => n + r.quantity, 0) : null;
  };

  return (
    <Screen>
      <State {...load}>{(d) => !d || !d.catalog ? <Empty icon="lock-closed-outline" title="You do not have permission to manage the shop." /> : <>
        {d.settingsAllowed && <Card>
          <T v="h2">Shop location</T>
          <Input label="Where is your shop? (type it yourself)" value={address ?? settings.business_address ?? ''} onChangeText={setAddress} multiline />
          <Button title="Save shop location" onPress={async () => {
            await q(supabase.from('store_settings').upsert({ key: 'business_address', value: (address ?? settings.business_address ?? '').trim(), updated_at: new Date().toISOString() }));
            await reloadSettings(); notify('Saved');
          }} />
        </Card>}
        <Card>
          <T v="h2">Product categories</T>
          <Chips options={d.categories.map((x) => ({ value: x.id as string, label: x.name as string }))} onChange={() => {}} />
          <Input label="New category name" value={name} onChangeText={setName} />
          <Button title="Add category" disabled={!name.trim()} onPress={async () => { await addCategory(name); setName(''); load.reload(); }} />
        </Card>
        <T v="h2">Products in the shop</T>
        {d.products.map((p) => (
          <Card key={p.id}>
            <Row><T v="bold" style={{ flex: 1 }}>{p.name}</T><T v="gold">{money(p.price, p.currency_code)}</T></Row>
            {stock(p) !== null && (stock(p) === 0 ? <T v="error">Sold out</T> : <T v="muted">{tr('In stock: {n}', { n: stock(p) })}</T>)}
            <Button kind="outline" icon="trash-outline" title="Delete product" onPress={() => confirm('Delete product', 'This product will be removed from the shop. Old orders keep their records.', () => {
              q(supabase.from('products').update({ is_deleted: true }).eq('id', p.id).select('id').single())
                .then(() => load.reload()).catch((e) => notify('Could not complete', e.message));
            })} />
          </Card>
        ))}
        {!d.products.length && <Empty icon="pricetags-outline" title="No products yet." />}
      </>}</State>
    </Screen>
  );
}
