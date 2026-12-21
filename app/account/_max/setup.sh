#!/bin/bash
set -euo pipefail
umask 077
cd "$(dirname "$0")"
test "$(id -u)" = 0
test -s /var/lib/scentory-max/profile.json
python3 -IB test_worker.py
dir=$(mktemp -d /root/scentory-before-max4.XXXXXXXX)
cp -p /usr/local/sbin/scentory-profile-max.py /etc/systemd/system/scentory-profile-max.service "$dir/"
docker exec scentory-db sh -ec 'exec pg_dump -Fc -n shop -U "$POSTGRES_USER" -d "$POSTGRES_DB"' >"$dir/shop.dump"
docker exec -i scentory-db pg_restore -l <"$dir/shop.dump" >/dev/null
echo "Backup $dir"
python3 -I worker.py install
systemctl is-active scentory-profile-max.service
docker exec -i scentory-db sh -ec 'exec psql -Xqw -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"' <<'SQL'
SELECT count(*) FILTER(WHERE state IN ('checking','sending') AND coalesce(started,created)<now()-interval '10 minutes') AS stuck,
 count(*) FILTER(WHERE state IN ('unknown','failed')) AS unconfirmed,
 count(*) FILTER(WHERE state='queued') AS queued,
 count(*) FILTER(WHERE state='sent') AS sent FROM shop.max_events;
SELECT count(*) AS enabled FROM shop.max_links WHERE enabled;
SQL
