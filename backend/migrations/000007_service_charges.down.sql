DELETE FROM funding_obligations WHERE kind = 'service';
ALTER TABLE funding_obligations
  DROP COLUMN IF EXISTS agreed_by,
  DROP COLUMN IF EXISTS agreed_at,
  DROP COLUMN IF EXISTS service_key,
  DROP COLUMN IF EXISTS kind;
DROP TABLE IF EXISTS service_prices;
