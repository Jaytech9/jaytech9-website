// JayTech Data Package: shared rules for selling data bundles.
// Money is in pesewas (GH₵ 1 = 100). The price always comes from data_bundles on the server, never
// from the browser. One order = one bundle to one number.
//
// Flow: /api/data/order saves a "pending" order and opens Paystack → Paystack confirms (webhook or the
// buyer's return to /data/order/) → markDataPaid records it once → deliver() asks the provider to send it.
// The provider is Datify. If it isn't connected, or sending fails, the order stays "paid" in CRM → Data sales.
import type { Env } from './env';
import { now } from './orders';
import { alertOwner } from './alerts';

export const NETWORKS = { mtn: 'MTN', telecel: 'Telecel', at: 'AirtelTigo' } as const;
export type Network = keyof typeof NETWORKS;
export const isNetwork = (v: unknown): v is Network => typeof v === 'string' && v in NETWORKS;

export interface DataOrderRow {
  id: string; ref: string; bundle_id: string | null; network: Network; label: string; size_mb: number;
  recipient: string; email: string; amount: number; cost: number | null; status: string; channel: string | null;
  paid_at: string | null; delivered_at: string | null; provider_ref: string | null; attempts: number; error: string | null;
}

export const shopOpen = (env: Env) => env.DATA_SHOP_OPEN === '1' && !!env.PAYSTACK_SECRET_KEY;
export const providerReady = (env: Env) => !!env.DATIFY_API_KEY;
const DATIFY = 'https://datify.handitechlime.com/api/v1';
const cedis = (p: number) => `GH₵ ${(p / 100).toFixed(2)}`;
const what = (o: Pick<DataOrderRow, 'network' | 'label' | 'recipient' | 'amount'>) => `${NETWORKS[o.network]} ${o.label} to ${o.recipient} (paid ${cedis(o.amount)})`;

/** Ghana mobile number → 0XXXXXXXXX, or null. Accepts +233…, 233… and spaces/dashes. */
export function ghPhone(v: unknown) {
  let s = String(v ?? '').replace(/[\s()-]/g, '');
  if (s.startsWith('+233')) s = '0' + s.slice(4);
  else if (/^233\d{9}$/.test(s)) s = '0' + s.slice(3);
  return /^0[235]\d{8}$/.test(s) ? s : null;
}

/** Order number buyers can read out on the phone, e.g. JT9-DATA-7K4Q2M8P (no 0/O/1/I). */
export function newDataRef() {
  const abc = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  return 'JT9-DATA-' + Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => abc[b % abc.length]).join('');
}
export const isDataRef = (ref: string) => /^JT9-DATA-[2-9A-HJ-NP-Z]{8}$/.test(ref);

/** Record a successful Paystack payment once, checking the amount. Safe to call from webhook and redirect. */
export async function markDataPaid(env: Env, ref: string, tx: { amount?: number; currency?: string; channel?: string; paid_at?: string }) {
  const o = await env.DB.prepare('SELECT * FROM data_orders WHERE ref = ?').bind(ref).first<DataOrderRow>();
  if (!o) return null;
  if (o.status !== 'pending' && o.status !== 'cancelled') return o;
  if ((tx.amount ?? 0) < o.amount || (tx.currency && tx.currency !== 'GHS')) {
    await env.DB.prepare("UPDATE data_orders SET status = 'failed', error = ?, updated_at = ? WHERE id = ? AND status IN ('pending','cancelled')")
      .bind(`Paystack amount ${tx.amount} ${tx.currency} did not match ${o.amount} GHS`, now(), o.id).run();
    return { ...o, status: 'failed' };
  }
  const paidAt = tx.paid_at ? new Date(tx.paid_at).toISOString() : now();
  const claimed = await env.DB.prepare("UPDATE data_orders SET status = 'paid', channel = ?, paid_at = ?, updated_at = ? WHERE id = ? AND status IN ('pending','cancelled')")
    .bind(tx.channel ?? null, paidAt, now(), o.id).run();
  if (!claimed.meta.changes) return o;
  const after = await deliver(env, o.id);
  // No text for ordinary sales (they're in the CRM). Text only for big orders, above DATA_ALERT_ABOVE
  // (GH₵, default 50). Orders that can't be sent always text from deliver().
  const above = Number(env.DATA_ALERT_ABOVE ?? 50) * 100;
  if (after && (after.status === 'delivered' || after.status === 'sending') && o.amount > above)
    await alertOwner(env, `JayTech Data: big order ${o.ref}, ${what(o)}. ${after.status === 'delivered' ? 'Sent.' : 'Sending through Datify.'}`);
  if (!providerReady(env)) await alertOwner(env, `JayTech Data: new sale ${o.ref}, ${what(o)}. Datify isn't connected: send it by hand and Mark sent.`);
  return after;
}

