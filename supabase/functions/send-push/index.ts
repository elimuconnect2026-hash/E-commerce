// Delivers unsent notifications through the Expo push service. Schedule it (e.g. every minute)
// and send the header  x-cron-secret: <CRON_SECRET>. Deploy with --no-verify-jwt.
import { createClient } from 'npm:@supabase/supabase-js@2';

Deno.serve(async (req) => {
  const secret = Deno.env.get('CRON_SECRET');
  if (!secret || req.headers.get('x-cron-secret') !== secret) return new Response('Forbidden', { status: 403 });
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data, error } = await db.from('notifications')
    .select('id,title,body,order_id,profiles!inner(push_token)')
    .is('pushed_at', null).not('profiles.push_token', 'is', null)
    .gte('created_at', new Date(Date.now() - 86_400_000).toISOString()).order('created_at').limit(100);
  if (error) return new Response(error.message, { status: 500 });
  if (!data.length) return Response.json({ sent: 0 });
  const res = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data.map((n: any) => ({ to: n.profiles.push_token, title: n.title, body: n.body, data: { orderId: n.order_id } }))),
  });
  if (!res.ok) return new Response(`Push service error ${res.status}`, { status: 502 });
  await db.from('notifications').update({ pushed_at: new Date().toISOString() }).in('id', data.map((n) => n.id));
  return Response.json({ sent: data.length });
});
