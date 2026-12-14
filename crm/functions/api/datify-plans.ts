// GET /api/datify-plans → Datify's current plans at OUR reseller price, for CRM → Data sales → "Import from Datify".
// Uses the DATIFY_API_KEY secret on the server; the key never reaches the browser.
import type { Ctx } from '../_lib/env';
import { fail, json } from '../_lib/http';

type Plan = { id: number | string; network: string; network_label?: string; plan_name?: string; data_volume?: string; validity_days?: number | null; price: number };

export const onRequestGet = async (ctx: Ctx) => {
  try {
    if (!ctx.env.DATIFY_API_KEY) return json({ error: 'Add the DATIFY_API_KEY secret to the CRM first.' }, 400);
    const res = await fetch('https://datify.handitechlime.com/api/v1/plans', { headers: { authorization: `Bearer ${ctx.env.DATIFY_API_KEY}` }, signal: AbortSignal.timeout(10_000) });
    const r = (await res.json().catch(() => ({}))) as { success?: boolean; message?: string; data?: { plans?: Plan[] } };
    if (!res.ok || !r.success) return json({ error: `Datify ${res.status}: ${r.message ?? 'could not load plans'}` }, 502);
    const net: Record<string, string> = { MTN: 'mtn', TELECEL: 'telecel', AIRTEL_TIGO: 'at' };
    const plans = (r.data?.plans ?? []).map((p) => {
      const gb = Number(String(p.data_volume ?? p.plan_name ?? '').match(/([\d.]+)\s*GB/i)?.[1] ?? NaN);
      return {
        id: String(p.id), network: net[p.network] ?? null, label: p.network_label ?? p.network, name: p.plan_name ?? '',
        gb: Number.isFinite(gb) ? gb : null, validity_days: p.validity_days ?? null, cost: Math.round(Number(p.price) * 100),
      };
    }).filter((p) => p.network && p.gb);
    return json({ plans });
  } catch (e) { return fail(e); }
};
