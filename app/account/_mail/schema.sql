BEGIN;
SET LOCAL lock_timeout='5s';
CREATE TABLE IF NOT EXISTS shop.channels(
 customer uuid PRIMARY KEY REFERENCES shop.customers ON DELETE CASCADE,
 email_enabled boolean NOT NULL DEFAULT true, dismissed boolean NOT NULL DEFAULT false);
GRANT SELECT, INSERT, UPDATE ON shop.channels TO scentory_app;
CREATE TABLE IF NOT EXISTS shop.mail_health(singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton), seen timestamptz NOT NULL);
GRANT SELECT ON shop.mail_health TO scentory_app;
CREATE TABLE IF NOT EXISTS shop.mail_queue(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 purchase uuid REFERENCES shop.orders NOT NULL, event text NOT NULL,
 customer uuid, address text NOT NULL, created timestamptz NOT NULL DEFAULT now(),
 state text NOT NULL DEFAULT 'queued', attempts int NOT NULL DEFAULT 0,
 retry_at timestamptz DEFAULT now(), UNIQUE(purchase,event));
CREATE INDEX IF NOT EXISTS mail_due ON shop.mail_queue(retry_at) WHERE state='queued';
GRANT SELECT(id,purchase,event,created,state,customer) ON shop.mail_queue TO scentory_app;
CREATE TABLE IF NOT EXISTS shop.invoices(
 purchase uuid PRIMARY KEY REFERENCES shop.orders, pdf bytea NOT NULL CHECK(octet_length(pdf) BETWEEN 12 AND 5242880),
 amount bigint NOT NULL, snapshot bytea NOT NULL, issued timestamptz NOT NULL DEFAULT now(),
 confirmed timestamptz);
GRANT SELECT ON shop.invoices TO scentory_app;
ALTER TABLE shop.orders ADD COLUMN IF NOT EXISTS im_number text;
CREATE UNIQUE INDEX IF NOT EXISTS shop_im_unique ON shop.orders (im_number) WHERE im_number IS NOT NULL;
GRANT UPDATE(im_number) ON shop.orders TO scentory_app;

CREATE OR REPLACE FUNCTION shop.channel_stop() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF TG_TABLE_NAME='max_links' THEN
   INSERT INTO shop.channels(customer,dismissed) SELECT OLD.customer,true WHERE EXISTS(SELECT FROM shop.customers WHERE id=OLD.customer)
   ON CONFLICT(customer) DO UPDATE SET dismissed=true;
   RETURN OLD;
 END IF;
 IF NOT NEW.email_enabled THEN
   UPDATE shop.mail_queue SET state='cancelled' WHERE customer=NEW.customer AND state IN ('queued','checking');
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS channel_stop ON shop.channels;
CREATE TRIGGER channel_stop AFTER INSERT OR UPDATE ON shop.channels FOR EACH ROW EXECUTE FUNCTION shop.channel_stop();
DROP TRIGGER IF EXISTS max_hidden ON shop.max_links;
CREATE TRIGGER max_hidden AFTER DELETE ON shop.max_links FOR EACH ROW EXECUTE FUNCTION shop.channel_stop();

CREATE OR REPLACE FUNCTION shop.enqueue_mail(oid uuid, kind text) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 INSERT INTO shop.mail_queue(purchase,event,customer,address)
 SELECT id,kind,customer,email FROM shop.orders o WHERE id=oid
 AND coalesce((reward->>'mail')::boolean,true) AND email<>''
 AND NOT EXISTS(SELECT FROM shop.channels c WHERE c.customer=o.customer AND NOT email_enabled)
 ON CONFLICT DO NOTHING
