// Tests for the JayTech Data Package (shop → Paystack → Datify → alerts) against a real SQLite copy of the
// database, with Paystack, Datify and Arkesel faked. Run from the project folder:
//   npx esbuild tests/data-shop.test.ts --bundle --platform=node --format=esm --outfile=/tmp/data-shop.test.mjs && node /tmp/data-shop.test.mjs
// Needs Node 22+ (built-in node:sqlite).
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { createHmac } from 'node:crypto';
import * as orderApi from '../functions/api/data/order';
import * as statusApi from '../functions/api/data/status';
import * as bundlesApi from '../functions/api/data/bundles';
import * as dwh from '../functions/api/data/datify-webhook';
import * as pwh from '../functions/api/paystack-webhook';

// ---- D1 shim over SQLite ----
const sql = new DatabaseSync(':memory:');
sql.exec(readFileSync('database/schema.sql', 'utf8'));
const stmt = (q: string, args: any[] = []) => ({
  bind: (...a: any[]) => stmt(q, a),
  first: async <T>() => (sql.prepare(q).get(...args) as T) ?? null,
  all: async <T>() => ({ results: sql.prepare(q).all(...args) as T[] }),
  run: async () => { const r = sql.prepare(q).run(...args); return { meta: { changes: Number(r.changes) } }; },
});
const DB: any = { prepare: (q: string) => stmt(q), batch: async (s: any[]) => Promise.all(s.map((x) => x.run())) };

// ---- mocked outside services ----
let datifyBalance = 100, datifyBuy: () => { status: number; body: any } = () => ({ status: 200, body: { success: true, data: { reference: 'DTF-' + Math.random().toString(36).slice(2, 8), status: 'completed', amount: 4.62, wallet_balance: datifyBalance -= 4.62 } } });
let paystackTx: Record<string, any> = {};
const sms: string[] = [], buys: any[] = [];
globalThis.fetch = (async (url: string, init: any = {}) => {
  const j = (status: number, body: any) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  if (url.includes('api.paystack.co/transaction/initialize')) return j(200, { status: true, data: { authorization_url: 'https://checkout.paystack.com/x' } });
  if (url.includes('api.paystack.co/transaction/verify/')) { const ref = decodeURIComponent(url.split('/').pop()!); return j(200, { status: true, data: paystackTx[ref] ?? { status: 'abandoned' } }); }
  if (url.endsWith('/api/v1/buy')) { buys.push(JSON.parse(init.body)); const r = datifyBuy(); return j(r.status, r.body); }
  if (url.endsWith('/api/v1/balance')) return j(200, { success: true, data: { balance: datifyBalance } });
  if (url.includes('/api/v1/status')) return j(200, { success: true, data: { status: 'completed' } });
  if (url.includes('sms.arkesel.com')) { sms.push(JSON.parse(init.body).message); return j(200, {}); }
  throw new Error('unexpected fetch ' + url);
}) as any;

const env: any = { DB, PAYSTACK_SECRET_KEY: 'sk_test_x', DATA_SHOP_OPEN: '1', DATIFY_API_KEY: 'dk_live_x', DATIFY_WEBHOOK_SECRET: 'whsec', ARKESEL_API_KEY: 'ak', ALERT_PHONE: '0506181501' };
const pending: Promise<any>[] = [];
const ctx = (request: Request) => ({ request, env, waitUntil: (p: Promise<any>) => pending.push(p) }) as any;
const flush = async () => { await Promise.all(pending.splice(0)); };

let pass = 0, fail = 0;
const ok = (c: any, name: string) => { if (c) { pass++; console.log('  ✓', name); } else { fail++; console.log('  ✗', name); } };
const row = (ref: string) => sql.prepare('SELECT * FROM data_orders WHERE ref = ?').get(ref) as any;

sql.prepare("INSERT INTO data_bundles (id, network, label, size_mb, validity, price, cost, provider_code, active, sort) VALUES ('b1','mtn','1 GB',1000,'No expiry',499,462,'12',1,10)").run();
sql.prepare("INSERT INTO data_bundles (id, network, label, size_mb, price, cost, provider_code, active, sort) VALUES ('b10','mtn','10 GB',10000,4950,4621,'20',1,20)").run();
sql.prepare("INSERT INTO data_bundles (id, network, label, size_mb, price, cost, provider_code, active, sort) VALUES ('bx','at','1 GB',1000,480,445,NULL,1,30)").run();
sql.prepare("INSERT INTO data_bundles (id, network, label, size_mb, price, cost, provider_code, active, sort) VALUES ('off','at','2 GB',2000,1000,889,'7',0,40)").run();

