BEGIN;
SET LOCAL lock_timeout='5s';
ALTER TABLE shop.orders ADD COLUMN IF NOT EXISTS reward jsonb, ADD COLUMN IF NOT EXISTS completed_at timestamptz, ADD COLUMN IF NOT EXISTS checked_at timestamptz;
GRANT UPDATE(checked_at) ON shop.orders TO scentory_app;

CREATE TABLE IF NOT EXISTS shop.reward_rules(
 version bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 created timestamptz NOT NULL DEFAULT now(), author text NOT NULL, rules jsonb NOT NULL);
INSERT INTO shop.reward_rules(author,rules)
 SELECT 'Scentory','{"products":["75b62c5f-7d21-5ab2-a0e0-bac0dded8331","0186ecd9-ace4-5c98-bb88-fc4ea76097d4","aecf5a6d-3c6f-5cbc-b634-c86ebcbdc468"],"sections":[],"variants":[],"old":{}}'
 WHERE NOT EXISTS(SELECT FROM shop.reward_rules);
GRANT SELECT,INSERT ON shop.reward_rules TO scentory_app;

CREATE TABLE IF NOT EXISTS shop.reward_lots(
 source uuid PRIMARY KEY REFERENCES shop.orders(id), customer uuid NOT NULL REFERENCES shop.customers(id),
 points bigint NOT NULL CHECK(points>0), remaining bigint NOT NULL CHECK(remaining BETWEEN 0 AND points),
 starts timestamptz NOT NULL, expires timestamptz NOT NULL, revoked timestamptz);
CREATE INDEX IF NOT EXISTS reward_fifo ON shop.reward_lots(customer,expires,source);
CREATE TABLE IF NOT EXISTS shop.reward_use(
 purchase uuid REFERENCES shop.orders(id), source uuid REFERENCES shop.reward_lots(source),
 points bigint NOT NULL CHECK(points>0), created timestamptz NOT NULL DEFAULT now(), released timestamptz, restored bigint,
 PRIMARY KEY(purchase,source));
CREATE TABLE IF NOT EXISTS shop.reward_log(
 purchase uuid REFERENCES shop.orders(id), event text NOT NULL, points bigint NOT NULL, created timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(purchase,event));
CREATE TABLE IF NOT EXISTS shop.bank_history(
 operation text NOT NULL, purchase uuid NOT NULL REFERENCES shop.orders(id), state text NOT NULL, amount bigint, created timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(operation,state));
CREATE TABLE IF NOT EXISTS shop.reservations(
 purchase uuid REFERENCES shop.orders(id), variant uuid NOT NULL, quantity int NOT NULL,
 mg bigint NOT NULL, ml numeric NOT NULL, state text NOT NULL, PRIMARY KEY(purchase,variant));
CREATE INDEX IF NOT EXISTS reserved_variant ON shop.reservations(variant,state);
GRANT SELECT ON shop.reward_lots,shop.reward_use,shop.reward_log,shop.bank_history,shop.reservations TO scentory_app;

CREATE OR REPLACE FUNCTION shop.reward_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF OLD.reward IS NULL THEN RETURN NEW; END IF;
 IF OLD.status IN ('done','cancelled') AND NEW.status<>OLD.status AND coalesce(NEW.tochka->>'state','')<>'refunded' THEN
   RAISE EXCEPTION 'closed_order';
 END IF;
 IF NEW.status='cancelled' AND (NEW.paid OR coalesce(NEW.tochka->>'state','') NOT IN ('','expired','refunded')) THEN
   RAISE EXCEPTION 'payment_locked';
 END IF;
 IF NEW.paid AND (NEW.tochka->>'state' IS DISTINCT FROM 'paid'
   OR (NEW.tochka->>'amount')::bigint IS DISTINCT FROM NEW.subtotal+NEW.delivery) THEN RAISE EXCEPTION 'unconfirmed'; END IF;
 IF NEW.status='done' AND OLD.status<>'done' THEN
   IF NOT NEW.paid THEN RAISE EXCEPTION 'unconfirmed'; END IF;
   NEW.completed_at:=clock_timestamp();
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS reward_guard ON shop.orders;
CREATE TRIGGER reward_guard BEFORE UPDATE ON shop.orders FOR EACH ROW EXECUTE FUNCTION shop.reward_guard();

CREATE OR REPLACE FUNCTION shop.reward_post() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE
 need bigint; taken bigint; lot record; used record; item jsonb; restored_total bigint:=0; earned bigint;
 state_now text:=NEW.tochka->>'state';
