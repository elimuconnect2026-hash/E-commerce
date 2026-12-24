import { tr } from '../../lib/i18n';
import { router } from 'expo-router';
import { useState } from 'react';
import { Button, Input, notify, Screen, T } from '../../components/ui';
import { supabase } from '../../lib/supabase';

export default function Forgot() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [sent, setSent] = useState(false);
  return (
    <Screen>
      <T>We will email you a code to reset your password.</T>
      <Input label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
      <Button kind={sent ? 'outline' : 'primary'} title={sent ? 'Send again' : 'Send code'} onPress={async () => {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
        if (error) throw new Error(tr(error.message));
        setSent(true);
      }} />
      {sent && <>
        <T v="muted">If an account exists for that address, a code is on its way.</T>
        <Input label="Code from the email" value={code} onChangeText={setCode} keyboardType="number-pad" />
        <Input label="New password" value={password} onChangeText={setPassword} secureTextEntry />
        <Button title="Set new password" onPress={async () => {
          if (password.length < 8) throw new Error('Password must be at least 8 characters.');
          const v = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'recovery' });
          if (v.error) throw new Error(v.error.message);
          const u = await supabase.auth.updateUser({ password });
          if (u.error) throw new Error(u.error.message);
          notify('Password changed'); router.dismissTo('/home');
        }} />
      </>}
    </Screen>
  );
}
