// Settings for the website's server code. Bindings are set in /wrangler.toml; secrets in
// Cloudflare → Workers & Pages → jaytech9-website → Settings → Variables and Secrets.
export interface Env {
  DB: D1Database;                 // the shared "jaytech9" D1 database
  FILES?: R2Bucket;               // private file storage for client uploads (optional until the bucket exists)
  PAYSTACK_SECRET_KEY?: string;   // sk_test_… while testing, sk_live_… once Paystack approves the account
  // JayTech Data Package: Datify (datify.handitechlime.com) sends the bundles. See functions/_lib/data.ts.
  // Leave DATIFY_API_KEY unset to sell with manual delivery: paid orders wait in CRM → Data sales.
  DATIFY_API_KEY?: string;        // dk_live_… from Datify → API Access (secret)
  DATIFY_WEBHOOK_SECRET?: string; // from Datify → API Access → Webhook (secret)
  // Text-message alerts to the owner (Arkesel, same account as the CRM). Optional.
  ARKESEL_API_KEY?: string;       // secret
  SMS_SENDER_ID?: string;         // registered sender name, e.g. JayTech9
  ALERT_PHONE?: string;           // who gets alerts, e.g. 0506181501
  DATIFY_LOW_BALANCE?: string;    // GH₵; text when the Datify wallet drops below this (default 50)
  DATA_ALERT_ABOVE?: string;      // GH₵; text for any data order above this (default 50). Smaller sales: CRM only
  DATA_SHOP_OPEN?: string;        // "1" to take orders; anything else shows "opening soon"
}
