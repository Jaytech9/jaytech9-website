-- 0007 (Dec 2026): festive seasons. CRM → Festive seasons switches the website into holiday mode
-- (greeting ribbon, logo decoration, gentle falling snow/confetti/hearts…) and back, with no rebuild.
-- Seasons are kept, so next year you copy one instead of starting again.
-- Run once:  npx wrangler d1 execute jaytech9 --remote --file=database/migrations/0007_seasons.sql
CREATE TABLE IF NOT EXISTS seasons (
  id          TEXT PRIMARY KEY,
  preset      TEXT NOT NULL DEFAULT 'custom',  -- christmas, new-year, valentine, independence, easter, eid, farmers-day, black-friday, custom
  name        TEXT NOT NULL,                   -- for the CRM list, e.g. "Christmas 2026"
  greeting    TEXT NOT NULL,                   -- big words on the ribbon, e.g. "Merry Christmas"
  message     TEXT,                            -- one line, e.g. "Designs, websites and videos"
  discount    INTEGER CHECK (discount IS NULL OR (discount BETWEEN 1 AND 90)),  -- percent off, shown as a badge
  promo_code  TEXT,                            -- optional code customers mention when ordering
  cta_label   TEXT,                            -- button words, e.g. "Order now"
  cta_url     TEXT,                            -- where the button goes: /order/ or https://…
  effect      TEXT NOT NULL DEFAULT 'snow' CHECK (effect IN ('snow', 'confetti', 'hearts', 'stars', 'petals', 'leaves', 'none')),
  palette     TEXT NOT NULL DEFAULT 'christmas', -- colour set, see src/scripts/season.ts → PALETTES
  starts_on   TEXT,                            -- YYYY-MM-DD (Ghana time). Empty = from when it is switched on
  ends_on     TEXT,                            -- YYYY-MM-DD, last day shown. Empty = until it is switched off
  enabled     INTEGER NOT NULL DEFAULT 0,      -- the on/off switch in the CRM
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS seasons_live ON seasons (enabled, starts_on, ends_on);
