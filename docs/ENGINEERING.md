# Engineering notes

How we work on this repository, so changes stay safe and easy to follow.

## Workflow

1. Small, focused commits with a message that says what changed for the user
   ("Gallery: several social links per piece"), not how.
2. Database change? New numbered file in `database/migrations/`, the same change in `database/schema.sql`,
   the columns in `crm/functions/_lib/tables.ts` and `crm/src/lib/types.ts`. Run the migration on the live
   database **before** deploying code that needs it. Server code should cope with the column missing
   (see `functions/api/site-data.ts` for the pattern).
3. Build both apps before pushing: `npm run build` (website) and `cd crm && npm run check && npm run build`.
4. Update `CHANGELOG.md` and, if behaviour changed, the docs in `docs/`.

## Testing checklist (before a release)

- [ ] `npm run build` and `cd crm && npm run check && npm run lint && npm run build` pass
- [ ] CRM demo (`cd crm && npm run dev`) opens without errors; the screens you changed work
- [ ] Pages you changed checked at phone (360–390 px), tablet (768 px) and desktop (1280 px) widths, no
      sideways scrolling
- [ ] Keyboard: everything reachable with Tab; visible focus ring
- [ ] New public endpoint returns only public fields

## Files that must stay in step

| If you change… | …also change |
| --- | --- |
| Design categories: `src/content.config.ts` → `designCategories` | `crm/src/lib/types.ts` → `DESIGN_CATEGORIES` |
| Social platforms: `src/data/brand-glyphs.ts` → `platforms` | `crm/src/lib/types.ts` → `SOCIAL_PLATFORMS` |
| Season colours/decorations: `src/components/Season.astro`, `src/scripts/season.ts` | `crm/src/lib/seasons.ts` → `PALETTES`, `DECOR` |
| Services: `src/data/services.ts` | `crm/src/lib/types.ts` → `SERVICES` (and `crm/src/lib/demo.ts` project names) |
| A table or column | `schema.sql`, a migration, `tables.ts`, `types.ts` |

## Folder rules

- Code and config only at the top level; scratch work never goes in the repository.
- `marketing/<yyyy-mm>-<campaign>/` for flyers and campaign material: source (`flyer.html`), `assets/`,
  `export.py`, `README.md`. Exported PNG/PDF files are git-ignored (rebuild them with `export.py`).
- `_archive/` holds old files we keep instead of deleting. It is git-ignored.
- `docs/` for documentation; one topic per file.
