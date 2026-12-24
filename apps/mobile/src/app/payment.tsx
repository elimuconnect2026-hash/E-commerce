import { router } from 'expo-router';
import { Card, Empty, Screen, State, T } from '../components/ui';
import { useStore } from '../lib/store';
import { q, supabase } from '../lib/supabase';
import { useLoad } from '../lib/useLoad';
import { tr } from '../lib/i18n';

export default function Payment() {
  const { place, checkout, setCheckout } = useStore();
  const load = useLoad(() => q<any[]>(supabase.from('payment_methods').select('*').eq('business_location_id', place?.marketId).eq('is_enabled', true).order('name')), [place?.marketId]);
  return (
    <Screen>
      <State {...load}>{(list) => !list.length ? <Empty icon="card-outline" title="No payment methods are available here yet. Please contact support." action="Contact support" onPress={() => router.push('/support')} />
        : <>{list.map((p) => (
          <Card key={p.id} selected={p.id === checkout.paymentId} onPress={() => { setCheckout({ paymentId: p.id }); router.back(); }}>
            <T v="h2">{p.name}</T>
            <T v="muted">{tr(p.instructions || (p.kind === 'cash_on_delivery' ? 'Pay in cash when your order arrives.' : 'Payment instructions appear after ordering.'))}</T>
          </Card>
        ))}</>}</State>
    </Screen>
  );
}
