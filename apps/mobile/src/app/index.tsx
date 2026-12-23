import { Image } from 'expo-image';
import { Redirect } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Text } from 'react-native';
import { useStore } from '../lib/store';
import { c } from '../lib/theme';

export default function Splash() {
  const { ready, onboarded, place } = useStore();
  const [done, setDone] = useState(false);
  const fade = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(fade, { toValue: 1, duration: 800, useNativeDriver: true }).start(() => setTimeout(() => setDone(true), 500)); }, [fade]);
  if (ready && done) return <Redirect href={!onboarded ? '/onboarding' : !place ? '/location' : '/home'} />;
  return (
    <Animated.View style={{ flex: 1, backgroundColor: c.black, alignItems: 'center', justifyContent: 'center', gap: 18, opacity: fade }}>
      <Image source={require('../../assets/splash-icon.png')} style={{ width: 190, height: 190 }} />
      <Text style={{ color: c.gold, fontSize: 20, letterSpacing: 4, fontWeight: '700', textAlign: 'center' }}>HASSAN AMANA VIJORA</Text>
    </Animated.View>
  );
}
