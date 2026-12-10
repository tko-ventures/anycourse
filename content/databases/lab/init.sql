-- Meridian Pay lab schema and extensions for PostgreSQL 17 experiments
CREATE EXTENSION IF NOT EXISTS pg_stat_statements;
CREATE EXTENSION IF NOT EXISTS pageinspect;

CREATE TABLE merchants (
  merchant_id   BIGSERIAL PRIMARY KEY,
  code          TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  tier          TEXT NOT NULL DEFAULT 'standard',
  metadata      JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE accounts (
  account_id    BIGSERIAL PRIMARY KEY,
  merchant_id   BIGINT NOT NULL REFERENCES merchants(merchant_id),
  currency      CHAR(3) NOT NULL DEFAULT 'USD',
  balance_cents BIGINT NOT NULL DEFAULT 0 CHECK (balance_cents >= 0),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE ledger_entries (
  entry_id      BIGSERIAL PRIMARY KEY,
  tx_ref        TEXT NOT NULL,
  account_id    BIGINT NOT NULL REFERENCES accounts(account_id),
  delta_cents   BIGINT NOT NULL CHECK (delta_cents <> 0),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE transactions (
  tx_id         BIGSERIAL PRIMARY KEY,
  merchant_id   BIGINT NOT NULL REFERENCES merchants(merchant_id),
  status        TEXT NOT NULL,
  amount_cents  BIGINT NOT NULL CHECK (amount_cents > 0),
  payload       JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO merchants (code, name, tier, metadata) VALUES
  ('A', 'Acme Books', 'enterprise', '{"region":"us-east","category":"retail"}'),
  ('B', 'Bright Coffee', 'standard', '{"region":"eu-west","category":"food"}'),
  ('C', 'Cobalt Cloud', 'enterprise', '{"region":"us-west","category":"saas"}'),
  ('D', 'Delta Logistics', 'standard', '{"region":"ap-south","category":"freight"}'),
  ('E', 'Echo Music', 'starter', '{"region":"eu-central","category":"media"}'),
  ('F', 'Fjord Outdoor', 'standard', '{"region":"eu-north","category":"retail"}');

INSERT INTO accounts (merchant_id, currency, balance_cents)
SELECT merchant_id, 'USD', (merchant_id * 100000)
FROM merchants;

INSERT INTO transactions (merchant_id, status, amount_cents, payload, created_at)
SELECT
  1 + ((g * 7) % 6),
  CASE WHEN g % 20 = 0 THEN 'pending' WHEN g % 50 = 0 THEN 'failed' ELSE 'settled' END,
  100 + (g % 9900),
  jsonb_build_object('seq', g, 'channel', CASE WHEN g % 3 = 0 THEN 'card' ELSE 'ach' END),
  now() - (g || ' seconds')::interval
FROM generate_series(1, 5000) AS g;

CREATE INDEX idx_tx_merchant_created ON transactions (merchant_id, created_at DESC);
CREATE INDEX idx_tx_pending ON transactions (created_at) WHERE status = 'pending';
ANALYZE;
