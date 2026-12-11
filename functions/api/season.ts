// GET /api/season → the festive season showing on the website right now, or {"season": null}.
// Read by src/scripts/season.ts on every page, so switching a season on or off in the CRM
// shows within about a minute, with no rebuild. Only public words leave the database here.
import type { Env } from '../_lib/env';

export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  const today = new Date().toISOString().slice(0, 10); // Ghana is on UTC all year
  let season: Record<string, unknown> | null = null;
  try {
    season = await env.DB.prepare(
      `SELECT id, preset, greeting, message, discount, promo_code, cta_label, cta_url, effect, palette, ends_on
         FROM seasons
        WHERE enabled = 1 AND (starts_on IS NULL OR starts_on <= ?1) AND (ends_on IS NULL OR ends_on >= ?1)
        ORDER BY updated_at DESC LIMIT 1`,
    ).bind(today).first();
  } catch {
    season = null; // table not created yet (migration 0007): no season
  }
  return new Response(JSON.stringify({ season }), {
    headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=60' },
  });
};
