// GET /api/data/bundles — the bundles on sale, plus a delivery-speed summary for the shop's top card.
// The /data/ page reads this when it opens, so price changes in the CRM show straight away.
// Delivery info is aggregate only (times, no numbers or names).
import type { Env } from '../../_lib/env';
import { NETWORKS, shopOpen } from '../../_lib/data';

export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  let rows: { id: string; network: string; label: string; size_mb: number; validity: string | null; price: number }[] = [];
  let recent: { paid_at: string; delivered_at: string }[] = [];
  try {
    rows = (await env.DB.prepare('SELECT id, network, label, size_mb, validity, price FROM data_bundles WHERE active = 1 ORDER BY network, sort, size_mb').all<typeof rows[number]>()).results;
    recent = (await env.DB.prepare("SELECT paid_at, delivered_at FROM data_orders WHERE status = 'delivered' AND paid_at IS NOT NULL AND delivered_at IS NOT NULL AND delivered_at > ? ORDER BY delivered_at DESC LIMIT 15")
      .bind(new Date(Date.now() - 3 * 86_400_000).toISOString()).all<typeof recent[number]>()).results;
  } catch { /* tables not created yet: the shop shows "opening soon" */ }
  // Typical wait = median minutes from payment to delivery over the last few orders (last 3 days).
  const mins = recent.map((r) => Math.max(0, (Date.parse(r.delivered_at) - Date.parse(r.paid_at)) / 60_000)).sort((a, b) => a - b);
  const typical = mins.length >= 2 ? Math.max(1, Math.round(mins[Math.floor(mins.length / 2)])) : null;
  const last = recent[0] ? { paid_at: recent[0].paid_at, delivered_at: recent[0].delivered_at } : null;
  return new Response(JSON.stringify({ open: shopOpen(env) && rows.length > 0, networks: NETWORKS, bundles: rows, delivery: { typical_min: typical, last } }), {
    headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=30' },
  });
};
