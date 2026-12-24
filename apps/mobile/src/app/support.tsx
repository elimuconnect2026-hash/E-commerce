import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking } from 'react-native';
import { Button, Card, Input, notify, Screen, State, T } from '../components/ui';
import { day, label } from '../lib/format';
import { useStore } from '../lib/store';
import { q, supabase } from '../lib/supabase';
import { useLoad } from '../lib/useLoad';
import { tr } from '../lib/i18n';

export default function Support() {
  const { order, no } = useLocalSearchParams<{ order?: string; no?: string }>();
  const { session, settings } = useStore();
  const [subject, setSubject] = useState(no ? `Order #${no}` : '');
  const [message, setMessage] = useState('');
  const load = useLoad(async () => (session ? q<any[]>(supabase.from('support_tickets').select('*').eq('user_id', session.user.id).order('created_at', { ascending: false })) : []), [session?.user.id]);
  const open = (url: string) => Linking.openURL(url).catch(() => notify('Could not open', url));
  // FAQ format: blank line between entries, first line is the question
  const faq = (settings.faq || '').split(/\n\s*\n/).filter(Boolean);
  const none = !settings.support_whatsapp && !settings.support_phone && !settings.support_email;
  return (
    <Screen>
      {!!settings.support_whatsapp && <Button title="Chat on WhatsApp" icon="logo-whatsapp" onPress={() => open(`https://wa.me/${settings.support_whatsapp.replace(/\D/g, '')}`)} />}
      {!!settings.support_email && <Button kind="outline" title={tr('Email {email}', { email: settings.support_email })} icon="mail-outline" onPress={() => open(`mailto:${settings.support_email}`)} />}
      {!!settings.support_phone && <Button kind="outline" title={tr('Call {phone}', { phone: settings.support_phone })} icon="call-outline" onPress={() => open(`tel:${settings.support_phone}`)} />}
      {!!settings.business_address && <Card><T v="h2">Visit us</T><T>{settings.business_address}</T></Card>}
      {none && <T v="muted">Contact details will be published soon. You can send us a message below.</T>}
      {faq.length > 0 && <><T v="h2">Frequently asked questions</T>{faq.map((f, i) => { const [head, ...rest] = f.split('\n'); return <Card key={i}><T v="bold">{head}</T><T>{rest.join('\n')}</T></Card>; })}</>}
      <T v="h2">Send an inquiry</T>
      {!session ? <T v="muted">Sign in to send an inquiry.</T> : <>
        <Input label="Subject" value={subject} onChangeText={setSubject} maxLength={150} />
        <Input label="Message" value={message} onChangeText={setMessage} multiline maxLength={3000} />
        <Button title="Send" disabled={!subject.trim() || !message.trim()} onPress={async () => {
          await q(supabase.from('support_tickets').insert({ user_id: session.user.id, order_id: order || null, subject, message }));
          setSubject(''); setMessage(''); notify('Message sent'); load.reload();
        }} />
        <State {...load}>{(list) => <>{list.map((t) => (
          <Card key={t.id}><T v="bold">{t.subject}</T><T v="muted">{label(t.status)} · {day(t.created_at)}</T><T>{t.message}</T>
            {!!t.reply && <T v="gold">{tr('Reply: {text}', { text: t.reply })}</T>}</Card>
        ))}</>}</State>
      </>}
    </Screen>
  );
}
