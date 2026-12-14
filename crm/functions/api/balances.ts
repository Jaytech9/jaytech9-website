// GET /api/balances → SMS credit (Arkesel) and data wallet (Datify), each with a low flag and its top-up link.
// ?fresh=1 skips the 5-minute cache (the "Check now" button).
import type { Ctx } from '../_lib/env';
import { fail, json } from '../_lib/http';
import { getBalances } from '../_lib/balances';

export const onRequestGet = async (ctx: Ctx) => {
  try { return json(await getBalances(ctx.env, new URL(ctx.request.url).searchParams.get('fresh') === '1')); }
  catch (e) { return fail(e); }
};
