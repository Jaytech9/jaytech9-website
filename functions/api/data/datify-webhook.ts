// POST /api/data/datify-webhook — Datify tells us when a bundle is delivered, failed or refunded.
// Set it in Datify → API Access → Webhook URL: https://jaytech9.com/api/data/datify-webhook
// and copy the webhook secret into Cloudflare as DATIFY_WEBHOOK_SECRET.
import type { Env } from '../../_lib/env';
import { applyDatifyStatus, datifySignatureOk } from '../../_lib/data';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const raw = await request.text();
  if (!(await datifySignatureOk(env, raw, request.headers.get('x-datify-signature')))) return new Response('invalid signature', { status: 401 });
  try {
    const evt = JSON.parse(raw) as { event?: string; data?: { reference?: string; status?: string } };
    if (evt.data?.reference && evt.data.status && evt.event !== 'ping') {
      // Datify can be faster than us saving its reference after /buy. Unknown reference → 404, and Datify
      // retries in 1 minute (also harmless for bundles bought by hand on the Datify dashboard).
      if (!(await applyDatifyStatus(env, evt.data.reference, evt.data.status))) return new Response('unknown reference', { status: 404 });
    }
  } catch (e) { console.error('datify webhook', (e as Error).message); }
  return new Response('ok');   // 2xx once the signature is good, so Datify doesn't retry; events are safe to repeat
};
