import { tr } from '../../lib/i18n';
import { router } from 'expo-router';
import { useState } from 'react';
import { Button, Input, Screen, T } from '../../components/ui';
import { supabase } from '../../lib/supabase';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const submit = async () => {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw new Error(tr(error.message));
    if (router.canGoBack()) router.back(); else router.replace('/home');
  };
  return (
    <Screen>
      <T v="h1">Welcome back</T>
      <Input label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
      <Input label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" />
      <Button title="Sign in" onPress={submit} />
      <Button kind="link" title="Forgot password?" onPress={() => router.push('/auth/forgot')} />
      <Button kind="outline" title="Create an account" onPress={() => router.replace('/auth/register')} />
    </Screen>
  );
}
