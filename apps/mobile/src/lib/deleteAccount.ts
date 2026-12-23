import { supabase } from './supabase';

export async function deleteAccount() {
  const { error } = await supabase.functions.invoke('delete-account', { method: 'POST' });
  if (error) {
    const body = await (error as any).context?.json?.().catch(() => null);
    throw new Error(body?.error ?? 'Could not delete the account. Please try again.');
  }
  await supabase.auth.signOut({ scope: 'local' });
}