/**
 * Ask Datify to send a paid order (POST /buy, docs: datify.handitechlime.com/docs). Claims the order
 * first ("paid" → "sending") so the webhook and the redirect can never both send it.
 * Each bundle needs its Datify plan id in data_bundles.provider_code (CRM → Data sales → bundle).
 * Datify debits our wallet; if the network fails it refunds our wallet and tells us by webhook.
 */
export async function deliver(env: Env, orderId: string) {
  const o = await env.DB.prepare('SELECT * FROM data_orders WHERE id = ?').bind(orderId).first<DataOrderRow>();
  if (!o || o.status !== 'paid' || !providerReady(env)) return o;
  const bundle = o.bundle_id ? await env.DB.prepare('SELECT provider_code FROM data_bundles WHERE id = ?').bind(o.bundle_id).first<{ provider_code: string | null }>() : null;
  if (!bundle?.provider_code) {
    await env.DB.prepare('UPDATE data_orders SET error = ?, updated_at = ? WHERE id = ?')
      .bind('No Datify plan id on this bundle. Send it by hand, then add the plan id in CRM → Data sales.', now(), o.id).run();
    await alertOwner(env, `JayTech Data: SEND BY HAND ${o.ref}, ${what(o)}. This bundle has no Datify plan id.`);
    return o;
  }
  const claim = await env.DB.prepare("UPDATE data_orders SET status = 'sending', attempts = attempts + 1, updated_at = ? WHERE id = ? AND status = 'paid'")
    .bind(now(), o.id).run();
  if (!claim.meta.changes) return o;

  let status: 'delivered' | 'sending' | 'paid' = 'paid', providerRef: string | null = null, error: string | null = null;
  try {
    const res = await fetch(`${DATIFY}/buy`, {
      method: 'POST',
      headers: { authorization: `Bearer ${env.DATIFY_API_KEY}`, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ phone: o.recipient, plan_id: bundle.provider_code }),
      signal: AbortSignal.timeout(25_000),
    });
    const r = (await res.json().catch(() => ({}))) as { success?: boolean; message?: string; data?: { reference?: string; status?: string; amount?: number; wallet_balance?: number } };
    providerRef = r.data?.reference ?? null;
    if (res.ok && r.success) {
      // completed → sent. pending / processing / pending_manual → Datify finishes it; webhook or /status tells us.
      status = r.data?.status === 'completed' ? 'delivered' : 'sending';
      // Text once when this sale takes the Datify wallet below the limit.
      const low = Number(env.DATIFY_LOW_BALANCE ?? 50), bal = r.data?.wallet_balance, spent = r.data?.amount ?? 0;
      if (typeof bal === 'number' && bal < low && bal + spent >= low)
        await alertOwner(env, `JayTech Data: Datify wallet is down to GH₵ ${bal.toFixed(2)}. Top up soon so orders keep sending.`);
    } else if (res.status === 409) {
      status = 'sending';                       // Datify already has this exact order in flight
      error = r.message ?? 'Duplicate of an order already in progress at Datify.';
    } else {
      // 402 = our Datify wallet is too low; 400/404 = wrong plan id; 502 = network failed (wallet refunded).
      error = `Datify ${res.status}: ${r.message ?? 'no message'}`.slice(0, 500);
    }
  } catch (e) {
    error = `Datify not reached: ${(e as Error).message}`.slice(0, 500);
  }
  await env.DB.prepare('UPDATE data_orders SET status = ?, provider_ref = COALESCE(?, provider_ref), error = ?, delivered_at = ?, updated_at = ? WHERE id = ?')
    .bind(status, providerRef, error, status === 'delivered' ? now() : null, now(), o.id).run();
  if (status === 'paid') {
    console.error('data delivery', o.ref, error);
    await alertOwner(env, `JayTech Data: NOT SENT ${o.ref}, ${what(o)}. ${error?.startsWith('Datify 402') ? 'Datify wallet too low: top up, then send it from Datify and Mark sent in the CRM.' : `Reason: ${error}. Send it by hand or refund.`}`);
  }
  return { ...o, status, error };
}

/**
 * Before the buyer pays: if the Datify wallet can't cover this bundle, text the owner straight away so they
 * can top up while the buyer is still on the Paystack page. Never blocks the sale; skipped if Datify is slow.
 */