$$;
REVOKE ALL ON FUNCTION shop.enqueue_mail(uuid,text) FROM PUBLIC;
CREATE OR REPLACE FUNCTION shop.mail_notify() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF TG_TABLE_NAME='reward_log' THEN
   IF NEW.event='credit' AND NEW.points>0 THEN PERFORM shop.enqueue_mail(NEW.purchase,'bonus_credit'); END IF;
   RETURN NEW;
 END IF;
 IF NEW.status='cancelled' AND OLD.status<>'cancelled' THEN
   UPDATE shop.mail_queue SET state='cancelled' WHERE purchase=NEW.id AND state IN ('queued','checking');
 END IF;
 IF NEW.status<>OLD.status AND NEW.status IN ('ready','done','cancelled') THEN
   PERFORM shop.enqueue_mail(NEW.id,NEW.status);
 END IF;
 IF NEW.tochka->>'state'='open' AND OLD.tochka->>'state'='pending' THEN
   PERFORM shop.enqueue_mail(NEW.id,'payment');
 END IF;
 IF (NEW.paid AND NOT OLD.paid) OR (NEW.tracking<>OLD.tracking AND btrim(NEW.tracking)~'^[0-9]+$') THEN
   PERFORM shop.enqueue_mail(NEW.id,'paid_track');
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS email_order ON shop.orders;
CREATE TRIGGER email_order AFTER UPDATE OF status,paid,tochka,tracking ON shop.orders FOR EACH ROW EXECUTE FUNCTION shop.mail_notify();
DROP TRIGGER IF EXISTS email_bonus ON shop.reward_log;
CREATE TRIGGER email_bonus AFTER INSERT ON shop.reward_log FOR EACH ROW EXECUTE FUNCTION shop.mail_notify();

CREATE OR REPLACE FUNCTION shop.issue_pdf(oid uuid,rev int, cost int, contents bytea) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE o shop.orders;
BEGIN
 UPDATE shop.orders SET delivery=cost,version=version+1 WHERE id=oid AND version=rev
 AND NOT paid AND status IN ('new','confirmed','packing') AND (tochka IS NULL OR tochka->>'state'='expired')
 AND NOT EXISTS(SELECT FROM shop.invoices WHERE purchase=oid)
 RETURNING * INTO o;
 IF NOT FOUND THEN RETURN false; END IF;
 INSERT INTO shop.invoices(purchase,pdf,amount,snapshot) VALUES(oid,contents,o.subtotal+cost,shop.max_snapshot(o));
 PERFORM shop.enqueue_mail(oid,'invoice');
 INSERT INTO shop.max_events(customer,event,number)
 SELECT customer,'invoice',o.number FROM shop.max_links WHERE customer=o.customer AND enabled ON CONFLICT DO NOTHING;
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION shop.issue_pdf(uuid,int,int,bytea) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION shop.issue_pdf(uuid,int,int,bytea) TO scentory_app;

