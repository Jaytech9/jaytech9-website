-- JayTech Data Package: the bundles we sell and every data order.
-- Run once on the live database:
--   npx wrangler d1 execute jaytech9 --remote --file=database/migrations/0008_data_shop.sql
-- Money is in pesewas (GH₵ 1 = 100). Prices are set in CRM → Data sales.
-- Data payments are kept here (not in "payments"), so order deposits and donations stay untouched.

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
