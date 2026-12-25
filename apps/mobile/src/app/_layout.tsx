import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Empty } from '../components/ui';
import { tr } from '../lib/i18n';
import { StoreProvider, useStore } from '../lib/store';
import { configured } from '../lib/supabase';
import { c } from '../lib/theme';

const titles: Record<string, string> = {
  'auth/login': 'Sign in', 'auth/register': 'Create account', 'auth/forgot': 'Reset password', location: 'Your location',
  products: 'Products', search: 'Search', filters: 'Filters', 'product/[id]': 'Product', checkout: 'Checkout',
  addresses: 'Delivery addresses', 'address-form': 'Address', payment: 'Payment', 'confirmation/[id]': 'Order placed',
  orders: 'My orders', 'order/[id]': 'Order details', 'track/[id]': 'Track order', profile: 'My profile',
  notifications: 'Notifications', support: 'Customer support', about: 'About us', privacy: 'Privacy policy',
  terms: 'Terms and conditions', deliveries: 'My deliveries', 'add-product': 'Add product', payments: 'Payment history', manage: 'Manage shop',
};

function Pages() {
  useStore(); // headers follow the chosen language
  return (
    <Stack screenOptions={{ headerStyle: { backgroundColor: c.black }, headerTintColor: c.white, headerTitleStyle: { fontWeight: '700' }, headerBackButtonDisplayMode: 'minimal' }}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="onboarding" options={{ headerShown: false }} />
      <Stack.Screen name="(tabs)" options={{ headerShown: false, title: tr('Home') }} />
      {Object.entries(titles).map(([name, title]) => <Stack.Screen key={name} name={name} options={{ title: tr(title) }} />)}
    </Stack>
  );
}

export default function Layout() {
  if (!configured) return <Empty icon="construct-outline" title="The app is not connected yet. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY (see the installation guide)." />;
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <StatusBar style="light" />
        <Pages />
      </StoreProvider>
    </SafeAreaProvider>
  );
}
