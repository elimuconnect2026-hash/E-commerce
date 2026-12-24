import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { tr } from '../../lib/i18n';
import { useStore } from '../../lib/store';
import { c } from '../../lib/theme';

const tabs = [['home', 'Home', 'home'], ['categories', 'Categories', 'grid'], ['wishlist', 'Wishlist', 'heart'], ['cart', 'Cart', 'bag'], ['account', 'Account', 'person']] as const;

export default function TabsLayout() {
  const { cartCount } = useStore();
  return (
    <Tabs screenOptions={{ headerStyle: { backgroundColor: c.black }, headerTintColor: c.gold, tabBarActiveTintColor: c.goldDark, tabBarInactiveTintColor: c.grey }}>
      {tabs.map(([name, title, icon]) => (
        <Tabs.Screen key={name} name={name} options={{ title: tr(title), headerShown: name !== 'home',
          tabBarBadge: name === 'cart' && cartCount ? cartCount : undefined,
          tabBarIcon: ({ color, size }) => <Ionicons name={`${icon}-outline`} color={color as string} size={size} /> }} />
      ))}
    </Tabs>
  );
}
