import * as Crypto from 'expo-crypto';
import { router } from 'expo-router';
import { Summary } from '../components/Summary';
import { Button, Card, Chips, notify, Row, Screen, SignInPrompt, State, T } from '../components/ui';
import { money } from '../lib/format';
import { getQuote } from '../lib/quote';
import { useStore } from '../lib/store';
import { q, supabase } from '../lib/supabase';
import { useLoad } from '../lib/useLoad';
import { tr } from '../lib/i18n';

export default function Checkout() {
  const { session, place, checkout, setCheckout, refresh, settings } = useStore();
  const load = useLoad(async () => {
    if (!session || !place) return null;
    const addresses = await q<any[]>(supabase.from('addresses').select('*,districts(name,region_id,regions(name,business_location_id))')
      .eq('user_id', session.user.id).order('is_default', { ascending: false }).order('created_at'));
    // only addresses served by the selected market can be used
    const usable = addresses.filter((a) => a.districts.regions.business_location_id === place.marketId);
    const address = usable.find((a) => a.id === checkout.addressId) ?? usable[0];
    let quote = await getQuote(place.marketId, address?.district_id, undefined, checkout.coupon);
    const pickupOption = quote.delivery_options.find((o) => o.pickup);
    const deliveries = quote.delivery_options.filter((o) => !o.pickup);
    const pickup = !!checkout.pickup && !!pickupOption;
    const method = pickup ? pickupOption : deliveries.find((o) => o.method_id === checkout.methodId) ?? deliveries[0];
    // collecting at the shop needs no address
    if (method) quote = await getQuote(place.marketId, pickup ? undefined : address?.district_id, method.method_id, checkout.coupon);
    const [payments, profile] = await Promise.all([
      q<any[]>(supabase.from('payment_methods').select('*').eq('business_location_id', place.marketId).eq('is_enabled', true).order('name')),
      q<any>(supabase.from('profiles').select('full_name,email,phone').eq('id', session.user.id).single()),
    ]);
    return { address, method, quote, profile, pickup, pickupOption, deliveries, // with a single payment method there is nothing to choose
      payment: payments.find((p) => p.id === checkout.paymentId) ?? (payments.length === 1 ? payments[0] : undefined) };
  }, [session?.user.id, place?.marketId, checkout.addressId, checkout.methodId, checkout.pickup, checkout.paymentId, checkout.coupon]);
  if (!session) return <SignInPrompt what="check out" />;

  return (
    <Screen>
      <State {...load}>{(d) => d && <>
        <Card><T v="h2">Your details</T><T>{d.profile.full_name}</T><T v="muted">{d.profile.email}{d.profile.phone ? ` · ${d.profile.phone}` : ''}</T></Card>
        {d.pickupOption && <Card>
          <T v="h2">How will you get your order?</T>
          <Chips value={d.pickup ? 'pickup' : 'delivery'} options={[{ value: 'delivery', label: tr('Deliver to me') }, { value: 'pickup', label: tr('I will pick it up') }]}
            onChange={(v) => setCheckout({ pickup: v === 'pickup' })} />
          <T v="muted">{d.pickup ? 'No delivery fee. You collect your order at our shop.' : 'We bring your order to you. A delivery fee applies.'}</T>
        </Card>}
        {d.pickup ? <Card>
          <T v="h2">Pick up at the shop</T>
          <T>{settings.business_address || tr('Contact us for the shop location.')}</T>
          <T v="muted">We will notify you when your order is ready.</T>
        </Card> : <>
          <Card>
            <Row><T v="h2">Deliver to</T><Button kind="link" title={d.address ? 'Change' : 'Add address'} onPress={() => router.push({ pathname: '/addresses', params: { pick: '1' } })} /></Row>
            {d.address ? <><T>{d.address.recipient_name} · {d.address.phone}</T><T v="muted">{[d.address.street, d.address.area, d.address.custom_district || d.address.districts.name, d.address.custom_region || d.address.districts.regions.name].filter(Boolean).join(', ')}</T></>
              : <T v="muted">{tr('Add a delivery address in {area} or change your location.', { area: place?.label.split(', ')[1] ?? tr('your area') })}</T>}
          </Card>
          <Card>
            <T v="h2">Delivery method</T>
            {d.address && !d.deliveries.length && <T v="error">Delivery is not yet configured for this address. Please contact support.</T>}
            <Chips value={d.method?.method_id} options={d.deliveries.map((o) => ({ value: o.method_id, label: `${o.name} · ${Number(o.fee) ? money(o.fee, d.quote.currency) : tr('Free')}` }))}
              onChange={(v) => setCheckout({ methodId: v })} />
            {d.method && <T v="muted">{d.method.max_days > 0 ? tr('Estimated {days} day(s).', { days: d.method.min_days === d.method.max_days ? d.method.max_days : `${d.method.min_days}–${d.method.max_days}` }) : ''} {d.method.description}</T>}
          </Card>
        </>}
        <Card>
          <Row><T v="h2">Payment</T><Button kind="link" title={d.payment ? 'Change' : 'Choose'} onPress={() => router.push('/payment')} /></Row>
          <T v="muted">{d.payment?.name ?? tr('No payment method selected')}</T>
        </Card>
        <Card>
          <T v="h2">Order summary</T>
          {d.quote.lines.map((l) => <Row key={l.variant_id}><T style={{ flex: 1 }}>{l.quantity} × {l.name}{l.variant_label ? ` (${l.variant_label})` : ''}</T><T>{money(l.line_total, d.quote.currency)}</T></Row>)}
        </Card>
        <Summary q={d.quote} />
        {d.quote.problems.map((p) => <T key={p} v="error">{p}</T>)}
        {!d.pickup && !d.address && <>
          <T v="error">Add a delivery address before placing your order.</T>
          <Button kind="outline" icon="location-outline" title="Add address" onPress={() => router.push('/address-form')} />
        </>}
        {!d.payment && <T v="error">Choose a payment method before placing your order.</T>}
        <Button title={tr('Place order · {total}', { total: money(d.quote.total, d.quote.currency) })}
          disabled={(!d.pickup && !d.address) || !d.method || !d.payment || d.quote.problems.length > 0}
          onPress={async () => {
            // the same key is reused on retry, so a slow network cannot create two orders
            const key = checkout.key ?? Crypto.randomUUID();
            setCheckout({ key });
            try {
              const id = await q<string>(supabase.rpc('place_order', { p_location: place!.marketId, p_address: d.pickup ? null : d.address.id, p_method: d.method!.method_id,
                p_payment: d.payment.id, p_coupon: checkout.coupon || null, p_expected_total: d.quote.total, p_key: key }));
              setCheckout({ coupon: '', key: undefined });
              await refresh();
              router.replace(`/confirmation/${id}`);
            } catch (e: any) { notify('Order not placed', e.message); load.reload(); }
          }} />
      </>}</State>
    </Screen>
  );
}
