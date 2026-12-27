import { useEffect, useState } from 'react';
import { tr } from '../lib/i18n';
import { useStore } from '../lib/store';
import { supabase } from '../lib/supabase';
import { Button, Card, Input, notify, T } from './ui';

async function call(body: object) {
  const { data, error } = await supabase.functions.invoke('fimipay', { body });
  if (error) {
    const detail = await (error as any).context?.json?.().catch(() => null);
    throw new Error(detail?.error ?? error.message);
  }
  return data;
}

export function FimiPay({ orderId, phone, onPaid }: { orderId: string; phone: string; onPaid: () => void }) {
  const [config, setConfig] = useState<{ available: boolean; test: boolean }>();
  const [number, setNumber] = useState(phone);
  const [status, setStatus] = useState('');
  const [tries, setTries] = useState(0);
  const { refresh } = useStore();
  const paid = () => { refresh().catch(() => {}); onPaid(); };

  useEffect(() => { call({ action: 'config' }).then(setConfig).catch(() => {}); }, []);

  const check = async () => {
    const r = await call({ action: 'check', order_id: orderId });
    setStatus(r.status);
    if (r.status === 'success') paid();
  };
  // poll for two minutes while the customer approves on their phone
  useEffect(() => {
    if (status !== 'pending' || tries >= 24) return;
    const t = setTimeout(() => { check().catch(() => {}).finally(() => setTries((n) => n + 1)); }, 5000);
    return () => clearTimeout(t);
  }, [status, tries]);

  if (!config) return null;
  if (!config.available) return <Card><T v="error">Online payment is not open yet. Please contact customer support.</T></Card>;
  return (
    <Card>
      <T v="h2">Pay now by phone (FimiPay)</T>
      {config.test && <T v="error">Test mode: no real money is taken.</T>}
      <Input label="Mobile money number" value={number} onChangeText={setNumber} keyboardType="phone-pad" />
      <Button title="Pay now" disabled={!number.trim() || (status === 'pending' && tries < 24)} onPress={async () => {
        try {
          const r = await call({ action: 'start', order_id: orderId, phone: number });
          setTries(0); setStatus(r.status);
          if (r.status === 'success') paid();
        } catch (e: any) { notify('Payment not started', e.message); }
      }} />
      {status === 'pending' && <T v="muted">Approve the request on your phone by entering your PIN.</T>}
      {status === 'failed' && <T v="error">Payment failed or was cancelled. You can try again.</T>}
      {status === 'success' && <T>{tr('Payment confirmed')}</T>}
      <Button kind="link" title="Check payment status" onPress={() => check().catch((e) => notify('Could not check', e.message))} />
    </Card>
  );
}
