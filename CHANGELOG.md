# Changelog

What changed for customers and staff. Newest first. Dates are when it went live (or was committed).

## 2026-12-14

### Website
- **JayTech Data Package** added to Products (card, illustration and its own page).
- **New data shop design:** live delivery card (typical wait from recent orders), "Pick a bundle. Stay connected.",
  network tabs, big network-coloured bundle cards that open to "Buy", and a "Complete your purchase" pop-up.
- **Data shop at /data/**: choose MTN, Telecel or AirtelTigo, pick a bundle, enter the number, pay by Mobile
  Money or card through Paystack. Order page shows payment and delivery live. Warns when a number doesn't
  match the network. Stays on "opening soon" until switched on (`DATA_SHOP_OPEN`).
- Bundles are sent automatically through **Datify** (reseller account opened 14 Dec 2026) once `DATIFY_API_KEY`
  is set; Datify's webhook (`/api/data/datify-webhook`) marks them sent or failed. Without the key, paid orders
  wait for the team.
- Terms: new "JayTech Data Package" section (wrong numbers, refunds for bundles we can't send).

### CRM
- **Data sales** screen: set bundles and prices (with your cost and margin), see sales and profit, and send,
  fail or refund orders. Needs migration `0008_data_shop.sql`.
- **Balances with Top up links** on Data sales (Datify wallet, Arkesel SMS credit). The bell warns when SMS
  credit is 20 texts or fewer, or the Datify wallet is under GH₵ 50; clicking opens the top-up page.
- **Import from Datify** on Data sales → Bundles: lists Datify's plans with your cost and launch prices.
- Phones: the notification panel under the bell no longer runs off the left of the screen.
- Text alerts to the owner only when it matters: the Datify wallet can't cover an order (sent as the buyer
  starts paying), an order can't be sent or fails, or an order is above GH₵ 50. Ordinary sales: CRM only.

## 2026-12-11

### Website
- **Festive season mode.** When a season is on (CRM → Festive seasons): greeting ribbon above the menu with
  discount badge, promo code and button; a decoration on the logo (Santa hat, heart, Ghana star…); a short
  falling effect. Christmas look: emerald green, red curled-paper edge, gold and pine. Visitors can close it.
  Live, no rebuild needed (`/api/season`).
- **Design gallery shows CRM uploads at once.** Pieces added, edited, hidden or deleted in CRM → Gallery
  appear without waiting for a rebuild (fixes two flyers that were saved but never showed).
- Gallery viewer: one "See it on …" button per social post (Instagram, TikTok, Facebook, YouTube, WhatsApp,
  X, LinkedIn, Snapchat, Threads, Pinterest, Behance, Telegram, website).

### CRM
- **Installable app** (phone home screen and desktop) with its own icon; "Install the app" in the menu.
- **Festive seasons** screen: ready-made seasons with next dates filled in, preview, on/off switch, automatic
  end date, "Use again next year".
- Gallery: **social links as a list** (choose the app from a dropdown, paste the link, add more). The app is
  picked automatically from a pasted link.
- Gallery editor stacks properly on phones.
- Clear message when the live database is missing a migration.
- Demo mode works again (sample data was missing the "Video and motion" service).

### Database
- `0006_gallery_socials.sql`: `gallery_items.socials`.
- `0007_seasons.sql`: `seasons` table.

### Marketing
- Festive Season Sale flyer (20% off, code XMAS20): post, story and A4 print in
  `marketing/2026-12-festive-sale/`.

### Project
- `docs/` (architecture, runbook, CRM guide, engineering notes) and this changelog.
- Old leftovers moved into `_archive/` (git-ignored).

## 2026-11-25 and earlier

See `git log`: launch on Cloudflare (22 Nov), online orders and Paystack payments, CRM gallery and logos,
notifications, branded emails, phone footer and "Get the app".
