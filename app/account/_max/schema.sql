BEGIN;
SET LOCAL lock_timeout='5s';
CREATE TABLE IF NOT EXISTS shop.max_bot(
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton), username text NOT NULL,
 bot bigint NOT NULL, seen timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS shop.max_codes(
 recipient bigint PRIMARY KEY, digest text UNIQUE NOT NULL, expires timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS shop.max_links(
 customer uuid PRIMARY KEY REFERENCES shop.customers ON DELETE CASCADE,
 recipient bigint UNIQUE NOT NULL, enabled boolean NOT NULL DEFAULT true, linked timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS shop.max_events(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 customer uuid NOT NULL REFERENCES shop.max_links ON DELETE CASCADE,
 event text NOT NULL, number bigint, points bigint, created timestamptz NOT NULL DEFAULT now(),
 state text NOT NULL DEFAULT 'queued', UNIQUE(customer,event,number));
CREATE INDEX IF NOT EXISTS max_waiting ON shop.max_events(id) WHERE state='queued';
CREATE INDEX IF NOT EXISTS max_sent_history ON shop.max_events(customer,id DESC) WHERE state='sent';
GRANT SELECT ON shop.max_bot,shop.max_links,shop.max_events TO scentory_app;

-- Keep delivery history when the customer disconnects.
ALTER TABLE shop.max_events DROP CONSTRAINT IF EXISTS max_events_customer_fkey;
ALTER TABLE shop.max_events ADD CONSTRAINT max_events_customer_fkey FOREIGN KEY(customer) REFERENCES shop.customers ON DELETE CASCADE;
ALTER TABLE shop.max_events ADD COLUMN IF NOT EXISTS attempts integer NOT NULL DEFAULT 0;
ALTER TABLE shop.max_events ADD COLUMN IF NOT EXISTS started timestamptz;
ALTER TABLE shop.max_events ADD COLUMN IF NOT EXISTS last_error text;
CREATE TABLE IF NOT EXISTS shop.max_pair(
 customer uuid PRIMARY KEY REFERENCES shop.customers ON DELETE CASCADE,
 digest text UNIQUE NOT NULL, expires timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS shop.max_requests(
 customer uuid PRIMARY KEY REFERENCES shop.customers ON DELETE CASCADE,
 since timestamptz NOT NULL, requests integer NOT NULL);
CREATE TABLE IF NOT EXISTS shop.max_received(
 key text PRIMARY KEY, created timestamptz DEFAULT now());
CREATE TABLE IF NOT EXISTS shop.max_secret(hash text PRIMARY KEY);
CREATE OR REPLACE FUNCTION shop.max_stop() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 UPDATE shop.max_events SET state='cancelled' WHERE customer=OLD.customer AND state IN ('queued','checking');
 DELETE FROM shop.max_pair WHERE customer=OLD.customer;
 DELETE FROM shop.max_codes WHERE recipient=OLD.recipient;
 RETURN OLD;
END $$;
DROP TRIGGER IF EXISTS max_disconnect ON shop.max_links;
CREATE TRIGGER max_disconnect BEFORE DELETE ON shop.max_links FOR EACH ROW EXECUTE FUNCTION shop.max_stop();

CREATE OR REPLACE FUNCTION shop.max_receive(auth text, stamp text, target bigint, command text, fingerprint text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE uid uuid;
BEGIN
 IF NOT EXISTS(SELECT FROM shop.max_secret WHERE hash=auth) THEN RETURN 'denied'; END IF;
 IF target<=0 OR command NOT IN ('start','stop') OR stamp !~ '^[a-f0-9]{64}$' THEN RETURN 'invalid'; END IF;
 INSERT INTO shop.max_received(key) VALUES(stamp) ON CONFLICT DO NOTHING;
 IF NOT FOUND THEN RETURN 'duplicate'; END IF;
 IF command='stop' THEN
   DELETE FROM shop.max_links WHERE recipient=target;
   RETURN 'off';
 END IF;
 SELECT customer INTO uid FROM shop.max_pair WHERE digest=fingerprint;
 IF uid IS NULL THEN RETURN 'invalid'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(uid::text,7));
 DELETE FROM shop.max_pair WHERE customer=uid AND digest=fingerprint AND expires>now();
 IF NOT FOUND THEN RETURN 'invalid'; END IF;
 INSERT INTO shop.max_links(customer,recipient,enabled) VALUES(uid,target,true) ON CONFLICT DO NOTHING;
 IF NOT FOUND THEN RETURN 'conflict'; END IF;
 INSERT INTO shop.max_events(customer,event) VALUES(uid,'connected');
 RETURN 'linked';
END $$;
REVOKE ALL ON FUNCTION shop.max_receive(text,text,bigint,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION shop.max_receive(text,text,bigint,text,text) TO scentory_app;

CREATE OR REPLACE FUNCTION shop.max_setting(uid uuid,action text,code_hash text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(uid::text,7));
 IF action='unlink' THEN
   DELETE FROM shop.max_pair WHERE customer=uid;
   DELETE FROM shop.max_links WHERE customer=uid;
   RETURN 'off';
 END IF;
 IF action='pause' THEN
   UPDATE shop.max_links SET enabled=false WHERE customer=uid;
   UPDATE shop.max_events SET state='cancelled' WHERE customer=uid AND state IN ('queued','checking');
   RETURN 'paused';
 END IF;
 IF NOT EXISTS(SELECT FROM shop.max_bot WHERE seen>now()-interval '2 minutes') THEN RETURN 'offline'; END IF;
 IF action='begin' AND code_hash ~ '^[0-9a-f]{64}$' THEN
   IF EXISTS(SELECT FROM shop.max_links WHERE customer=uid) THEN RETURN 'conflict'; END IF;
   INSERT INTO shop.max_requests AS r VALUES(uid,now(),1)
   ON CONFLICT(customer) DO UPDATE SET
     since=CASE WHEN r.since<now()-interval '10 minutes' THEN now() ELSE r.since END,
     requests=CASE WHEN r.since<now()-interval '10 minutes' THEN 1 ELSE r.requests+1 END
   WHERE r.requests<5 OR r.since<now()-interval '10 minutes';
   IF NOT FOUND THEN RETURN 'limited'; END IF;
   INSERT INTO shop.max_pair(customer,digest,expires) VALUES(uid,code_hash,now()+interval '10 minutes')
   ON CONFLICT(customer) DO UPDATE SET digest=excluded.digest,expires=excluded.expires;
   RETURN 'started';
 END IF;
 IF action='resume' THEN
   UPDATE shop.max_links SET enabled=true WHERE customer=uid;
   RETURN 'enabled';
 ELSIF action='test' AND EXISTS(SELECT FROM shop.max_links WHERE customer=uid AND enabled) THEN
   IF EXISTS(SELECT FROM shop.max_events WHERE customer=uid AND event='test' AND created>now()-interval '1 minute') THEN RETURN 'limit'; END IF;
   INSERT INTO shop.max_events(customer,event) VALUES(uid,'test');
   RETURN 'test';
 END IF;
 RETURN 'invalid';
END $$;
REVOKE ALL ON FUNCTION shop.max_setting(uuid,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION shop.max_setting(uuid,text,text) TO scentory_app;

-- A change to tracking/status also bumps orders.version. Only financial and
-- fulfilment fields belong to the immutable payment revision.
CREATE TABLE IF NOT EXISTS shop.max_invoices(
 purchase uuid PRIMARY KEY REFERENCES shop.orders ON DELETE CASCADE,
 operation text UNIQUE NOT NULL, revision text NOT NULL, snapshot bytea NOT NULL);
CREATE OR REPLACE FUNCTION shop.max_snapshot(o shop.orders) RETURNS bytea LANGUAGE sql STABLE
 SET search_path=pg_catalog AS $$
 SELECT sha256(convert_to(jsonb_build_array(o.customer,o.items,o.subtotal,o.delivery,o.pickup,
    o.city,o.address,o.tochka->>'merchant',o.tochka->>'url')::text,'UTF8'))
$$;
ALTER TABLE shop.max_events ADD COLUMN IF NOT EXISTS retry_at timestamptz;
CREATE OR REPLACE VIEW shop.max_verified AS
 SELECT o.id, s.carrier_uuid, s.merchant_number, o.pickup->>'code' AS point,
   (s.mode='live' AND s.state='registered' AND s.carrier_uuid IS NOT NULL AND
    s.merchant_number='SCENTORY-'||o.number AND o.pickup->>'mode'='live'
    AND btrim(o.tracking) ~ '^[0-9]+$') AS registered,
   (o.paid AND o.tochka->>'state'='paid' AND o.checked_at IS NOT NULL AND EXISTS(
      SELECT FROM shop.bank_history h WHERE h.purchase=o.id AND h.operation=i.operation
        AND h.amount=o.subtotal+o.delivery AND h.state='paid')
    AND NOT EXISTS(SELECT FROM shop.bank_history h WHERE h.operation=i.operation
        AND h.state IN ('refunded','partial'))) AS confirmed
 FROM shop.orders o JOIN shop.max_invoices i ON i.purchase=o.id
    AND i.operation=o.tochka->>'operation' AND i.revision=o.tochka->>'paymentLinkId'
    AND i.snapshot=shop.max_snapshot(o) AND (o.tochka->>'amount')=(o.subtotal+o.delivery)::text
 LEFT JOIN shop.shipments s ON s.order_id=o.id;

CREATE OR REPLACE FUNCTION shop.max_notify() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE uid uuid; n bigint; kind text; amount bigint;
BEGIN
 IF TG_TABLE_NAME='orders' THEN
   uid:=NEW.customer; n:=NEW.number;
   IF NEW.tochka->>'state'='open' AND OLD.tochka->>'state'='pending'
       AND NEW.tochka->>'paymentLinkId' ~ ('^SC-'||n||'-[0-9]+$')
       AND NEW.tochka->>'operation' IS NOT NULL THEN
     INSERT INTO shop.max_invoices VALUES(NEW.id,NEW.tochka->>'operation',NEW.tochka->>'paymentLinkId',shop.max_snapshot(NEW))
       ON CONFLICT(purchase) DO UPDATE SET operation=excluded.operation,revision=excluded.revision,snapshot=excluded.snapshot;
     kind:='payment';
   ELSIF NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('ready','done','cancelled') THEN
     kind:=NEW.status;
     IF NEW.status='cancelled' THEN
       UPDATE shop.max_events SET state='cancelled' WHERE customer=uid AND number=n
         AND state IN ('queued','checking') AND event IN ('payment','paid_track','ready','done','bonus_credit');
     END IF;
   ELSIF NEW.status NOT IN ('ready','done','cancelled')
     AND ((NEW.paid AND NOT OLD.paid) OR (NEW.tracking<>OLD.tracking AND btrim(NEW.tracking) ~ '^[0-9]+$')) THEN
     kind:='paid_track';
   END IF;
 ELSE
   SELECT customer,number INTO uid,n FROM shop.orders WHERE id=NEW.purchase;
   IF NEW.event IN ('credit','revoke','cancel') AND NEW.points<>0 THEN
     kind:='bonus_'||NEW.event; amount:=NEW.points;
   END IF;
 END IF;
 IF kind IS NOT NULL AND uid IS NOT NULL THEN
   INSERT INTO shop.max_events(customer,event,number,points)
   SELECT uid,kind,n,amount FROM shop.max_links WHERE customer=uid AND enabled FOR KEY SHARE
   ON CONFLICT DO NOTHING;
 END IF;
 RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION shop.max_notify() FROM PUBLIC;
DROP TRIGGER IF EXISTS max_order ON shop.orders;
CREATE TRIGGER max_order AFTER UPDATE OF status,paid,tochka,tracking ON shop.orders FOR EACH ROW EXECUTE FUNCTION shop.max_notify();
DROP TRIGGER IF EXISTS max_bonus ON shop.reward_log;
CREATE TRIGGER max_bonus AFTER INSERT ON shop.reward_log FOR EACH ROW EXECUTE FUNCTION shop.max_notify();
UPDATE shop.max_events SET state='cancelled' WHERE state='queued'
 AND event IN ('new','confirmed','packing','paid','tracking','shipped');
CREATE TABLE IF NOT EXISTS shop.max_notes(
 id uuid PRIMARY KEY, purchase uuid NOT NULL REFERENCES shop.orders ON DELETE CASCADE,
 body text NOT NULL CHECK(length(body) BETWEEN 1 AND 1500), created timestamptz NOT NULL DEFAULT now());
GRANT SELECT,INSERT ON shop.max_notes TO scentory_app;
CREATE INDEX IF NOT EXISTS max_notes_order ON shop.max_notes(purchase);
CREATE OR REPLACE FUNCTION shop.max_note() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 INSERT INTO shop.max_events(customer,event,number)
 SELECT o.customer,'note_'||NEW.id,o.number FROM shop.orders o JOIN shop.max_links l USING(customer)
 WHERE o.id=NEW.purchase AND l.enabled AND o.status!='cancelled' FOR KEY SHARE OF l;
 RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS max_note ON shop.max_notes;
CREATE TRIGGER max_note AFTER INSERT ON shop.max_notes FOR EACH ROW EXECUTE FUNCTION shop.max_note();
COMMIT;
