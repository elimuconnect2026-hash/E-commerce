// FimiPay mobile money (Push USSD). Secrets live only in Supabase Edge Function secrets:
//   FIMIPAY_SECRET_KEY      sk_test_... or sk_live_...
//   FIMIPAY_WEBHOOK_SECRET  from the FimiPay dashboard
// An order becomes PAID only after this function asks FimiPay for the status itself.
import { createClient } from 'npm:@supabase/supabase-js@2';

const API = 'https://fimipay.com/api/v1';
const KEY = (Deno.env.get('FIMIPAY_SECRET_KEY') ?? '').trim();
const HOOK = (Deno.env.get('FIMIPAY_WEBHOOK_SECRET') ?? '').trim();
const MODE = KEY.startsWith('sk_live_') ? 'live' : KEY.startsWith('sk_test_') ? 'test' : null;
const SUCCESS = ['SUCCESS', 'PAID', 'COMPLETED'];
const FAILURE = ['CANCELLED', 'USERCANCELLED', 'REJECTED', 'FAILED', 'FAILURE'];

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (status: number, body: object) => Response.json(body, { status, headers: cors });
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

async function fimipay(path: string, body: object) {
  const res = await fetch(API + path, {
    method: 'POST',
    headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
  });
  const json = await res.json().catch(() => null);
  return { ok: res.ok && json !== null && json.status !== 'error', code: res.status, json };
}

// Asks FimiPay for the real status and records it. Returns pending | success | failed.
async function verify(attempt: any): Promise<string> {
  if (attempt.status === 'success') return 'success';
  if (attempt.environment !== MODE) return attempt.status;
  const r = await fimipay('/payment/order_status', { order_id: attempt.provider_order_id ?? attempt.merchant_ref });
  if (!r.ok) return attempt.status;
  const data = r.json.data ?? r.json;
  const status = String(data.payment_status ?? '').toUpperCase();
  if (SUCCESS.includes(status)) {
    if (data.amount != null && Number(data.amount) !== Number(attempt.amount)) return attempt.status;
    const { error } = await db.rpc('fimipay_mark_paid', { p_attempt: attempt.id });
    if (error) throw new Error(error.message);
    return 'success';
  }
  if (FAILURE.includes(status)) {
    await db.from('fimipay_attempts').update({ status: 'failed', updated_at: new Date().toISOString() }).eq('id', attempt.id).neq('status', 'success');
    return 'failed';
  }
  return attempt.status;
}

async function webhook(req: Request) {
  if (!HOOK || !MODE) return reply(503, { error: 'Not configured' });
  const raw = await req.text();
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(HOOK), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(raw)));
  const expected = [...mac].map((b) => b.toString(16).padStart(2, '0')).join('');
  const got = req.headers.get('x-fimipay-signature') ?? '';
  let diff = expected.length ^ got.length;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ got.charCodeAt(i);
  if (diff !== 0) return reply(401, { error: 'Invalid signature' });
  let id = '';
  try { id = String(JSON.parse(raw).order_id ?? ''); } catch { return reply(400, { error: 'Invalid JSON' }); }
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(id)) return reply(400, { error: 'Invalid order_id' });
  const { data } = await db.from('fimipay_attempts').select('*').or(`provider_order_id.eq.${id},merchant_ref.eq.${id}`).limit(1);
  if (!data?.length) return reply(404, { error: 'Unknown order' });
  return reply(200, { status: await verify(data[0]) });
}

const phone255 = (value: string) => {
  const d = value.replace(/\D/g, '');
  const local = d.startsWith('255') ? d.slice(3) : d.startsWith('0') ? d.slice(1) : d;
  return /^[67]\d{8}$/.test(local) ? `255${local}` : null;
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return reply(405, { error: 'Method not allowed' });
  try {
    if (new URL(req.url).pathname.endsWith('/webhook')) return await webhook(req);

    const token = req.headers.get('Authorization')?.replace('Bearer ', '') ?? '';
    const { data: { user } } = await db.auth.getUser(token);
    if (!user) return reply(401, { error: 'Please sign in' });
    const body = await req.json().catch(() => ({}));

    // In test mode no real money moves, so only the shop's administrators may use it.
    const { data: roles } = await db.from('user_roles').select('role').eq('user_id', user.id).in('role', ['super_admin', 'administrator']);
    const available = MODE === 'live' || (MODE === 'test' && !!roles?.length);
    if (body.action === 'config') return reply(200, { available, test: MODE === 'test' });

    const { data: order } = await db.from('orders')
      .select('id,order_no,total,currency_code,payment_kind,payment_status,status,user_id,shipping_address')
      .eq('id', String(body.order_id ?? '')).eq('user_id', user.id).maybeSingle();
    if (!order) return reply(404, { error: 'Order not found' });
    const { data: attempts } = await db.from('fimipay_attempts').select('*').eq('order_id', order.id).order('created_at', { ascending: false }).limit(5);

    if (body.action === 'check') {
      let status = attempts?.[0]?.status ?? 'none';
      for (const a of attempts ?? []) {
        const s = await verify(a);
        if (a === attempts![0]) status = s;
        if (s === 'success') { status = s; break; }
      }
      return reply(200, { status });
    }

    if (body.action !== 'start') return reply(400, { error: 'Unknown action' });
    if (!available) return reply(403, { error: 'FimiPay is not available yet' });
    if (order.payment_kind !== 'mobile_money') return reply(409, { error: 'This order does not use mobile money' });
    if (['cancelled', 'refunded'].includes(order.status) || ['paid', 'refunded'].includes(order.payment_status)) return reply(409, { error: 'This order cannot be paid' });
    if (order.currency_code !== 'TZS') return reply(409, { error: 'Only TZS is supported' });
    const phone = phone255(String(body.phone ?? ''));
    if (!phone) return reply(400, { error: 'Enter a valid Tanzanian mobile number' });
    const last = attempts?.[0];
    if (last?.status === 'pending' && Date.now() - Date.parse(last.created_at) < 90_000) return reply(429, { error: 'A payment request was just sent. Check your phone.' });

    const merchant_ref = `hav_${order.order_no}_${crypto.randomUUID().slice(0, 8)}`;
    const { data: attempt, error } = await db.from('fimipay_attempts')
      .insert({ order_id: order.id, merchant_ref, amount: order.total, currency_code: order.currency_code, phone, environment: MODE })
      .select('*').single();
    if (error) throw new Error(error.message);

    const r = await fimipay('/payment/create_order', {
      order_id: merchant_ref, amount: Number(order.total), currency: order.currency_code, buyer_phone: phone,
      buyer_name: String((order.shipping_address as any)?.recipient ?? ''), buyer_email: user.email ?? '',
      ...(MODE === 'test' ? { test_outcome: Deno.env.get('FIMIPAY_TEST_OUTCOME') || 'success' } : {}),
    });
    if (!r.ok) {
      console.error('create_order', r.code, r.json?.message);
      if (r.code >= 400 && r.code < 500) await db.from('fimipay_attempts').update({ status: 'failed' }).eq('id', attempt.id);
      return reply(502, { error: String(r.json?.message ?? 'FimiPay did not accept the request') });
    }
    if (r.json.data?.order_id) {
      attempt.provider_order_id = String(r.json.data.order_id);
      await db.from('fimipay_attempts').update({ provider_order_id: attempt.provider_order_id }).eq('id', attempt.id);
    }
    return reply(200, { status: await verify(attempt) });
  } catch (e) {
    console.error(e);
    return reply(500, { error: 'Something went wrong. Please try again.' });
  }
});
