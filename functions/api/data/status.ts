// GET /api/data/status?ref=JT9-DATA-… — where a data order stands. Called when the buyer comes back
// from Paystack and every few seconds while they wait. Asks Paystack directly if still pending.
import type { Env } from '../../_lib/env';
import { json, paystackVerify } from '../../_lib/orders';
import { isDataRef, markDataPaid, publicDataOrder, refreshFromDatify, type DataOrderRow } from '../../_lib/data';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const ref = new URL(request.url).searchParams.get('ref') ?? '';
  if (!isDataRef(ref)) return json({ error: 'Order not found.' }, 404);
  let o = await env.DB.prepare('SELECT * FROM data_orders WHERE ref = ?').bind(ref).first<DataOrderRow>();
  if (!o) return json({ error: 'Order not found.' }, 404);
  if (o.status === 'pending' && env.PAYSTACK_SECRET_KEY) {
    const tx = await paystackVerify(env, ref);
    if (tx?.status === 'success') o = ((await markDataPaid(env, ref, tx)) as DataOrderRow | null) ?? o;
  }
  if (o.status === 'sending' && o.provider_ref) {
    await refreshFromDatify(env, o.provider_ref);
    o = (await env.DB.prepare('SELECT * FROM data_orders WHERE ref = ?').bind(ref).first<DataOrderRow>()) ?? o;
  }
  return json(publicDataOrder(o));
};
