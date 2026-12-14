// GET /api/data/bundles — the bundles on sale, grouped by network, with prices in pesewas.
// The /data/ page reads this when it opens, so price changes in the CRM show straight away.
import type { Env } from '../../_lib/env';
import { json } from '../../_lib/orders';
import { NETWORKS, shopOpen } from '../../_lib/data';

export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  let rows: { id: string; network: string; label: string; size_mb: number; validity: string | null; price: number }[] = [];
  try {
    rows = (await env.DB.prepare('SELECT id, network, label, size_mb, validity, price FROM data_bundles WHERE active = 1 ORDER BY network, sort, size_mb').all<typeof rows[number]>()).results;
  } catch { /* table not created yet: the shop shows "opening soon" */ }
  return new Response(JSON.stringify({ open: shopOpen(env) && rows.length > 0, networks: NETWORKS, bundles: rows }), {
    headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=30' },
  });
};
