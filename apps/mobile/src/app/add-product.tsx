import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { Button, Card, Chips, Empty, Input, notify, Screen, State, T } from '../components/ui';
import { addCategory } from '../lib/addCategory';
import { tr } from '../lib/i18n';
import { useStore } from '../lib/store';
import { q, supabase } from '../lib/supabase';
import { useLoad } from '../lib/useLoad';

type Colour = { key: number; name: string; quantity: string; photo?: ImagePicker.ImagePickerAsset };

const blank = { name: '', brand: '', sku: '', price: '', quantity: '', description: '' };

/** Quick product entry for staff. The database decides who is allowed to save. */
export default function AddProduct() {
  const { session, place } = useStore();
  const [f, setF] = useState(blank);
  const [category, setCategory] = useState<string>();
  const [sub, setSub] = useState<string>();
  const [newCategory, setNewCategory] = useState('');
  const [photo, setPhoto] = useState<ImagePicker.ImagePickerAsset>();
  const [colours, setColours] = useState<Colour[]>([]);
  const edit = (key: number, change: Partial<Colour>) => setColours((list) => list.map((x) => (x.key === key ? { ...x, ...change } : x)));
  const newKey = () => Date.now() + Math.random();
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

  // one photo per colour, all picked in one go
  const chooseColours = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6, base64: true, allowsMultipleSelection: true });
    if (!res.canceled) setColours((list) => [...list, ...res.assets.map((a) => ({ key: newKey(), name: '', quantity: '', photo: a }))]);
  };

  const upload = async (productId: string, asset: ImagePicker.ImagePickerAsset, sort: number) => {
    const bytes = Uint8Array.from(atob(asset.base64!), (ch) => ch.charCodeAt(0));
    const type = asset.mimeType && ['image/png', 'image/webp'].includes(asset.mimeType) ? asset.mimeType : 'image/jpeg';
    const path = `products/${productId}/${Date.now()}-${sort}.${type.split('/')[1]}`;
    await q(supabase.storage.from('images').upload(path, bytes, { contentType: type }));
    const url = supabase.storage.from('images').getPublicUrl(path).data.publicUrl;
    await q(supabase.from('product_images').insert({ product_id: productId, url, sort }));
    return url;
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
        <T v="bold">Colours</T>
        <T v="muted">Same design in different colours? Add them all here. The price is the same for every colour.</T>
        {colours.map((x) => (
          <Card key={x.key}>
            {x.photo && <Image source={x.photo.uri} style={{ width: 120, height: 120, borderRadius: 12, alignSelf: 'center' }} contentFit="cover" />}
            <Input label="Colour name (e.g. Black)" value={x.name} onChangeText={(v) => edit(x.key, { name: v })} />
            {d.stock && <Input label="Quantity of this colour" value={x.quantity} onChangeText={(v) => edit(x.key, { quantity: v.replace(/\D/g, '') })} keyboardType="number-pad" />}
            <Button kind="link" title="Remove colour" onPress={() => setColours((list) => list.filter((y) => y.key !== x.key))} />
          </Card>
        ))}
        <Button kind="outline" icon="images-outline" title="Choose photos of all colours" onPress={chooseColours} />
        <Button kind="link" title="Add a colour without a photo" onPress={() => setColours((list) => [...list, { key: newKey(), name: '', quantity: '' }])} />
        {d.stock && !colours.length && <Input label="Quantity in stock" value={f.quantity} onChangeText={(v) => set('quantity')(v.replace(/\D/g, ''))} keyboardType="number-pad" />}
        <Input label="SKU (optional)" value={f.sku} onChangeText={set('sku')} autoCapitalize="characters" />
        <Input label="Description" value={f.description} onChangeText={set('description')} multiline />
        {(!colours.length || photo) && <>
        {photo && <Image source={photo.uri} style={{ width: 160, height: 160, borderRadius: 12, alignSelf: 'center' }} contentFit="cover" />}
        <Button kind="outline" icon="image-outline" title={photo ? 'Change photo' : 'Choose photo'} onPress={choose} />
        </>}
        <Button title="Save product" onPress={async () => {
          if (!f.name.trim() || !category || !Number(f.price)) throw new Error('Enter the name, category and price.');
          if (d.stock) {
            const empty = colours.length ? colours.findIndex((x) => x.quantity === '') : f.quantity === '' ? 0 : -1;
            if (empty >= 0) throw new Error(colours.length ? tr('Type the quantity for colour number {n}.', { n: empty + 1 }) : 'Type the quantity in stock.');
          }
          // never block saving over colour names: number the empty and repeated ones
          const used = new Set<string>();
          const named = colours.map((x, i) => {
            const base = x.name.trim() || tr('Colour {n}', { n: i + 1 });
            let name = base;
            for (let k = 2; used.has(name.toLowerCase()); k++) name = `${base} ${k}`;
            used.add(name.toLowerCase());
            return { ...x, name };
          });
          const sku = f.sku.trim() || `HAV-${Date.now().toString(36).toUpperCase()}`;
          const product = await q<{ id: string }>(supabase.from('products').insert({
            name: f.name.trim(), brand: f.brand.trim(), description: f.description.trim(), category_id: category, subcategory_id: sub ?? null,
            currency_code: d.currency, price: Number(f.price), sku,
          }).select('id').single());
          // the product exists from here on: report later failures without inviting a duplicate
          const problems: string[] = [];
          if (photo?.base64) {
            try { await upload(product.id, photo, 0); } catch (e: any) { problems.push(e.message); }
          }
          // the database made the first variant with the product; the other colours are added here
          const rows: (Colour | undefined)[] = named.length ? named : [undefined];
          for (const [i, colour] of rows.entries()) {
            const quantity = Number(colour ? colour.quantity : f.quantity);
            try {
              let url: string | null = null;
              if (colour?.photo?.base64) {
                try { url = await upload(product.id, colour.photo, i + 1); } catch (e: any) { problems.push(`${colour.name}: ${e.message}`); }
              }
              const change = { colour: colour?.name ?? '', image_url: url };
              let variantId: string | undefined;
              if (i === 0) {
                const first = await q<{ id: string }>(supabase.from('product_variants').select('id').eq('product_id', product.id).limit(1).single());
                variantId = first.id;
                if (colour) await q(supabase.from('product_variants').update(change).eq('id', variantId).select('id').single());
              } else {
                variantId = (await q<{ id: string }>(supabase.from('product_variants').insert({ ...change, product_id: product.id, sku: `${sku}-${i + 1}` }).select('id').single())).id;
              }
              if (d.stock && quantity > 0) await q(supabase.rpc('adjust_stock', { p_variant: variantId, p_location: place.marketId, p_change: quantity, p_reason: 'Opening stock' }));
            } catch (e: any) { problems.push(colour ? `${colour.name}: ${e.message}` : e.message); }
          }
          setF(blank); setPhoto(undefined); setColours([]);
          notify('Product added', problems.join('\n'));
          router.back();
        }} />
      </>}</State>
    </Screen>
  );
}
