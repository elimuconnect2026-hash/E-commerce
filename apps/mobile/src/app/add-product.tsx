import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { Button, Chips, Empty, Input, notify, Screen, State, T } from '../components/ui';
import { addCategory } from '../lib/addCategory';
import { useStore } from '../lib/store';
import { q, supabase } from '../lib/supabase';
import { useLoad } from '../lib/useLoad';

const blank = { name: '', brand: '', sku: '', price: '', quantity: '', description: '' };

/** Quick product entry for staff. The database decides who is allowed to save. */
export default function AddProduct() {
  const { session, place } = useStore();
  const [f, setF] = useState(blank);
  const [category, setCategory] = useState<string>();
  const [sub, setSub] = useState<string>();
  const [newCategory, setNewCategory] = useState('');
  const [photo, setPhoto] = useState<ImagePicker.ImagePickerAsset>();
  const set = (k: keyof typeof blank) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const load = useLoad(async () => {
    if (!session || !place) return null;
    const [access, categories, market] = await Promise.all([
      q<any>(supabase.rpc('my_access')),
      q<any[]>(supabase.from('categories').select('id,name,subcategories(id,name)').eq('is_active', true).order('sort')),
      q<any>(supabase.from('business_locations').select('currency_code').eq('id', place.marketId).single()),
    ]);
    return { allowed: access.permissions.includes('catalog'), stock: access.permissions.includes('inventory'), categories, currency: market.currency_code as string };
  }, [session?.user.id, place?.marketId]);

  const choose = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6, base64: true });
    if (!res.canceled) setPhoto(res.assets[0]);
  };

  if (!place) return <Screen><Empty icon="location-outline" title="Choose your location first." action="Save location" onPress={() => router.push('/location')} /></Screen>;
  return (
    <Screen>
      <State {...load}>{(d) => !d || !d.allowed ? <Empty icon="lock-closed-outline" title="You do not have permission to add products." /> : <>
        <Input label="Product name" value={f.name} onChangeText={set('name')} />
        <Input label="Brand" value={f.brand} onChangeText={set('brand')} />
        <T v="bold">Category</T>
        <Chips value={category} options={d.categories.map((c) => ({ value: c.id as string, label: c.name as string }))} onChange={(v) => { setCategory(v); setSub(undefined); }} />
        <Input label="Or type a new category" value={newCategory} onChangeText={setNewCategory} />
        {!!newCategory.trim() && <Button kind="outline" title="Add category" onPress={async () => { setCategory(await addCategory(newCategory)); setSub(undefined); setNewCategory(''); load.reload(); }} />}
        {category && <><T v="bold">Subcategory</T><Chips value={sub} options={(d.categories.find((c) => c.id === category)?.subcategories ?? []).map((s: any) => ({ value: s.id as string, label: s.name as string }))} onChange={setSub} /></>}
        <Input label="Price (TZS)" value={f.price} onChangeText={(v) => set('price')(v.replace(/[^0-9.]/g, ''))} keyboardType="numeric" />
        {d.stock && <Input label="Quantity in stock" value={f.quantity} onChangeText={(v) => set('quantity')(v.replace(/\D/g, ''))} keyboardType="number-pad" />}
        <Input label="SKU (optional)" value={f.sku} onChangeText={set('sku')} autoCapitalize="characters" />
        <Input label="Description" value={f.description} onChangeText={set('description')} multiline />
        {photo && <Image source={photo.uri} style={{ width: 160, height: 160, borderRadius: 12, alignSelf: 'center' }} contentFit="cover" />}
        <Button kind="outline" icon="image-outline" title={photo ? 'Change photo' : 'Choose photo'} onPress={choose} />
        <Button title="Save product" onPress={async () => {
          if (!f.name.trim() || !category || !Number(f.price)) throw new Error('Enter the name, category and price.');
          const product = await q<{ id: string }>(supabase.from('products').insert({
            name: f.name.trim(), brand: f.brand.trim(), description: f.description.trim(), category_id: category, subcategory_id: sub ?? null,
            currency_code: d.currency, price: Number(f.price), sku: f.sku.trim() || `HAV-${Date.now().toString(36).toUpperCase()}`,
          }).select('id').single());
          // the product exists from here on: report later failures without inviting a duplicate
          const problems: string[] = [];
          if (photo?.base64) {
            try {
              const bytes = Uint8Array.from(atob(photo.base64), (ch) => ch.charCodeAt(0));
              const type = photo.mimeType && ['image/png', 'image/webp'].includes(photo.mimeType) ? photo.mimeType : 'image/jpeg';
              const path = `products/${product.id}/${Date.now()}.${type.split('/')[1]}`;
              await q(supabase.storage.from('images').upload(path, bytes, { contentType: type }));
              await q(supabase.from('product_images').insert({ product_id: product.id, url: supabase.storage.from('images').getPublicUrl(path).data.publicUrl, sort: 1 }));
            } catch (e: any) { problems.push(e.message); }
          }
          if (d.stock && Number(f.quantity) > 0) {
            try {
              const variant = await q<{ id: string }>(supabase.from('product_variants').select('id').eq('product_id', product.id).limit(1).single());
              await q(supabase.rpc('adjust_stock', { p_variant: variant.id, p_location: place.marketId, p_change: Number(f.quantity), p_reason: 'Opening stock' }));
            } catch (e: any) { problems.push(e.message); }
          }
          setF(blank); setPhoto(undefined);
          notify('Product added', problems.join('\n'));
          router.back();
        }} />
      </>}</State>
    </Screen>
  );
}
