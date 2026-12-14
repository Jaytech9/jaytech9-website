// Lists Datify's plans with the plan id each JayTech bundle needs (CRM → Data sales → bundle →
// "Datify plan ID") and your reseller cost.
// Run:  DATIFY_API_KEY=dk_live_… node tools/datify-plans.mjs
// The key stays on your computer; don't save it in this folder.
const key = process.env.DATIFY_API_KEY;
if (!key) { console.error('Set DATIFY_API_KEY first, e.g. DATIFY_API_KEY=dk_live_… node tools/datify-plans.mjs'); process.exit(1); }
const res = await fetch('https://datify.handitechlime.com/api/v1/plans', { headers: { authorization: `Bearer ${key}` } });
const body = await res.json().catch(() => ({}));
if (!res.ok || !body.success) { console.error(`Datify ${res.status}: ${body.message ?? 'no message'}`); process.exit(1); }
const net = { MTN: 'MTN', TELECEL: 'Telecel', AIRTEL_TIGO: 'AirtelTigo' };
console.log('Network      Plan id  Size     Validity  Your cost');
for (const p of body.data.plans) {
  console.log(`${(net[p.network] ?? p.network).padEnd(12)} ${String(p.id).padEnd(8)} ${String(p.data_volume).padEnd(8)} ${String(p.validity_days ? p.validity_days + ' days' : 'none').padEnd(9)} GH₵ ${Number(p.price).toFixed(2)}`);
}
