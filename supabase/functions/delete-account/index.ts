// Deletes the signed-in user's own account.
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (status: number, body: object) => Response.json(body, { status, headers: cors });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return reply(405, { error: 'Method not allowed' });
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const token = req.headers.get('Authorization')?.replace('Bearer ', '') ?? '';
  const { data: { user } } = await db.auth.getUser(token);
  if (!user) return reply(401, { error: 'Please sign in' });
  const cleared = await db.rpc('anonymize_account', { p_user: user.id });
  if (cleared.error) return reply(409, { error: cleared.error.message });
  // soft delete: sign-in and email are removed, the id stays so order records remain valid
  const removed = await db.auth.admin.deleteUser(user.id, true);
  if (removed.error) return reply(500, { error: 'Could not finish deleting. Please try again.' });
  return reply(200, { deleted: true });
});
