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
GRANT SELECT ON shop.max_bot,shop.max_links,shop.max_events TO scentory_app;

CREATE OR REPLACE FUNCTION shop.max_setting(uid uuid,action text,code_hash text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE target bigint;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(uid::text,7));
 IF action='unlink' THEN
   DELETE FROM shop.max_links WHERE customer=uid;
   RETURN 'off';
 END IF;
 IF action='pause' THEN
   UPDATE shop.max_links SET enabled=false WHERE customer=uid;
   UPDATE shop.max_events SET state='cancelled' WHERE customer=uid AND state='queued';
   RETURN 'paused';
 END IF;
 IF NOT EXISTS(SELECT FROM shop.max_bot WHERE seen>now()-interval '2 minutes') THEN RETURN 'offline'; END IF;
 IF action='link' THEN
   DELETE FROM shop.max_codes WHERE digest=code_hash AND expires>now() RETURNING recipient INTO target;
   IF target IS NULL THEN RETURN 'invalid'; END IF;
   INSERT INTO shop.max_links(customer,recipient) VALUES(uid,target) ON CONFLICT DO NOTHING;
   IF NOT FOUND THEN RETURN 'conflict'; END IF;
   INSERT INTO shop.max_events(customer,event) VALUES(uid,'connected');
   RETURN 'linked';
 ELSIF action='resume' THEN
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

CREATE OR REPLACE FUNCTION shop.max_notify() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE uid uuid; n bigint; kind text; amount bigint;
BEGIN
 IF TG_TABLE_NAME='orders' THEN
   uid:=NEW.customer; n:=NEW.number;
   IF TG_OP='INSERT' THEN kind:='new';
   ELSIF NEW.status IS DISTINCT FROM OLD.status THEN kind:=NEW.status;
   ELSIF NEW.paid AND NOT OLD.paid THEN kind:='paid';
   ELSIF NEW.tochka->>'state'='open' AND OLD.tochka->>'state' IS DISTINCT FROM 'open' THEN kind:='payment';
   ELSIF NEW.tracking<>'' AND NEW.tracking IS DISTINCT FROM OLD.tracking THEN kind:='tracking';
   END IF;
 ELSE
   SELECT customer,number INTO uid,n FROM shop.orders WHERE id=NEW.purchase;
   IF NEW.event IN ('credit','spend','revoke','cancel') AND NEW.points<>0 THEN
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
CREATE TRIGGER max_order AFTER INSERT OR UPDATE OF status,paid,tochka,tracking ON shop.orders FOR EACH ROW EXECUTE FUNCTION shop.max_notify();
DROP TRIGGER IF EXISTS max_bonus ON shop.reward_log;
CREATE TRIGGER max_bonus AFTER INSERT ON shop.reward_log FOR EACH ROW EXECUTE FUNCTION shop.max_notify();
COMMIT;
