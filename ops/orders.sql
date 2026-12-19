BEGIN;
CREATE SCHEMA IF NOT EXISTS shop;
CREATE TABLE IF NOT EXISTS shop.customers(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 email text UNIQUE NOT NULL, password_hash text NOT NULL,
 name text NOT NULL DEFAULT '', phone text NOT NULL DEFAULT '',
 city text NOT NULL DEFAULT '', address text NOT NULL DEFAULT '',
 created timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS shop.sessions(
 token text PRIMARY KEY, customer uuid NOT NULL REFERENCES shop.customers ON DELETE CASCADE,
 expires timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS session_expiry ON shop.sessions(expires);
CREATE TABLE IF NOT EXISTS shop.orders(
 id uuid PRIMARY KEY, number bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
 customer uuid REFERENCES shop.customers, created timestamptz NOT NULL DEFAULT now(),
 email text NOT NULL, name text NOT NULL, phone text NOT NULL, city text NOT NULL, address text NOT NULL,
 items jsonb NOT NULL, subtotal bigint NOT NULL CHECK(subtotal >= 120000),
 status text NOT NULL DEFAULT 'new' CHECK(status IN ('new','confirmed','packing','shipped','ready','done','cancelled')),
 delivery integer CHECK(delivery>=0), tracking text NOT NULL DEFAULT '',
 paid boolean NOT NULL DEFAULT false, version integer NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS customer_orders ON shop.orders(customer,number DESC);
GRANT USAGE ON SCHEMA shop TO scentory_app;
GRANT SELECT, INSERT ON shop.customers,shop.orders TO scentory_app;
GRANT UPDATE(name,phone,city,address) ON shop.customers TO scentory_app;
GRANT UPDATE(status,delivery,tracking,paid,version) ON shop.orders TO scentory_app;
GRANT SELECT,INSERT,DELETE ON shop.sessions TO scentory_app;
ALTER TABLE shop.orders ADD COLUMN IF NOT EXISTS pickup jsonb;
CREATE TABLE IF NOT EXISTS shop.pickup_cache(
 mode text NOT NULL, city text NOT NULL, checked timestamptz NOT NULL,
 points jsonb NOT NULL, PRIMARY KEY(mode,city)
);
GRANT SELECT, INSERT, UPDATE ON shop.pickup_cache TO scentory_app;
-- Only a trusted payment processor may write confirmed bank receipts.
CREATE TABLE IF NOT EXISTS shop.payment_events(
 receipt text PRIMARY KEY, order_id uuid NOT NULL REFERENCES shop.orders,
 amount bigint NOT NULL CHECK(amount>0), currency text NOT NULL CHECK(currency='RUB'),
 confirmed_at timestamptz NOT NULL, revoked boolean NOT NULL DEFAULT false
);
CREATE TABLE IF NOT EXISTS shop.shipments(
 order_id uuid PRIMARY KEY REFERENCES shop.orders, mode text NOT NULL,
 merchant_number text UNIQUE NOT NULL, carrier_uuid uuid UNIQUE,
 tariff integer NOT NULL, price integer NOT NULL, state text NOT NULL,
 updated timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON shop.payment_events TO scentory_app;
GRANT SELECT, INSERT, UPDATE ON shop.shipments TO scentory_app;
COMMIT;
