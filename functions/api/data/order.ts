// POST /api/data/order — { bundle, recipient, email? } → { url, ref } for Paystack checkout.
// The price is read from data_bundles here; the browser only says which bundle.
import type { Env } from '../../_lib/env';
import { tooMany } from '../../_lib/forms';
import { clean, json, now, paystackInit, uuid } from '../../_lib/orders';
import { ghPhone, NETWORKS, newDataRef, shopOpen, warnIfWalletShort, type Network } from '../../_lib/data';

export const onRequestPost: PagesFunction<Env> = async ({ request, env, waitUntil }) => {
  if (!shopOpen(env)) return json({ error: 'The data shop opens very soon. Please check back shortly.' }, 503);
  if (await tooMany(env, request.headers.get('cf-connecting-ip') ?? 'unknown')) return json({ error: 'Too many requests. Please wait a minute.' }, 429);
  const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const bundle = await env.DB.prepare('SELECT * FROM data_bundles WHERE id = ? AND active = 1').bind(String(b.bundle ?? ''))
    .first<{ id: string; network: Network; label: string; size_mb: number; price: number; cost: number | null }>();
  if (!bundle) return json({ error: 'That bundle is no longer available. Please choose another.' }, 400);
  const recipient = ghPhone(b.recipient);
  if (!recipient) return json({ error: 'Enter the 10-digit number that should get the data, e.g. 024 123 4567.' }, 400);
  let email = clean(b.email, 200)?.toLowerCase() ?? null;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: 'That email address does not look right. You can also leave it empty.' }, 400);
  // Paystack needs an email. Buyers without one get a placeholder; their receipt is the SMS from Paystack/MoMo.
  const payEmail = email ?? `${recipient}@buyers.jaytech9.com`;

  const ref = newDataRef();
  await env.DB.prepare(`INSERT INTO data_orders (id, ref, bundle_id, network, label, size_mb, recipient, email, amount, cost, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`)
    .bind(uuid(), ref, bundle.id, bundle.network, bundle.label, bundle.size_mb, recipient, payEmail, bundle.price, bundle.cost, now(), now()).run();
  try {
    const url = await paystackInit(env, {
      email: payEmail, amount: bundle.price, reference: ref,
      callback: `${new URL(request.url).origin}/data/order/?ref=${ref}`,
      metadata: {
        kind: 'data',
        custom_fields: [
          { display_name: 'Bundle', variable_name: 'bundle', value: `${NETWORKS[bundle.network]} ${bundle.label}` },
          { display_name: 'Number', variable_name: 'recipient', value: recipient },
        ],
      },
    });
    // Checked in the background so the buyer goes to Paystack without waiting.
    waitUntil(warnIfWalletShort(env, { ref, network: bundle.network, label: bundle.label, recipient, amount: bundle.price, cost: bundle.cost }));
    return json({ url, ref });
  } catch (e) {
    await env.DB.prepare("UPDATE data_orders SET status = 'cancelled', error = ?, updated_at = ? WHERE ref = ?").bind((e as Error).message, now(), ref).run();
    return json({ error: `Payment could not start: ${(e as Error).message}` }, 400);
  }
};
