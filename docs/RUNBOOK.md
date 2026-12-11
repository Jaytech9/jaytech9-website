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
```

| File | Adds | Status |
| --- | --- | --- |
| 0001–0005 | orders & payments, file kinds, blocked times, gallery & logos, design loves | run (Nov 2026) |
| 0006_gallery_socials.sql | several social links per gallery piece | **run before using the new social links** |
| 0007_seasons.sql | festive seasons | **run before opening CRM → Festive seasons** |

To check what the live database has: `npx wrangler d1 execute jaytech9 --remote --command="PRAGMA table_info(gallery_items)"`.

If you forget one, the CRM now says so plainly: *"The live database needs an update (missing "…")"*.

## Cloudflare settings to keep

| Where | Setting | Why |
| --- | --- | --- |
| Pages → jaytech9-crm → Settings → Variables | `WEBSITE_DEPLOY_HOOK` = the website's deploy hook URL | CRM changes rebuild the website (home page "Recent designs", reviews, projects) |
| Zero Trust → Access → Applications → CRM | Session duration **1 month** | The installed CRM app doesn't ask you to sign in every day |
| Pages → jaytech9-crm → Settings → Bindings | D1 `DB` → jaytech9, R2 `FILES` → jaytech9-files | Data and uploads |
| Pages → jaytech9-website → Settings → Bindings | same two | Website reads the same data |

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
