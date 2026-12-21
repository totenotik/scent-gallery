BEGIN;
SET LOCAL lock_timeout='4s';
ALTER TABLE shop.orders ADD COLUMN IF NOT EXISTS tochka jsonb;
GRANT UPDATE(tochka) ON shop.orders TO scentory_app;
CREATE UNIQUE INDEX IF NOT EXISTS order_bank_operation ON shop.orders ((tochka->>'operation')) WHERE tochka IS NOT NULL;
COMMIT;
