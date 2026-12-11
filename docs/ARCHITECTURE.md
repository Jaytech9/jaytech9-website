# Architecture

JayTech9 runs on Cloudflare free plans: two Pages projects that share one D1 database and one R2 bucket.

```
                  visitors                                   staff (Cloudflare Access sign-in)
                     │                                                   │
          ┌──────────▼──────────┐                          ┌─────────────▼─────────────┐
          │ jaytech9.com        │                          │ crm.jaytech9.com          │
          │ Pages: jaytech9-    │                          │ Pages: jaytech9-crm       │
          │ website             │                          │ React app (installable)   │
          │ Astro static pages  │                          │ + functions/api/*         │
          │ + functions/api/*   │                          │                           │
          └───┬─────────┬───────┘                          └──────┬───────────┬────────┘
              │         │   deploy hook (rebuild)  ◄──────────────┘           │
              │         │                                                     │
        ┌─────▼───┐  ┌──▼──────────────┐                              ┌───────▼────────┐
        │ D1      │  │ R2              │◄─────────────────────────────┤ same D1 and R2 │
        │ jaytech9│  │ jaytech9-files  │                              └────────────────┘
        └─────────┘  └─────────────────┘
   Paystack (payments, webhook) · Arkesel (SMS) · email from info@jaytech9.com · scheduler Worker (every 15 min)
```

## The two apps

| | Website (`/`) | CRM (`crm/`) |
| --- | --- | --- |
| Built with | Astro (static HTML), small scripts in `src/scripts/` | React + Vite, one page per screen in `crm/src/pages/` |
| Server code | `functions/` (forms, orders, payments, public data) | `crm/functions/api/` (generic table API + special actions) |
| Who can use it | Everyone | Staff only: Cloudflare Access in front, JWT checked again in `crm/functions/_lib/auth.ts` |
| Installable app | Yes (`public/manifest.webmanifest`, `public/sw.js`) | Yes (`crm/public/manifest.webmanifest`, `crm/public/sw.js`) |
| Deploys | Push to GitHub `main` → Cloudflare builds | `bash crm/deploy.sh` from the Mac |

## How CRM content reaches the website

There are two paths, on purpose:

1. **Built in (fast, works offline):** when the website builds, `src/lib/crm.ts` reads `/api/site-data`
   (section switches, reviews, projects, gallery, logos) and puts it into the HTML.
   The CRM triggers a rebuild through the `WEBSITE_DEPLOY_HOOK` after a change.
2. **Live (no rebuild needed):** some things are read in the browser every visit, so they appear at once
   even if a rebuild did not happen:
   - Design gallery: `src/pages/design.astro` → `syncWithCrm()` reads `/api/site-data` and adds, updates or
     removes CRM pieces (Dec 2026, after two flyers were saved but a rebuild never ran).
   - Festive seasons: `src/scripts/season.ts` reads `/api/season` on every page.
   - Live counts and hearts: `/api/stats`, `/api/loves`.

Rule of thumb: anything staff switch on and off and expect to see "now" should use path 2.

## Data

- **D1 database `jaytech9`.** Full shape in `database/schema.sql`; every later change is a numbered file in
  `database/migrations/` (run once on the live database, see RUNBOOK). The CRM may only touch the tables and
  columns listed in `crm/functions/_lib/tables.ts`.
- **R2 bucket `jaytech9-files`.** `gallery/…` and `logos/…` are public (served at `jaytech9.com/media/…`);
  order files are private (CRM and the client's tracking link only).
- **Pictures and videos are shrunk in the browser before upload** (`crm/src/lib/media.ts`): pictures → WebP
  1600 px + 640 px thumbnail, videos → 720p MP4.

## Festive seasons (Dec 2026)

`seasons` table (migration 0007) ← CRM → Festive seasons (`crm/src/pages/Seasons.tsx`, presets and dates in
`crm/src/lib/seasons.ts`) → `GET /api/season` (`functions/api/season.ts`, the one enabled season whose dates
include today) → `src/scripts/season.ts` + `src/components/Season.astro` draw the ribbon, the logo decoration
and a short falling effect. One season shows at a time; switching one on switches the others off.

## Security notes

- CRM API: every request passes `crm/functions/api/_middleware.ts` (Access JWT + staff list).
- Column allow-list (`tables.ts`) blocks writes to anything not listed.
- Strict Content-Security-Policy on both sites (`public/_headers`, `crm/public/_headers`).
- Public endpoints return only public fields (no phone numbers, emails or money in `/api/site-data`).
- Secrets live in Cloudflare → Settings → Variables and Secrets, never in the repository.
