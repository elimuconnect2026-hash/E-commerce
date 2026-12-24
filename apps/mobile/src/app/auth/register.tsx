import { tr } from '../../lib/i18n';
import { router } from 'expo-router';
import { useState } from 'react';
import { Button, Input, notify, Screen, T } from '../../components/ui';
import { supabase } from '../../lib/supabase';

export default function Register() {
  const [f, setF] = useState({ name: '', email: '', phone: '', password: '' });
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  return (
    <Screen>
      <T v="h1">Create your account</T>
      <Input label="Full name" value={f.name} onChangeText={set('name')} autoComplete="name" />
      <Input label="Email" value={f.email} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" />
      <Input label="Phone number" value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" />
      <Input label="Password (at least 8 characters)" value={f.password} onChangeText={set('password')} secureTextEntry />
      <Button kind="link" title="Read the terms and privacy policy" onPress={() => router.push('/terms')} />
      <Button title="Create account" onPress={async () => {
        if (!f.name.trim()) throw new Error('Enter your name.');
        if (f.password.length < 8) throw new Error('Password must be at least 8 characters.');
        const { data, error } = await supabase.auth.signUp({ email: f.email.trim(), password: f.password, options: { data: { full_name: f.name.trim(), phone: f.phone.trim() } } });
        if (error) throw new Error(tr(error.message));
        if (data.session) { router.dismissTo('/home'); router.push('/address-form'); }
        else { notify('Check your email', 'Confirm your address, then sign in.'); router.replace('/auth/login'); }
      }} />
    </Screen>
  );
}
