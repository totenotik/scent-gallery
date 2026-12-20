#!/bin/bash
# Invoked from a pinned, reviewed Git object. Never start deploy or touch a container.
set -euo pipefail
umask 077
cd /root/scent-gallery
rev=${1:?Pass the full reviewed revision}
[[ $EUID == 0 && $rev =~ ^[0-9a-f]{40}$ && $(git rev-parse "$rev^{commit}") == "$rev" ]]
state=/var/lib/scentory-deploy
bin=/usr/local/sbin
[[ -d $state && ! -L $state && ! -L $bin/scentory-deploy ]]
exec 9>"$state/lock"
flock -w 30 9
[[ ! -e $state/pending && $(git branch --show-current) == main ]]
git merge-base --is-ancestor HEAD "$rev"
[[ $(systemctl show -p WorkingDirectory --value scentory-deploy.service) == "$PWD" ]]
systemctl show -p ExecStart --value scentory-deploy.service | grep -F "$bin/scentory-deploy " >/dev/null
tmp=$(mktemp -d "$bin/.scentory-install.XXXXXXXX")
trap 'rm -f "$tmp/guard" "$tmp/deploy"; rmdir "$tmp"' EXIT
git show "$rev:ops/scentory-disk.py" > "$tmp/guard"
git show "$rev:ops/deploy.sh" > "$tmp/deploy"
bash -n "$tmp/deploy"
if ! cmp -s "$tmp/deploy" "$bin/scentory-deploy"; then
  # The first timer stayed installed on hosts that used one-off release scripts.
  legacy=829c6e8348e6968a75b1dfec5011473e8c5b375655c9926de8522f2292cb235d
  actual=$(sha256sum "$bin/scentory-deploy" | cut -d' ' -f1)
  if [[ $actual != "$legacy" ]] && ! git show HEAD:ops/deploy.sh | cmp -s - "$bin/scentory-deploy"; then
    echo "SHA256 $actual" >&2
    echo 'Локальная версия службы отличается. Установка остановлена.' >&2
    exit 1
  fi
  cp -p "$bin/scentory-deploy" "$state/deploy-before-disk-$(date +%s)"
fi
python3 -I "$tmp/guard" audit
python3 -I "$tmp/guard" install-locked
chmod 0700 "$tmp/deploy"
mv -T "$tmp/deploy" "$bin/scentory-deploy"
"$bin/scentory-disk" status
echo 'DISK GUARD OK · контейнеры не менялись'