export async function warnIfWalletShort(env: Env, o: { ref: string; network: Network; label: string; recipient: string; amount: number; cost: number | null }) {
  if (!providerReady(env) || o.cost == null) return;
  try {
    const res = await fetch(`${DATIFY}/balance`, { headers: { authorization: `Bearer ${env.DATIFY_API_KEY}` }, signal: AbortSignal.timeout(5_000) });
    const r = (await res.json().catch(() => ({}))) as { success?: boolean; data?: { balance?: number } };
    const bal = Number(r.data?.balance);
    if (r.success && Number.isFinite(bal) && bal * 100 < o.cost)
      await alertOwner(env, `JayTech Data: TOP UP NOW. A buyer is paying for ${what(o)} (your cost ${cedis(o.cost)}) but your Datify wallet has GH₵ ${bal.toFixed(2)}. Top up so it sends: datify.handitechlime.com/wallet`);
  } catch { /* deliver() still alerts if it can't send */ }
}

/** Datify's final word on an order (from its webhook or GET /status). */
export async function applyDatifyStatus(env: Env, providerRef: string, datifyStatus: string) {
  const o = await env.DB.prepare('SELECT * FROM data_orders WHERE provider_ref = ?').bind(providerRef).first<DataOrderRow>();
  if (!o) return false;   // not (yet) known here: the webhook asks Datify to retry
  if (!['sending', 'paid', 'delivered'].includes(o.status)) return true;
  if (datifyStatus === 'completed' && o.status !== 'delivered') {
    await env.DB.prepare("UPDATE data_orders SET status = 'delivered', delivered_at = ?, error = NULL, updated_at = ? WHERE id = ?").bind(now(), now(), o.id).run();
  } else if (datifyStatus === 'failed' || datifyStatus === 'refunded') {
    // Datify has refunded OUR wallet. The buyer still needs their money back: CRM shows "Failed, refund".
    await env.DB.prepare("UPDATE data_orders SET status = 'failed', error = ?, updated_at = ? WHERE id = ?")
      .bind(`Datify: ${datifyStatus} (our Datify wallet was refunded). Refund the buyer in Paystack, or send again by hand.`, now(), o.id).run();
    await alertOwner(env, `JayTech Data: FAILED ${o.ref}, ${what(o)}. Datify refunded your wallet. Send again or refund the buyer.`);
  }
  return true;
}

/** Ask Datify where a "sending" order stands (used while the buyer waits on the order page). */
export async function refreshFromDatify(env: Env, providerRef: string) {
  if (!providerReady(env)) return;
  try {
    const res = await fetch(`${DATIFY}/status?reference=${encodeURIComponent(providerRef)}`, {
      headers: { authorization: `Bearer ${env.DATIFY_API_KEY}` }, signal: AbortSignal.timeout(10_000),
    });
    const r = (await res.json().catch(() => ({}))) as { success?: boolean; data?: { status?: string } };
    if (r.success && r.data?.status) await applyDatifyStatus(env, providerRef, r.data.status);
  } catch { /* try again on the next check */ }
}

/** Datify signs webhooks: X-Datify-Signature: t=<unix>,v1=<hex HMAC-SHA256 of "<t>.<raw body>">. */
export async function datifySignatureOk(env: Env, raw: string, header: string | null) {
  if (!header || !env.DATIFY_WEBHOOK_SECRET) return false;
  const parts = Object.fromEntries(header.split(',').map((p) => p.split('=') as [string, string]));
  const t = Number(parts.t);
  if (!t || Math.abs(Date.now() / 1000 - t) > 300 || !parts.v1) return false;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.DATIFY_WEBHOOK_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${t}.${raw}`)));
  const hex = Array.from(mac, (b) => b.toString(16).padStart(2, '0')).join('');
  if (hex.length !== parts.v1.length) return false;
  let diff = 0;
  for (let i = 0; i < hex.length; i++) diff |= hex.charCodeAt(i) ^ parts.v1.charCodeAt(i);
  return diff === 0;
}

/** What a buyer may see about their order. */
export const publicDataOrder = (o: DataOrderRow) => ({
  ref: o.ref, network: NETWORKS[o.network], label: o.label, amount: o.amount,
  recipient: o.recipient.slice(0, 3) + '••••' + o.recipient.slice(-3),
  status: o.status === 'sending' ? 'paid' : o.status,
  paid_at: o.paid_at, delivered_at: o.delivered_at,
});
