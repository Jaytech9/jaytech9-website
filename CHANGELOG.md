# Changelog

What changed for customers and staff. Newest first. Dates are when it went live (or was committed).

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
