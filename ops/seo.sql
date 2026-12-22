BEGIN;
-- Each import creates a new, immutable project revision, including the original measurements.
CREATE TABLE IF NOT EXISTS shop.seo_projects (
 domain text PRIMARY KEY,
 created timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS shop.seo_reports (
 domain text NOT NULL REFERENCES shop.seo_projects(domain),
 revision integer NOT NULL CHECK (revision>0),
 imported timestamptz NOT NULL DEFAULT now(),
 report jsonb NOT NULL,
 PRIMARY KEY (domain,revision)
);
REVOKE ALL ON shop.seo_projects,shop.seo_reports FROM PUBLIC;
GRANT SELECT, INSERT ON shop.seo_projects,shop.seo_reports TO scentory_app;
COMMIT;