const buy = async (bundle: string, recipient = '024 123 4567', extra: any = {}) => {
  const res = await orderApi.onRequestPost(ctx(new Request('https://jaytech9.com/api/data/order', { method: 'POST', headers: { 'cf-connecting-ip': String(Math.random()) }, body: JSON.stringify({ bundle, recipient, ...extra }) })));
  await flush();
  return { status: res.status, body: await res.json() as any };
};
const paystackSign = (raw: string) => createHmac('sha512', env.PAYSTACK_SECRET_KEY).update(raw).digest('hex');
const paystackHook = async (ref: string, sig?: string) => {
  const raw = JSON.stringify({ event: 'charge.success', data: { reference: ref } });
  const res = await pwh.onRequestPost(ctx(new Request('https://jaytech9.com/api/paystack-webhook', { method: 'POST', headers: { 'x-paystack-signature': sig ?? paystackSign(raw) }, body: raw })));
  await flush(); return res.status;
};
const pay = (ref: string, amount: number) => { paystackTx[ref] = { status: 'success', amount, currency: 'GHS', channel: 'mobile_money', paid_at: new Date().toISOString(), reference: ref }; };
const datifyHook = async (reference: string, status: string, secret = 'whsec') => {
  const raw = JSON.stringify({ id: 'e1', event: 'purchase.' + status, data: { reference, status } });
  const t = Math.floor(Date.now() / 1000);
  const sig = `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${raw}`).digest('hex')}`;
  const res = await dwh.onRequestPost(ctx(new Request('https://jaytech9.com/api/data/datify-webhook', { method: 'POST', headers: { 'x-datify-signature': sig }, body: raw })));
  return res.status;
};
const status = async (ref: string) => (await (await statusApi.onRequestGet(ctx(new Request('https://jaytech9.com/api/data/status?ref=' + ref)))).json()) as any;

console.log('Shop and bundles');
{ const b = await (await bundlesApi.onRequestGet(ctx(new Request('https://x/api/data/bundles')))).json() as any;
  ok(b.open === true && b.bundles.length === 3 && !b.bundles.some((x: any) => x.id === 'off'), 'lists only bundles on sale, shop open');
  ok(!('cost' in b.bundles[0]), 'never shows your cost to buyers'); }
{ env.DATA_SHOP_OPEN = '0'; const r = await buy('b1'); ok(r.status === 503, 'closed shop refuses orders'); env.DATA_SHOP_OPEN = '1'; }
ok((await buy('off')).status === 400, 'bundle switched off cannot be bought');
ok((await buy('b1', '12345')).status === 400, 'bad phone number refused');

console.log('Normal sale, GH₵ 4.99');
let r = await buy('b1', '+233 24 123 4567');
ok(r.status === 200 && r.body.url.includes('paystack'), 'checkout opens');
let o = row(r.body.ref);
ok(o.status === 'pending' && o.amount === 499 && o.recipient === '0241234567', 'order saved at server price, +233 number normalised');
ok(sms.length === 0, 'no text: wallet covers it');
ok((await status(r.body.ref)).status === 'pending', 'order page shows waiting for payment');
pay(r.body.ref, 499);
ok(await paystackHook(r.body.ref) === 200, 'Paystack webhook accepted');
o = row(r.body.ref);
ok(o.status === 'delivered' && buys.at(-1).plan_id === '12' && buys.at(-1).phone === '0241234567', 'Datify sent it with the right plan id and number');
ok(sms.length === 0, 'no text for an ordinary sale');
await paystackHook(r.body.ref); await status(r.body.ref);
ok(buys.length === 1, 'repeat webhook + return to site never send twice');
ok((await status(r.body.ref)).status === 'delivered' && (await status(r.body.ref)).recipient === '024••••567', 'buyer sees "sent", number masked');
ok(await paystackHook(r.body.ref, 'bad') === 401, 'forged Paystack webhook refused');

console.log('Wallet too low (GH₵ 3 in Datify)');
datifyBalance = 3;
r = await buy('b1');
ok(sms.some((m) => m.includes('TOP UP NOW') && m.includes('GHS 3.00')), 'TOP UP NOW text as the buyer starts paying');
ok(sms.every((m) => !m.includes('₵')), 'texts use GHS, not ₵ (1 credit each)');
datifyBuy = () => ({ status: 402, body: { success: false, message: 'Insufficient wallet balance' } });
pay(r.body.ref, 499); await paystackHook(r.body.ref);
o = row(r.body.ref);
ok(o.status === 'paid' && o.error.startsWith('Datify 402'), 'order waits as "Paid, send now"');
ok(sms.some((m) => m.includes('NOT SENT') && m.includes('wallet too low')), 'NOT SENT text says top up');
ok((await status(r.body.ref)).status === 'paid', 'buyer sees "payment received"');

console.log('Big order, GH₵ 49.50 vs limit GH₵ 40');
datifyBalance = 500; env.DATA_ALERT_ABOVE = '40'; sms.length = 0;
datifyBuy = () => ({ status: 200, body: { success: true, data: { reference: 'DTF-BIG', status: 'completed', amount: 46.21, wallet_balance: datifyBalance -= 46.21 } } });
r = await buy('b10'); pay(r.body.ref, 4950); await paystackHook(r.body.ref);
ok(row(r.body.ref).status === 'delivered' && sms.some((m) => m.includes('big order')), 'big order text sent');
delete env.DATA_ALERT_ABOVE;

console.log('Low-balance text once');
datifyBalance = 52; sms.length = 0;
datifyBuy = () => ({ status: 200, body: { success: true, data: { reference: 'DTF-L' + Math.random(), status: 'completed', amount: 4.62, wallet_balance: datifyBalance -= 4.62 } } });
r = await buy('b1'); pay(r.body.ref, 499); await paystackHook(r.body.ref);
ok(sms.filter((m) => m.includes('down to')).length === 1, 'text when wallet crosses below GH₵ 50');
r = await buy('b1'); pay(r.body.ref, 499); await paystackHook(r.body.ref);
ok(sms.filter((m) => m.includes('down to')).length === 1, 'no repeat on the next sale');

console.log('Datify still processing, then webhook');
datifyBalance = 500; sms.length = 0;
datifyBuy = () => ({ status: 200, body: { success: true, data: { reference: 'DTF-PEND', status: 'processing' } } });
r = await buy('b1'); pay(r.body.ref, 499); await paystackHook(r.body.ref);
ok(row(r.body.ref).status === 'sending', 'order "sending"');
ok(await datifyHook('DTF-UNKNOWN', 'completed') === 404, 'unknown Datify reference → retry later');
ok(await datifyHook('DTF-PEND', 'completed', 'wrong') === 401, 'forged Datify webhook refused');
ok(await datifyHook('DTF-PEND', 'completed') === 200 && row(r.body.ref).status === 'delivered', 'Datify webhook marks it sent');

console.log('Datify failure');
datifyBuy = () => ({ status: 200, body: { success: true, data: { reference: 'DTF-FAIL', status: 'pending' } } });
r = await buy('b1'); pay(r.body.ref, 499); await paystackHook(r.body.ref);
await datifyHook('DTF-FAIL', 'failed');
ok(row(r.body.ref).status === 'failed' && sms.some((m) => m.includes('FAILED')), 'failed → "refund the buyer" + text');
ok((await status(r.body.ref)).status === 'failed', 'buyer told they will be refunded');

console.log('Order page polls Datify');
datifyBuy = () => ({ status: 200, body: { success: true, data: { reference: 'DTF-POLL', status: 'processing' } } });
r = await buy('b1'); pay(r.body.ref, 499); await paystackHook(r.body.ref);
ok((await status(r.body.ref)).status === 'delivered', 'waiting page picks up delivery from Datify /status');

console.log('Bundle without plan id');
sms.length = 0;
r = await buy('bx', '0261234567'); pay(r.body.ref, 480); await paystackHook(r.body.ref);
ok(row(r.body.ref).status === 'paid' && sms.some((m) => m.includes('SEND BY HAND')), 'waits for you + SEND BY HAND text');

console.log('Payment through the order page (no webhook)');
datifyBuy = () => ({ status: 200, body: { success: true, data: { reference: 'DTF-R', status: 'completed', amount: 4.62, wallet_balance: 400 } } });
r = await buy('b1'); pay(r.body.ref, 499);
ok((await status(r.body.ref)).status === 'delivered', 'returning buyer triggers payment check and sending');

console.log('Tampered amount');
r = await buy('b10'); pay(r.body.ref, 100); await paystackHook(r.body.ref);
ok(row(r.body.ref).status === 'failed', 'underpaid order is not sent');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
