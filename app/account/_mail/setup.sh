#!/bin/bash
set -euo pipefail
umask 077
cd "$(dirname "$0")"
test "$(id -u)" = 0
test -s /var/lib/scentory-max/profile.json
python3 -IB ../_max/test_worker.py
python3 -IB test_mail.py
backup=$(mktemp -d /root/scentory-before-mail.XXXXXXXX)
cp -p /usr/local/sbin/scentory-profile-max.py "$backup/"
docker exec scentory-db sh -ec 'exec pg_dump -Fc -n shop -U "$POSTGRES_USER" -d "$POSTGRES_DB"' >"$backup/shop.dump"
docker exec -i scentory-db pg_restore -l <"$backup/shop.dump" >/dev/null
echo "Backup $backup"
docker exec -i scentory-db sh -ec 'exec psql -Xqw -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"' <schema.sql
install -d -m 700 /var/lib/scentory-mail/{_mail,_max}
install -m 700 mailer.py /var/lib/scentory-mail/_mail/
install -m 700 ../_max/worker.py /var/lib/scentory-mail/_max/
install -m 700 ../_max/worker.py /usr/local/sbin/scentory-profile-max.py
systemctl restart scentory-profile-max.service
systemctl is-active scentory-profile-max.service
cat >/etc/systemd/system/scentory-mail.service <<'UNIT'
[Unit]
Description=SCENTORY transactional email
After=docker.service network-online.target
[Service]
Type=simple
ExecStart=/usr/bin/python3 -IB /var/lib/scentory-mail/_mail/mailer.py run
Restart=always
RestartSec=30
UMask=0077
LimitCORE=0
NoNewPrivileges=yes
PrivateTmp=yes
ProtectHome=yes
ProtectSystem=strict
Environment=HOME=/var/lib/scentory-mail
RestrictAddressFamilies=AF_UNIX AF_INET AF_INET6
CapabilityBoundingSet=
[Install]
WantedBy=multi-user.target
UNIT
chmod 644 /etc/systemd/system/scentory-mail.service
systemctl daemon-reload
systemctl enable --now scentory-mail.service
systemctl restart scentory-mail.service
systemctl is-active scentory-mail.service
echo 'MAIL DB OK'
