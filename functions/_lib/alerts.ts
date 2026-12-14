// Text-message alerts to the owner's phone (Arkesel). Never throws: an alert that can't be sent must not
// stop an order. Needs ARKESEL_API_KEY and ALERT_PHONE in Cloudflare; without them alerts are skipped
// (the CRM bell still shows everything).
import type { Env } from './env';

const intl = (p: string) => { const d = p.replace(/\D/g, ''); return d.startsWith('0') && d.length === 10 ? '233' + d.slice(1) : d; };

export async function alertOwner(env: Env, message: string) {
  if (!env.ARKESEL_API_KEY || !env.ALERT_PHONE) return;
  // "₵" isn't in the basic SMS alphabet: one would make the text Unicode (70 characters a part instead of 160)
  // and cost about twice the credit. Plain "GHS" keeps each alert to one SMS.
  message = message.replace(/GH₵\s?/g, 'GHS ').replace(/[→’]/g, (c) => (c === '→' ? 'to' : "'"));
  try {
    const res = await fetch('https://sms.arkesel.com/api/v2/sms/send', {
      method: 'POST',
      headers: { 'api-key': env.ARKESEL_API_KEY, 'content-type': 'application/json' },
      body: JSON.stringify({ sender: env.SMS_SENDER_ID ?? 'JayTech9', message: message.slice(0, 450), recipients: [intl(env.ALERT_PHONE)] }),
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) console.error('alert sms', res.status);
  } catch (e) { console.error('alert sms', (e as Error).message); }
}
