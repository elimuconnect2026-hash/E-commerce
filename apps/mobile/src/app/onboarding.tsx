import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, LangToggle, Row, T } from '../components/ui';
import { useStore } from '../lib/store';
import { c } from '../lib/theme';

const pages = [
  ['shirt-outline', 'Fashion and technology', 'Clothing, accessories, phones and laptops in one store.'],
  ['location-outline', 'Shop for your location', 'See what is available near you, with delivery charges before you pay.'],
  ['cube-outline', 'Follow every order', 'Track your order from confirmation to your door.'],
] as const;

export default function Onboarding() {
  const [i, setI] = useState(0);
  const { finishOnboarding } = useStore();
  const done = () => { finishOnboarding(); router.replace('/location'); };
  const [icon, title, body] = pages[i];
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.black, padding: 28, justifyContent: 'space-between' }}>
      <Row><LangToggle dark /><View style={{ backgroundColor: c.gold, borderRadius: 999 }}><Button kind="outline" title="Skip" onPress={done} /></View></Row>
      <View style={{ alignItems: 'center', gap: 16 }}>
        <Ionicons name={icon} size={96} color={c.gold} />
        <T v="h1" style={{ color: c.white, textAlign: 'center' }}>{title}</T>
        <T style={{ color: '#CFCFCF', textAlign: 'center' }}>{body}</T>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {pages.map((_, n) => <View key={n} style={{ width: n === i ? 24 : 8, height: 8, borderRadius: 4, backgroundColor: n === i ? c.gold : '#444' }} />)}
        </View>
      </View>
      <View style={{ backgroundColor: c.gold, borderRadius: 999 }}>
        <Button kind="outline" title={i === pages.length - 1 ? 'Start shopping' : 'Next'} onPress={() => (i === pages.length - 1 ? done() : setI(i + 1))} />
      </View>
    </SafeAreaView>
  );
}