BEGIN
 IF NEW.reward IS NULL THEN RETURN NULL; END IF;
 IF NEW.customer IS NOT NULL THEN PERFORM pg_advisory_xact_lock(hashtextextended(NEW.customer::text,1)); END IF;
 IF TG_OP='INSERT' THEN
   need:=(NEW.reward->>'spent')::bigint;
   IF need<0 OR NEW.subtotal<120000 OR need*10000>(NEW.subtotal+100*need)*30 OR (NEW.customer IS NULL AND need>0)
      OR NEW.subtotal<>(SELECT sum((x->>'price')::bigint*(x->>'qty')::int-(x->>'discount')::bigint) FROM jsonb_array_elements(NEW.items) x)
      THEN RAISE EXCEPTION 'reward_limit'; END IF;
   FOR item IN SELECT value FROM jsonb_array_elements(NEW.items) ORDER BY value->>'variant_id' LOOP
     PERFORM pg_advisory_xact_lock(hashtextextended(item->>'variant_id',2));
     IF (item->>'stock')::int < (item->>'qty')::int + (SELECT coalesce(sum(quantity),0) FROM shop.reservations WHERE variant=(item->>'variant_id')::uuid AND state<>'released')
       THEN RAISE EXCEPTION 'stock_changed'; END IF;
     INSERT INTO shop.reservations VALUES(NEW.id,(item->>'variant_id')::uuid,(item->>'qty')::int,
       (item->>'mg')::bigint*(item->>'qty')::int,coalesce((item->>'ml')::numeric,0)*(item->>'qty')::int,'held');
   END LOOP;
   IF need>0 THEN
     FOR lot IN SELECT * FROM shop.reward_lots WHERE customer=NEW.customer AND revoked IS NULL AND remaining>0
       AND starts<=clock_timestamp() AND expires>clock_timestamp() ORDER BY expires,source FOR UPDATE LOOP
       taken:=least(need,lot.remaining);
       UPDATE shop.reward_lots SET remaining=remaining-taken WHERE source=lot.source;
       INSERT INTO shop.reward_use(purchase,source,points) VALUES(NEW.id,lot.source,taken);
       need:=need-taken;
       EXIT WHEN need=0;
     END LOOP;
     IF need<>0 THEN RAISE EXCEPTION 'reward_limit'; END IF;
     INSERT INTO shop.reward_log VALUES(NEW.id,'spend',-(NEW.reward->>'spent')::bigint,now());
   END IF;
   RETURN NULL;
 END IF;
 IF NEW.tochka->>'operation' IS NOT NULL AND state_now IS DISTINCT FROM OLD.tochka->>'state' THEN
   INSERT INTO shop.bank_history VALUES(NEW.tochka->>'operation',NEW.id,state_now,(NEW.tochka->>'amount')::bigint,now()) ON CONFLICT DO NOTHING;
 END IF;
 IF NEW.paid AND NOT OLD.paid THEN UPDATE shop.reservations SET state='sold' WHERE purchase=NEW.id AND state='held'; END IF;
 IF NEW.status='cancelled' AND OLD.status<>'cancelled' THEN
   UPDATE shop.reservations SET state=CASE WHEN state='sold' THEN 'return_pending' ELSE 'released' END WHERE purchase=NEW.id;
   FOR used IN SELECT * FROM shop.reward_use WHERE purchase=NEW.id AND released IS NULL ORDER BY source FOR UPDATE LOOP
     UPDATE shop.reward_lots SET remaining=remaining+used.points WHERE source=used.source AND expires>clock_timestamp() AND revoked IS NULL;
     taken:=CASE WHEN FOUND THEN used.points ELSE 0 END;
     UPDATE shop.reward_use SET released=now(),restored=taken WHERE purchase=NEW.id AND source=used.source;
     restored_total:=restored_total+taken;
   END LOOP;
   INSERT INTO shop.reward_log VALUES(NEW.id,'cancel',restored_total,now()) ON CONFLICT DO NOTHING;
 END IF;
 IF state_now IN ('refunded','partial') THEN
   UPDATE shop.reward_lots SET revoked=now() WHERE source=NEW.id AND revoked IS NULL RETURNING remaining INTO taken;
   IF FOUND THEN INSERT INTO shop.reward_log VALUES(NEW.id,'revoke',-taken,now()) ON CONFLICT DO NOTHING; END IF;
   INSERT INTO shop.reward_log VALUES(NEW.id,'review',0,now()) ON CONFLICT DO NOTHING;
 END IF;
 -- Activate only on a fresh bank reconciliation after the return period.
 IF NEW.customer IS NOT NULL AND NEW.paid AND state_now='paid' AND NEW.status='done'
    AND NEW.checked_at>=NEW.completed_at+interval '14 days' THEN
   earned:=(NEW.reward->>'earned')::bigint;
   IF earned>0 THEN
     INSERT INTO shop.reward_lots VALUES(NEW.id,NEW.customer,earned,earned,now(),now()+interval '180 days',NULL) ON CONFLICT DO NOTHING;
     IF FOUND THEN INSERT INTO shop.reward_log VALUES(NEW.id,'credit',earned,now()); END IF;
   END IF;
 END IF;
 RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION shop.reward_post() FROM PUBLIC;
DROP TRIGGER IF EXISTS reward_post ON shop.orders;
CREATE TRIGGER reward_post AFTER INSERT OR UPDATE ON shop.orders FOR EACH ROW EXECUTE FUNCTION shop.reward_post();
COMMIT;
