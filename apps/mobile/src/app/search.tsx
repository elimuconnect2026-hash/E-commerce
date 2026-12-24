import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Button, Chips, Input, Screen, T } from '../components/ui';
import { tr } from '../lib/i18n';

export default function Search() {
  const [text, setText] = useState('');
  const [recent, setRecent] = useState<string[]>([]);
  useEffect(() => { AsyncStorage.getItem('searches').then((v) => setRecent(JSON.parse(v || '[]'))); }, []);
  const go = (term: string) => {
    const t = term.trim();
    if (!t) return;
    const next = [t, ...recent.filter((x) => x !== t)].slice(0, 8);
    setRecent(next); AsyncStorage.setItem('searches', JSON.stringify(next));
    router.push({ pathname: '/products', params: { search: t, title: tr('Search') } });
  };
  return (
    <Screen>
      <Input label="Search products, brands or SKU" value={text} onChangeText={setText} autoFocus returnKeyType="search" onSubmitEditing={() => go(text)} />
      <Button title="Search" icon="search" onPress={() => go(text)} />
      <Button kind="outline" title="Search with filters" onPress={() => router.push({ pathname: '/filters', params: { search: text } })} />
      {recent.length > 0 && <><T v="h2">Recent searches</T><Chips options={recent.map((r) => ({ value: r, label: r }))} onChange={go} />
        <Button kind="link" title="Clear history" onPress={() => { setRecent([]); AsyncStorage.removeItem('searches'); }} /></>}
    </Screen>
  );
}
