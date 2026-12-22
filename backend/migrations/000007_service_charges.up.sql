-- HomeOwners service charges: a price list the admin manages, and charges on a
-- buyer's file that the buyer agrees to before anything is owed.
-- Lender fees (valuation, legal, processing) stay listed but are paid to the lender.

CREATE TABLE IF NOT EXISTS service_prices (
  key TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  stage TEXT NOT NULL DEFAULT 'papers' CHECK (stage IN ('check','papers','bank','home')),
  pricing TEXT NOT NULL DEFAULT 'flat' CHECK (pricing IN ('flat','percent')),
  amount NUMERIC(18,2) NOT NULL DEFAULT 0,
  percent NUMERIC(6,3) NOT NULL DEFAULT 0,
  min_amount NUMERIC(18,2),
  max_amount NUMERIC(18,2),
  charge_when TEXT NOT NULL DEFAULT 'manual'
    CHECK (charge_when IN ('manual','advisor_requested','submitted_to_lender','offer')),
  active BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INT NOT NULL DEFAULT 0,
  updated_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Starting menu. All OFF until an admin reviews the prices and switches them on.
INSERT INTO service_prices (key, name, description, stage, pricing, amount, percent, min_amount, max_amount, charge_when, sort_order) VALUES
  ('file_review', 'Paper check & lender-ready file',
   'An advisor checks every paper, tells you what to fix, and builds a file the bank will accept.',
   'papers', 'flat', 25000, 0, NULL, NULL, 'advisor_requested', 10),
  ('nhf_help', 'NHF registration help',
   'We help you register with NHF or get your contribution statement from the bank.',
   'papers', 'flat', 10000, 0, NULL, NULL, 'manual', 20),
  ('lender_followup', 'Bank submission & follow-up',
   'We send your file to the bank and follow up until you get an offer letter. Charged only when you get an offer.',
   'bank', 'percent', 0, 0.5, 100000, 500000, 'offer', 30),
  ('title_coordination', 'Title search & valuation coordination',
   'We book the lawyer and valuer for you and chase their reports. Their own fees are paid to them.',
   'home', 'flat', 20000, 0, NULL, NULL, 'manual', 40)
ON CONFLICT (key) DO NOTHING;

ALTER TABLE funding_obligations
  ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'lender_fee',
  ADD COLUMN IF NOT EXISTS service_key TEXT REFERENCES service_prices(key),
  ADD COLUMN IF NOT EXISTS agreed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS agreed_by UUID REFERENCES users(id);

-- Lender fees are now paid to the lender, not collected here. Rows that already
-- took money keep their history.
UPDATE funding_obligations SET collectable = FALSE
WHERE kind = 'lender_fee' AND amount_received = 0;
