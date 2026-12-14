-- =============================================================================
-- JayTech9 database (Cloudflare D1, which is SQLite)
-- One database shared by the website (forms, public content) and the CRM.
--
-- First time:   npx wrangler d1 execute jaytech9 --remote --file=database/schema.sql
-- Local copy:   npx wrangler d1 execute jaytech9 --local  --file=database/schema.sql
--
-- Safe to run again: every statement only creates what is missing.
-- To ADD a column later, write a new file in database/migrations/ (see README there),
-- never edit a table here that already holds real data.
--
-- Conventions: ids are text UUIDs, dates are ISO text in UTC (Ghana time = UTC),
-- true/false are 1/0, lists and settings are JSON text.
-- =============================================================================

PRAGMA foreign_keys = ON;

-- People who may use the CRM. Cloudflare Access checks the email first; this table decides the role.
-- The first admin is added automatically from the ADMIN_EMAILS setting (see DEPLOY.md).
CREATE TABLE IF NOT EXISTS staff (
  id          TEXT PRIMARY KEY,
  email       TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name        TEXT NOT NULL,
  role        TEXT NOT NULL DEFAULT 'staff' CHECK (role IN ('admin', 'staff')),
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS clients (
  id               TEXT PRIMARY KEY,
  name             TEXT NOT NULL,
  organisation     TEXT,
  phone            TEXT,
  email            TEXT COLLATE NOCASE,
  service          TEXT,
  source           TEXT,
  marketing_opt_in INTEGER NOT NULL DEFAULT 0,   -- 1 = agreed to receive promotions
  notes            TEXT,
  created_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS clients_email ON clients (email);
CREATE INDEX IF NOT EXISTS clients_phone ON clients (phone);

CREATE TABLE IF NOT EXISTS bookings (
  id           TEXT PRIMARY KEY,
  client_id    TEXT REFERENCES clients (id) ON DELETE SET NULL,
  name         TEXT NOT NULL,
  organisation TEXT,
  email        TEXT,
  phone        TEXT,
  service      TEXT,
  details      TEXT,
  budget       TEXT,
  timeline     TEXT,
  method       TEXT,
  call_at      TEXT,                              -- date and time of the free call
  source       TEXT,
  status       TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'confirmed', 'done', 'cancelled', 'no_show')),
  created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS bookings_created ON bookings (created_at);

CREATE TABLE IF NOT EXISTS enquiries (
  id           TEXT PRIMARY KEY,
  client_id    TEXT REFERENCES clients (id) ON DELETE SET NULL,
  name         TEXT NOT NULL,
  email        TEXT,
  phone        TEXT,
  organisation TEXT,
  needs        TEXT,
  message      TEXT,
  status       TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'replied', 'closed')),
  created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS deals (
  id          TEXT PRIMARY KEY,
  client_id   TEXT REFERENCES clients (id) ON DELETE SET NULL,
  title       TEXT NOT NULL,
  service     TEXT,
  value       REAL NOT NULL DEFAULT 0,            -- GH₵
  stage       TEXT NOT NULL DEFAULT 'new' CHECK (stage IN ('new', 'call', 'quote', 'progress', 'won', 'lost')),
  closed_at   TEXT,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS projects (
  id               TEXT PRIMARY KEY,
  client_id        TEXT REFERENCES clients (id) ON DELETE SET NULL,
  title            TEXT NOT NULL,
  service          TEXT,
  status           TEXT NOT NULL DEFAULT 'planning' CHECK (status IN ('planning', 'in_progress', 'review', 'delivered', 'on_hold')),
  progress         INTEGER NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  value            REAL NOT NULL DEFAULT 0,       -- GH₵, never shown on the website
  start_date       TEXT,
  due_date         TEXT,
  show_on_website  INTEGER NOT NULL DEFAULT 0,
  website_summary  TEXT,
  website_outcome  TEXT,
  live_url         TEXT,
  created_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS reviews (
  id           TEXT PRIMARY KEY,
  name         TEXT NOT NULL,
  organisation TEXT,
  role         TEXT,
  rating       INTEGER CHECK (rating BETWEEN 1 AND 5),
  message      TEXT NOT NULL,
  consent      INTEGER NOT NULL DEFAULT 0,        -- 1 = client allowed us to publish it
  product      TEXT,
  status       TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- On/off switches for parts of the website. To add a new switch: add a row here (and in the
-- INSERT below), then read it in the website with getSections() from src/lib/crm.ts.
CREATE TABLE IF NOT EXISTS site_sections (
  key         TEXT PRIMARY KEY,
  label       TEXT NOT NULL,
  location    TEXT,
  enabled     INTEGER NOT NULL DEFAULT 1,
  sort        INTEGER NOT NULL DEFAULT 0,
  updated_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
INSERT OR IGNORE INTO site_sections (key, label, location, enabled, sort) VALUES
  ('help_widget',      'Help chat bubble',          'Every page',                 1, 1),
  ('testimonials',     'What clients say',          'Home and product pages',     1, 2),
  ('accept_reviews',   'Accept new reviews',        'Share your experience page', 1, 3),
  ('recent_designs',   'Recent designs',            'Home',                       1, 4),
  ('service_examples', 'Examples of our work',      'Services',                   1, 5),
  ('urgent_booking',   'Urgent (express) bookings', 'Booking form',               1, 6),
  ('blog',             'Blog',                      'Footer and menu link',       1, 7),
  ('careers',          'Open roles',                'Careers page',               1, 8),
  ('donate',           'Donate',                    'Footer and menu link',       1, 9);

CREATE TABLE IF NOT EXISTS campaigns (
  id            TEXT PRIMARY KEY,
  channel       TEXT NOT NULL CHECK (channel IN ('sms', 'whatsapp', 'email')),
  kind          TEXT NOT NULL DEFAULT 'promotion' CHECK (kind IN ('promotion', 'update')),
  audience      TEXT NOT NULL,                    -- readable label, e.g. "All clients who opted in"
  audience_spec TEXT NOT NULL DEFAULT '{}',       -- JSON: {"type":"opted_in"} | {"type":"client","client_id":"…"} | {"type":"service","service":"…"}
  subject       TEXT,
  message       TEXT NOT NULL,
  recipients    INTEGER NOT NULL DEFAULT 0,
  status        TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sending', 'scheduled', 'sent', 'failed')),
  scheduled_at  TEXT,
  sent_at       TEXT,
  error         TEXT,
  created_by    TEXT,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS campaigns_due ON campaigns (status, scheduled_at);

CREATE TABLE IF NOT EXISTS activity (
  id          TEXT PRIMARY KEY,
  entity      TEXT NOT NULL,
  entity_id   TEXT,
  action      TEXT NOT NULL,
  detail      TEXT,
  actor       TEXT,                               -- staff email
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Questions the website help bubble could not answer. Use them to add answers in src/data/help.ts.
CREATE TABLE IF NOT EXISTS help_questions (
  id          TEXT PRIMARY KEY,
  question    TEXT NOT NULL,
  page        TEXT,
  done        INTEGER NOT NULL DEFAULT 0,          -- 1 = answer added to the help bubble
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Simple limit on form posts per visitor, to slow down spam bots.
CREATE TABLE IF NOT EXISTS form_hits (
  ip_hash     TEXT NOT NULL,
  minute      TEXT NOT NULL,
  hits        INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (ip_hash, minute)
);

-- Service orders, their updates and files, and payments (also in migrations/0001).
CREATE TABLE IF NOT EXISTS orders (
  id                 TEXT PRIMARY KEY,
  ref                TEXT NOT NULL UNIQUE,                 -- shown to the client, e.g. JT9-7K4Q2M
  token              TEXT NOT NULL UNIQUE,                 -- secret part of the client's private order link
  client_id          TEXT REFERENCES clients (id) ON DELETE SET NULL,
  name               TEXT NOT NULL,
  email              TEXT,
  phone              TEXT,
  organisation       TEXT,
  service            TEXT,
  title              TEXT,
  brief              TEXT,
  materials_link     TEXT,                                 -- Google Drive / WeTransfer link for big files
  wanted_by          TEXT,                                 -- date the client would like it by (YYYY-MM-DD)
  status             TEXT NOT NULL DEFAULT 'requested'
                     CHECK (status IN ('requested', 'quoted', 'in_progress', 'preview', 'changes', 'approved', 'completed', 'cancelled')),
  currency           TEXT NOT NULL DEFAULT 'GHS',
  total              INTEGER NOT NULL DEFAULT 0 CHECK (total >= 0),          -- pesewas
  deposit_pct        INTEGER NOT NULL DEFAULT 70 CHECK (deposit_pct BETWEEN 0 AND 100),
  turnaround_days    INTEGER CHECK (turnaround_days IS NULL OR turnaround_days BETWEEN 1 AND 365),
  revisions_included INTEGER NOT NULL DEFAULT 2 CHECK (revisions_included BETWEEN 0 AND 20),
  revisions_used     INTEGER NOT NULL DEFAULT 0,
  quote_note         TEXT,
  quoted_at          TEXT,
  deposit_paid_at    TEXT,
  materials_ready_at TEXT,
  started_at         TEXT,                                 -- later of deposit paid and materials received
  due_at             TEXT,                                 -- started_at + turnaround_days
  preview_url        TEXT,
  preview_at         TEXT,                                 -- first preview; later than due_at = 10% off the balance
  final_url          TEXT,                                 -- shown to the client only after the balance is paid
  approved_at        TEXT,
  balance_paid_at    TEXT,
  completed_at       TEXT,
  review_rating      INTEGER CHECK (review_rating IS NULL OR review_rating BETWEEN 1 AND 5),
  review_message     TEXT,
  consent_review     INTEGER NOT NULL DEFAULT 0,
  consent_portfolio  INTEGER NOT NULL DEFAULT 0,
  reviewed_at        TEXT,
  notes              TEXT,                                 -- internal, never shown to the client
  created_at         TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at         TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS orders_status ON orders (status, created_at);

CREATE TABLE IF NOT EXISTS order_updates (
  id          TEXT PRIMARY KEY,
  order_id    TEXT NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
  author      TEXT NOT NULL CHECK (author IN ('team', 'client', 'system')),
  message     TEXT NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS order_updates_order ON order_updates (order_id, created_at);

CREATE TABLE IF NOT EXISTS order_files (
  id          TEXT PRIMARY KEY,
  order_id    TEXT NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
  r2_key      TEXT NOT NULL,
  name        TEXT NOT NULL,
  size        INTEGER NOT NULL DEFAULT 0,
  type        TEXT,
  kind        TEXT NOT NULL DEFAULT 'client' CHECK (kind IN ('client', 'preview', 'final')),   -- migration 0002
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS order_files_order ON order_files (order_id, kind);

CREATE TABLE IF NOT EXISTS payments (
  id           TEXT PRIMARY KEY,
  order_id     TEXT REFERENCES orders (id) ON DELETE SET NULL,
  kind         TEXT NOT NULL CHECK (kind IN ('deposit', 'balance', 'donation')),
  amount       INTEGER NOT NULL CHECK (amount > 0),     -- pesewas
  currency     TEXT NOT NULL DEFAULT 'GHS',
  reference    TEXT NOT NULL UNIQUE,
  status       TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'success', 'failed')),
  method       TEXT NOT NULL DEFAULT 'paystack' CHECK (method IN ('paystack', 'manual')),
  channel      TEXT,                                    -- mobile_money, card, bank ... (from Paystack)
  payer_name   TEXT,
  payer_email  TEXT,
  message      TEXT,                                    -- donor's note
  paid_at      TEXT,
  created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS payments_order ON payments (order_id);
CREATE INDEX IF NOT EXISTS payments_kind ON payments (kind, created_at);

-- Times blocked for calls (also in migrations/0003).
CREATE TABLE IF NOT EXISTS blocked_times (
  id          TEXT PRIMARY KEY,
  day         TEXT NOT NULL,                 -- YYYY-MM-DD (Ghana time)
  slot        TEXT,                          -- HH:MM, or NULL for the whole day
  reason      TEXT,                          -- internal only, never shown on the website
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS blocked_times_day ON blocked_times (day);
CREATE INDEX IF NOT EXISTS bookings_call_at ON bookings (call_at);

-- Gallery and client logos (also in migrations/0004).
CREATE TABLE IF NOT EXISTS gallery_items (
  id          TEXT PRIMARY KEY,
  title       TEXT NOT NULL,
  category    TEXT NOT NULL,                 -- logos, flyers, banners, social-media, church-events, business-cards, fashion-beauty, packaging-merch
  year        INTEGER NOT NULL,
  client      TEXT,                          -- only with the client's permission
  note        TEXT,
  alt         TEXT,
  image_key   TEXT NOT NULL,                 -- R2 key of the picture (or the video's cover)
  image_w     INTEGER NOT NULL DEFAULT 1200,
  image_h     INTEGER NOT NULL DEFAULT 1200,
  video_key   TEXT,                          -- R2 key of a short .mp4, if any
  platform    TEXT CHECK (platform IS NULL OR platform IN ('tiktok', 'instagram', 'youtube', 'facebook')),
  post_url    TEXT,                          -- link to the post, e.g. on TikTok (first of socials; kept for older code)
  socials     TEXT,                          -- JSON list of {platform, url}; see migrations/0006_gallery_socials.sql
  featured    INTEGER NOT NULL DEFAULT 0,    -- also shows in "Recent designs" on the home page
  show        INTEGER NOT NULL DEFAULT 1,    -- 0 = hidden from the website
  sort        INTEGER NOT NULL DEFAULT 100,  -- lower shows first
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE TABLE IF NOT EXISTS brand_logos (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  logo_key    TEXT,                          -- R2 key; the name shows until a logo is added
  url         TEXT,
  show        INTEGER NOT NULL DEFAULT 1,
  sort        INTEGER NOT NULL DEFAULT 100,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Gallery hearts (also in migrations/0005).
CREATE TABLE IF NOT EXISTS design_loves (
  design_id   TEXT NOT NULL,                 -- gallery id as used on the website (e.g. crm-1a2b3c4d)
  visitor     TEXT NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (design_id, visitor)
);

-- Festive seasons (CRM → Festive seasons). Added in migrations/0007_seasons.sql.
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

-- JayTech Data Package (migration 0008)
CREATE TABLE IF NOT EXISTS data_bundles (
  id            TEXT PRIMARY KEY,
  network       TEXT NOT NULL CHECK (network IN ('mtn', 'telecel', 'at')),
  label         TEXT NOT NULL,                              -- shown to buyers, e.g. "5 GB"
  size_mb       INTEGER NOT NULL CHECK (size_mb > 0),       -- 1 GB = 1000 MB, as the networks count it
  validity      TEXT,                                       -- e.g. "No expiry", "30 days"
  price         INTEGER NOT NULL CHECK (price > 0),         -- what the buyer pays, pesewas
  cost          INTEGER CHECK (cost IS NULL OR cost >= 0),  -- what the provider charges us, pesewas (private)
  provider_code TEXT,                                       -- the provider's id for this bundle, if their API needs one
  active        INTEGER NOT NULL DEFAULT 1,
  sort          INTEGER NOT NULL DEFAULT 100,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS data_bundles_shop ON data_bundles (active, network, sort);

-- pending   → waiting for Paystack
-- paid      → money received; waiting to be sent (no provider connected, or sending failed)
-- sending   → handed to the provider, waiting for their answer
-- delivered → the provider (or the team) sent the bundle
-- failed    → could not be sent; refund the buyer from the Paystack dashboard, then mark refunded
-- refunded / cancelled (payment never completed)
CREATE TABLE IF NOT EXISTS data_orders (
  id            TEXT PRIMARY KEY,
  ref           TEXT NOT NULL UNIQUE,                       -- Paystack reference and the buyer's order number, JT9-DATA-…
  bundle_id     TEXT REFERENCES data_bundles (id) ON DELETE SET NULL,
  network       TEXT NOT NULL,
  label         TEXT NOT NULL,                              -- copied from the bundle at the time of sale
  size_mb       INTEGER NOT NULL,
  recipient     TEXT NOT NULL,                              -- the number that gets the data, 0XXXXXXXXX
  email         TEXT NOT NULL,                              -- for the Paystack receipt
  amount        INTEGER NOT NULL CHECK (amount > 0),        -- pesewas charged
  cost          INTEGER,                                    -- provider cost at the time of sale
  status        TEXT NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending', 'paid', 'sending', 'delivered', 'failed', 'refunded', 'cancelled')),
  channel       TEXT,                                       -- mobile_money, card … (from Paystack)
  paid_at       TEXT,
  delivered_at  TEXT,
  provider_ref  TEXT,
  attempts      INTEGER NOT NULL DEFAULT 0,
  error         TEXT,                                       -- last provider message, internal only
  notes         TEXT,                                       -- internal
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS data_orders_status ON data_orders (status, created_at);
CREATE INDEX IF NOT EXISTS data_orders_recipient ON data_orders (recipient, created_at);
