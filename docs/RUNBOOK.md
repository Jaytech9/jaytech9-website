# Runbook

Day-to-day operations: deploying, database changes, Cloudflare settings and fixing common problems.
All commands are run from the project folder:

```bash
cd ~/Desktop/Projects/jaytech9/jaytech9-website
```

## Deploy

| What changed | Command | Live in |
| --- | --- | --- |
| Website (`src/`, `public/`, `functions/`) | `git push origin main` | ~2 min (Cloudflare builds it) |
| CRM (`crm/`) | `bash crm/deploy.sh` | ~1 min |
| Scheduler (`crm/workers/scheduler/`) | `cd crm && npm run deploy:scheduler` | at once |

Commit first (`git add … && git commit -m "…"`), then push and deploy. After a website change that should reach
installed phone apps at once, bump `VERSION` in `public/sw.js` (and `crm/public/sw.js` for the CRM).

## Database changes (migrations)

Run each file **once**, in order, on the live database:

```bash
npx wrangler d1 execute jaytech9 --remote --file=database/migrations/0006_gallery_socials.sql
npx wrangler d1 execute jaytech9 --remote --file=database/migrations/0007_seasons.sql
npx wrangler d1 execute jaytech9 --remote --file=database/migrations/0008_data_shop.sql
```

| File | Adds | Status |
| --- | --- | --- |
| 0001–0005 | orders & payments, file kinds, blocked times, gallery & logos, design loves | run (Nov 2026) |
| 0006_gallery_socials.sql | several social links per gallery piece | **run before using the new social links** |
| 0007_seasons.sql | festive seasons | **run before opening CRM → Festive seasons** |
| 0008_data_shop.sql | JayTech Data Package bundles and orders | run (14 Dec 2026, D1 console) |

To check what the live database has: `npx wrangler d1 execute jaytech9 --remote --command="PRAGMA table_info(gallery_items)"`.

If you forget one, the CRM now says so plainly: *"The live database needs an update (missing "…")"*.

## Cloudflare settings to keep

| Where | Setting | Why |
| --- | --- | --- |
| Pages → jaytech9-crm → Settings → Variables | `WEBSITE_DEPLOY_HOOK` = the website's deploy hook URL | CRM changes rebuild the website (home page "Recent designs", reviews, projects) |
| Zero Trust → Access → Applications → CRM | Session duration **1 month** | The installed CRM app doesn't ask you to sign in every day |
| Pages → jaytech9-crm → Settings → Bindings | D1 `DB` → jaytech9, R2 `FILES` → jaytech9-files | Data and uploads |
| Pages → jaytech9-website → Settings → Bindings | same two | Website reads the same data |
| Pages → jaytech9-website → Settings → Variables | `DATA_SHOP_OPEN` = `1` | Opens jaytech9.com/data for orders (anything else shows "opening soon") |
| Pages → jaytech9-website → Settings → Variables | secret `ARKESEL_API_KEY`. Plain settings `SMS_SENDER_ID`, `ALERT_PHONE`, `DATA_SHOP_OPEN`, `DATIFY_LOW_BALANCE`, `DATA_ALERT_ABOVE` are in `wrangler.toml` [vars] (the dashboard only takes secrets for this project) | Text alerts: wallet can't cover an order, order not sent or failed, orders above GH₵ 50, wallet running low |
| Pages → jaytech9-crm → Settings → Variables | secret `DATIFY_API_KEY` (same key). `SMS_LOW_CREDIT`, `DATIFY_LOW_BALANCE` are in `crm/wrangler.toml` | CRM bell + Data sales show SMS credit and Datify wallet, with Top up links |
| Pages → jaytech9-website → Settings → Variables | `DATIFY_API_KEY`, `DATIFY_WEBHOOK_SECRET` (both encrypted) | Datify sends the data bundles automatically. Leave empty to send by hand from CRM → Data sales |

## Data shop (JayTech Data Package) launch checklist

