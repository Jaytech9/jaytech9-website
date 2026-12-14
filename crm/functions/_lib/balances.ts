// Balances the business must keep topped up: Arkesel SMS credit and the Datify data wallet.
// Read by the bell (api/attention.ts) and CRM → Data sales (api/balances.ts). Each is optional: without its
// key it is simply not shown. Cached for 5 minutes so the bell (every minute) doesn't hammer either service.
import type { Env } from './env';

export const TOPUP = {
  sms: 'https://sms.arkesel.com/user/sms/purchase-sms-plan',   // Arkesel → Recharge → Purchase SMS plan
  datify: 'https://datify.handitechlime.com/wallet',            // Datify → Wallet → Top up
};
export interface Balances {
  sms: { credits: number; low: boolean; limit: number; topup: string } | null;
  datify: { cedis: number; low: boolean; limit: number; topup: string } | null;
  checked_at: string;
}

let cache: { at: number; value: Balances } | null = null;

async function getJson(url: string, headers: Record<string, string>) {
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(8_000) });
  if (!res.ok) throw new Error(`${res.status}`);
  return res.json() as Promise<any>;
}

export async function getBalances(env: Env, fresh = false): Promise<Balances> {
  if (!fresh && cache && Date.now() - cache.at < 5 * 60_000) return cache.value;
  const value: Balances = { sms: null, datify: null, checked_at: new Date().toISOString() };
  if (env.ARKESEL_API_KEY) {
    try {
      // GET /api/v2/clients/balance-details → { data: { sms_balance: "2003", main_balance: "GHS 20.99" } }
      const r = await getJson('https://sms.arkesel.com/api/v2/clients/balance-details', { 'api-key': env.ARKESEL_API_KEY });
      const credits = Number(String(r?.data?.sms_balance ?? '').replace(/[^\d.]/g, ''));
      const limit = Number(env.SMS_LOW_CREDIT ?? 20);
      if (Number.isFinite(credits)) value.sms = { credits, limit, low: credits <= limit, topup: TOPUP.sms };
    } catch (e) { console.error('arkesel balance', (e as Error).message); }
  }
  if (env.DATIFY_API_KEY) {
    try {
      // GET /api/v1/balance → { success: true, data: { balance: 142.5, currency: "GHS" } }
      const r = await getJson('https://datify.handitechlime.com/api/v1/balance', { authorization: `Bearer ${env.DATIFY_API_KEY}` });
      const cedis = Number(r?.data?.balance);
      const limit = Number(env.DATIFY_LOW_BALANCE ?? 50);
      if (r?.success && Number.isFinite(cedis)) value.datify = { cedis, limit, low: cedis < limit, topup: TOPUP.datify };
    } catch (e) { console.error('datify balance', (e as Error).message); }
  }
  cache = { at: Date.now(), value };
  return value;
}