CREATE OR REPLACE FUNCTION shop.confirm_pdf(oid uuid,rev int,expected bigint) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE o shop.orders;
BEGIN
 SELECT * INTO o FROM shop.orders WHERE id=oid AND version=rev AND NOT paid
 AND status NOT IN ('cancelled','done') FOR UPDATE;
 IF NOT FOUND THEN RETURN false; END IF;
 UPDATE shop.invoices SET confirmed=now() WHERE purchase=oid AND confirmed IS NULL
 AND snapshot=shop.max_snapshot(o) AND amount=o.subtotal+o.delivery AND amount=expected;
 IF NOT FOUND THEN RETURN false; END IF;
 UPDATE shop.orders SET paid=true,version=version+1 WHERE id=oid;
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION shop.confirm_pdf(uuid,int,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION shop.confirm_pdf(uuid,int,bigint) TO scentory_app;

CREATE OR REPLACE FUNCTION shop.invoice_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF EXISTS(SELECT FROM shop.invoices WHERE purchase=OLD.id AND
   (snapshot<>shop.max_snapshot(NEW) OR NEW.tochka IS DISTINCT FROM OLD.tochka OR NEW.email<>OLD.email
    OR NEW.reward IS DISTINCT FROM OLD.reward OR NEW.paid<>(confirmed IS NOT NULL))) THEN
   RAISE EXCEPTION 'invoice_locked';
 END IF;
 IF NEW.im_number IS DISTINCT FROM OLD.im_number AND EXISTS(SELECT FROM shop.shipments WHERE order_id=OLD.id) THEN
   RAISE EXCEPTION 'shipment_locked';
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS invoice_guard ON shop.orders;
CREATE TRIGGER invoice_guard BEFORE UPDATE ON shop.orders FOR EACH ROW EXECUTE FUNCTION shop.invoice_guard();
CREATE OR REPLACE FUNCTION shop.reward_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF OLD.reward IS NULL THEN RETURN NEW; END IF;
 IF OLD.status IN ('done','cancelled') AND NEW.status<>OLD.status AND coalesce(NEW.tochka->>'state','')<>'refunded' THEN
   RAISE EXCEPTION 'closed_order';
 END IF;
 IF NEW.status='cancelled' AND (NEW.paid OR coalesce(NEW.tochka->>'state','') NOT IN ('','expired','refunded')) THEN
   RAISE EXCEPTION 'payment_locked';
 END IF;
 IF NEW.paid AND NOT EXISTS(SELECT FROM shop.invoices WHERE purchase=NEW.id AND confirmed IS NOT NULL AND amount=NEW.subtotal+NEW.delivery) AND (NEW.tochka->>'state' IS DISTINCT FROM 'paid'
   OR (NEW.tochka->>'amount')::bigint IS DISTINCT FROM NEW.subtotal+NEW.delivery) THEN RAISE EXCEPTION 'unconfirmed'; END IF;
 IF NEW.status='done' AND OLD.status<>'done' THEN
   IF NOT NEW.paid THEN RAISE EXCEPTION 'unconfirmed'; END IF;
   NEW.completed_at:=clock_timestamp();
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE VIEW shop.max_verified AS
 SELECT o.id, s.carrier_uuid, s.merchant_number, o.pickup->>'code' AS point,
   (s.mode='live' AND s.state='registered' AND s.carrier_uuid IS NOT NULL AND
    s.merchant_number=coalesce(o.im_number,'SCENTORY-'||o.number) AND o.pickup->>'mode'='live'
    AND btrim(o.tracking) ~ '^[0-9]+$') AS registered,
   (o.paid AND o.tochka->>'state'='paid' AND o.checked_at IS NOT NULL AND EXISTS(
      SELECT FROM shop.bank_history h WHERE h.purchase=o.id AND h.operation=i.operation
        AND h.amount=o.subtotal+o.delivery AND h.state='paid')
    AND NOT EXISTS(SELECT FROM shop.bank_history h WHERE h.operation=i.operation
        AND h.state IN ('refunded','partial'))) AS confirmed
 FROM shop.orders o JOIN shop.max_invoices i ON i.purchase=o.id
    AND NOT EXISTS(SELECT FROM shop.invoices pdf WHERE pdf.purchase=o.id) AND i.operation=o.tochka->>'operation' AND i.revision=o.tochka->>'paymentLinkId'
    AND i.snapshot=shop.max_snapshot(o) AND (o.tochka->>'amount')=(o.subtotal+o.delivery)::text
 LEFT JOIN shop.shipments s ON s.order_id=o.id
 UNION ALL
 SELECT o.id,s.carrier_uuid,s.merchant_number,o.pickup->>'code',
   (s.mode='live' AND s.state='registered' AND s.carrier_uuid IS NOT NULL AND
    s.merchant_number=coalesce(o.im_number,'SCENTORY-'||o.number) AND o.pickup->>'mode'='live'
    AND btrim(o.tracking) ~ '^[0-9]+$'),
   (o.paid AND i.confirmed IS NOT NULL)
 FROM shop.orders o JOIN shop.invoices i ON i.purchase=o.id
    AND i.snapshot=shop.max_snapshot(o) AND i.amount=o.subtotal+o.delivery
 LEFT JOIN shop.shipments s ON s.order_id=o.id
 WHERE o.tochka IS NULL OR o.tochka->>'state'='expired';
CREATE OR REPLACE FUNCTION shop.invoice_rewards() RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
 WITH due AS (
  SELECT o.id,o.customer,(o.reward->>'earned')::bigint AS amount
  FROM shop.orders o JOIN shop.invoices i ON i.purchase=o.id
  WHERE o.paid AND o.status='done' AND i.confirmed IS NOT NULL AND i.snapshot=shop.max_snapshot(o)
   AND o.customer IS NOT NULL AND o.completed_at<=now()-interval '14 days'
   AND (o.reward->>'earned')::bigint>0 AND NOT EXISTS(SELECT FROM shop.reward_lots r WHERE r.source=o.id)
  LIMIT 100 FOR UPDATE OF o SKIP LOCKED
 ), posted AS (
  INSERT INTO shop.reward_lots(source,customer,points,remaining,starts,expires)
   SELECT id,customer,amount,amount,now(),now()+interval '180 days' FROM due
   ON CONFLICT DO NOTHING RETURNING source,points
 )
 INSERT INTO shop.reward_log(purchase,event,points) SELECT source,'credit',points FROM posted;
END $$;
REVOKE ALL ON FUNCTION shop.invoice_rewards() FROM PUBLIC;
COMMIT;