The shop is at **jaytech9.com/data/**; orders and prices are in **CRM → Data sales**. How it works is in
`functions/_lib/data.ts`. Before taking real money:

1. **Provider: Datify** (datify.handitechlime.com). Reseller account *Jay Tech 9 Enterprise*
   (jaytech9.official@gmail.com), reseller pricing unlocked 14 Dec 2026. API docs: datify.handitechlime.com/docs.
   Fund the wallet (Wallet → Top up, minimum GH₵ 50, 1.95% MoMo fee) with a small amount first and test for a
   week before adding more. First top-up: GH₵ 50 on 14 Dec 2026. Wallet money can't be withdrawn as cash.
   Datify's own rules: report a missing bundle within 1 hour; no Turbonet/broadband or new/inactive SIMs;
   don't send two orders to the same MTN number at once.
2. **Run migration 0008** (above). Done 14 Dec 2026.
3. **Create an API key** in Datify → API Access (shown once, starts `dk_live_`). In Cloudflare → Pages →
   jaytech9-website → Settings → Variables, add `DATIFY_API_KEY` as an **encrypted** secret.
4. **Webhook**: in Datify → API Access set the webhook URL to `https://jaytech9.com/api/data/datify-webhook`,
   then add its secret to Cloudflare as `DATIFY_WEBHOOK_SECRET` (encrypted). Press "Test webhook" after deploying.
5. **Add bundles in CRM → Data sales → Bundles and prices.** Get each plan's id and your cost with
   `DATIFY_API_KEY=dk_live_… node tools/datify-plans.mjs`, then for each bundle enter the size, your selling
   price, the cost and the **Datify plan ID**. A bundle without a plan id is never sent automatically.
   Remember Paystack's fee on each payment.
6. **Test with Paystack test keys** on a preview deploy, then buy one real small bundle for your own number.
7. **Open the shop**: set `DATA_SHOP_OPEN = "1"` in `wrangler.toml` and push. Change the product's status to *Live* in
   `src/content/products.json`.
8. **Alerts** (with the Arkesel variables set). Ordinary sales are **not** texted; they're in CRM → Data sales.
   You get a text when:
   - a buyer starts paying for a bundle that costs more than your Datify wallet holds ("TOP UP NOW"),
     so you can top up before the payment finishes;
   - an order is paid but can't be sent (wallet too low, no plan id, Datify refused);
   - Datify reports a failure;
   - an order is above `DATA_ALERT_ABOVE` (GH₵, default 50);
   - once, when a sale takes the Datify wallet below `DATIFY_LOW_BALANCE` (default 50).
   The CRM bell rings for unsent and failed orders and for low SMS credit / Datify wallet, with Top up links.
9. **Every day**: open CRM → Data sales → *Needs action*. "Paid, send now" = send it; "Failed, refund" =
   refund in the Paystack dashboard (Transactions → the payment → Refund), then press "Mark refunded".
   Datify refunds *your* Datify wallet on its own when a network fails; the buyer's refund is yours to do.
   "Datify 402" in an error means the Datify wallet needs topping up.
   The terms promise refunds within 3 working days.

The Paystack webhook (`/api/paystack-webhook`) already handles data payments: no Paystack settings change.

**Tests:** `npx esbuild tests/data-shop.test.ts --bundle --platform=node --format=esm --outfile=/tmp/t.mjs && node /tmp/t.mjs`
runs 33 checks of the whole data flow (checkout, Paystack, Datify, webhooks, alerts) on a throwaway database.

## Troubleshooting

**"I uploaded a flyer in the CRM but it's not on the website."**
The design gallery now loads CRM pieces live, so it should show at once on jaytech9.com/design.
If it still doesn't: check the piece is set to *Show on website*, and its category is one of the gallery
categories. The home page "Recent designs" strip (pieces marked *Feature on home page*) still needs a
rebuild: check `WEBSITE_DEPLOY_HOOK` (above) or use CRM → Settings → Publish.

**CRM shows "The live database needs an update".** Run the newest migration (above).

**Festive ribbon doesn't show.** In CRM → Festive seasons the season must be *On the website* (green) and
today must be between its first and last day. Visitors who pressed × don't see it again for that season
(test in a private window). It can take up to a minute (cache).

**CRM app asks to sign in again.** Cloudflare Access session ended; raise the session duration (above).

**"Upload failed" on a video.** Use Chrome (it shrinks the video); very long videos: post them on
TikTok/Instagram/YouTube and add the link instead (max 95 MB).

## Installing the CRM on a phone

Open crm.jaytech9.com and sign in, then:
- **iPhone (Safari):** Share → Add to Home Screen → Add.
- **Android (Chrome):** ⋮ menu → Install app (or Add to Home screen).
- **Computer (Chrome/Edge):** the install icon in the address bar, or CRM menu → Install the app.

Data is never stored on the phone; the app always shows the live database.

## Backups

See DEPLOY.md → Backups (`npx wrangler d1 export jaytech9 --remote --output=backup-YYYY-MM-DD.sql`).
Backup files are git-ignored; keep them outside the repository.
