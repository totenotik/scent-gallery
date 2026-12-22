#!/bin/bash
set -euo pipefail
umask 077
cd "$(dirname "$0")"
[[ $EUID == 0 ]]
for cmd in docker python3 rclone flock timeout logger sha256sum; do
  command -v "$cmd" >/dev/null || { echo "Missing $cmd"; exit 1; }
done
for file in /opt/scentory/{age/age,recipient.txt,rclone.conf} /var/lib/scentory-studio/catalog.json; do
  [[ -s $file ]] || { echo "Missing $file"; exit 1; }
done
systemctl is-active cron
worker=/usr/local/sbin/scentory-quarter.sh
cron=/etc/cron.d/scentory-quarter
check() {
  if [[ -L $2 ]] || { [[ -e $2 ]] && ! cmp -s "$1" "$2"; }; then
    echo "STOP: $2 already exists"
    exit 1
  fi
}
check backup.sh "$worker"
check schedule "$cron"
timeout 600 bash backup.sh cloud
if [[ ! -e $worker ]]; then install -m700 backup.sh "$worker"; fi
if [[ ! -e $cron ]]; then install -m644 schedule "$cron"; fi
echo 'SCENTORY QUARTER OK'
