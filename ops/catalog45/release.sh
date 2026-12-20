#!/bin/bash
# Called from the reviewed checkout archive, never by the unattended timer.
set -euo pipefail
umask 077
cd /root/scent-gallery
rev=${1:?verified main SHA}
backup=${2:?studio backup directory}
studio=/var/lib/scentory-studio
[[ "$rev" =~ ^[0-9a-f]{40}$ && "$backup" =~ ^/root/backups/bases-[a-zA-Z0-9]+$ ]]
[[ -d $studio && ! -L $studio && -f $backup/studio/catalog.json ]]
cmp "$backup/studio/catalog.json" "$studio/catalog.json"
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
for file in import.py products.json seo.json; do
  git show "$rev:ops/catalog45/$file" > "$tmp/$file"
done
git show "$rev:lib/bases-page.json" > "$tmp/bases-page.json"
curl -fsSL --retry 2 --max-time 60 https://github.com/totenotik/scent-gallery/releases/download/bases-images-v1/bases-images.zip -o "$tmp/photos.zip"
echo "e791da69e7b87edc77897894e028ce396d2248d7f2897c7c0806dd640777346d  $tmp/photos.zip" | sha256sum -c -
python3 -I -m zipfile -e "$tmp/photos.zip" "$tmp"
mkdir "$tmp/check"
cp "$backup/studio/catalog.json" "$tmp/check/"
apply_catalog() {
  python3 -I "$tmp/import.py" "$1" --revision 61 --backup "$backup/studio/catalog.json" --apply
}
apply_catalog "$tmp/check"
if [[ $(git rev-parse HEAD) != "$rev" ]]; then
  git show "$rev:ops/deploy.sh" > "$tmp/deploy"
  bash "$tmp/deploy" --bases "$rev"
fi
exec 9>/var/lib/scentory-deploy/lock
flock -w 30 9
[[ $(git rev-parse HEAD) == "$rev" && ! -e /var/lib/scentory-deploy/pending ]]
cmp "$backup/studio/catalog.json" "$studio/catalog.json"
apply_catalog "$studio"
curl -fsS --max-time 15 https://scentory.ru/bases > "$tmp/page"
grep -q 'MMB Kuraray' "$tmp/page"
grep -q 'Iso E Super' "$tmp/page"
curl -fsS --max-time 15 https://scentory.ru/sitemap.xml > "$tmp/sitemap"
python3 -I - "$tmp" <<'PY'
import json,sys,xml.etree.ElementTree as ET
from pathlib import Path
src=Path(sys.argv[1])
urls={u.text for u in ET.parse(src/'sitemap').findall('.//{*}loc')}
assert all('https://scentory.ru/oils/'+p['product_id'] in urls for p in json.loads((src/'products.json').read_text()))
print('Sitemap',len(urls))
PY
curl -fsSG --data-urlencode 'q=ель' https://scentory.ru/api/search | python3 -I -c 'import json,sys; a=json.load(sys.stdin); assert len(a)==1 and "Blue Spruce" in a[0]["name"]; print(a[0]["name"])'
echo "BASES OK $rev"
