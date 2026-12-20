#!/bin/bash
# Cabinet, Metrika and pickup map releases. Run from a verified Git archive as root on Brenda.
set -Eeuo pipefail
umask 077
cd /root/scent-gallery
old=f4db602b0ff1b939e628f2dad9f9a56fda0c9bd7
target=${1:?Expected verified merge commit}
case ${2:-} in
  --metrika|--maps) old=ee27883f2fd5ba137d1057832831656303cfb571 ;;
  "") ;;
  *) exit 1 ;;
esac
state=/var/lib/scentory-deploy
app=scentory-app
image=scent-gallery-scentory-app:latest
[[ $EUID == 0 && $target =~ ^[0-9a-f]{40}$ ]]
exec 9>"$state/lock"
flock -w 30 9
verify() {
  git fetch -q origin main deploy/verified
  [[ $(git branch --show-current) == main && $(git rev-parse HEAD) == "$old" &&
     $(git rev-parse origin/main) == "$target" && $(git rev-parse origin/deploy/verified) == "$target" &&
     -z $(git status --porcelain --untracked-files=all) && ! -e $state/pending &&
     ! -L .env && $(stat -c '%u:%a' .env) == 0:600 ]]
  git merge-base --is-ancestor "$old" "$target"
}
verify
backup=$(mktemp -d /root/backups/orders-XXXXXXXX)
cp docker-compose.yml "$backup/old.yml"
git show "$target:docker-compose.yml" >"$backup/new.yml"
candidate=scentory-orders:$target
trial=scentory-orders-test-$$
running=$(docker inspect -f '{{.Image}}' "$app")
previous=scentory-rollback:before-orders-${target:0:12}
docker image tag "$running" "$previous"
echo "Rollback: $backup/old.yml $previous"
if [[ ${2:-} == --maps ]]; then
  read -r -s -p 'Браузерный ключ JavaScript API Яндекс Карт для scentory.ru: ' YANDEX_MAPS_BROWSER_KEY </dev/tty
  echo
  [[ $YANDEX_MAPS_BROWSER_KEY =~ ^[a-zA-Z0-9_-]{20,128}$ ]] || { echo 'Проверьте формат браузерного ключа'; exit 1; }
  export YANDEX_MAPS_BROWSER_KEY
fi
compose=(docker compose --project-directory "$PWD" -p scent-gallery --env-file .env)
printf 'services:\n  scentory-app:\n    image: %s\n' "$candidate" >"$backup/check.yml"
ready() {
  for i in {1..25}; do
    if docker exec "$1" node -e 'fetch("http://127.0.0.1:3000/",{signal:AbortSignal.timeout(4000)}).then(r=>process.exit(r.ok?0:1))' 2>/dev/null; then return 0; fi
    sleep 2
  done
  return 1
}
check() {
  ready "$1"
  if [[ ${2:-} == --metrika || ${2:-} == --maps ]]; then
    docker exec -i "$1" node --input-type=module - "$2" <<'JS'
const base="http://127.0.0.1:3000/";
const home=await fetch(base);
if(!home.headers.get("content-security-policy")?.includes("https://mc.yandex.ru") ||
   !(await home.text()).includes("watch/115225822"))throw Error("Metrika check failed");
const maps=process.argv[2]==="--maps";
if(maps&&!home.headers.get("content-security-policy")?.includes("https://api-maps.yandex.ru"))throw Error("Maps CSP check");
for(const query of ["cities=ru","q=Мос","city=Москва","city=Пермь"]){
 const r=await fetch(base+"api/pickup?"+query,{signal:AbortSignal.timeout(180000)});
 const data=await r.json();
 const count=data.cities?.length||data.points?.length;
 if(maps&&query.startsWith("city=")&&(!data.mapKey||data.mapKey!==process.env.YANDEX_MAPS_BROWSER_KEY))throw Error("Maps configuration check");
 if(!r.ok||!count)throw Error("Pickup check failed "+query);
 console.log(query,count);
}
JS
  fi
  git show "$target:ops/check-headers.mjs" | docker exec -i "$1" node --input-type=module
  docker exec -i "$1" node --import ./scripts/database-url.mjs --input-type=module <<'JS'
import postgres from "postgres";
const env=process.env;
if(!env.SCENT_STUDIO_PASSWORD || env.CDEK_ENABLED!=="true" || env.CDEK_MODE!=="live" || env.CDEK_CREATE_ENABLED!=="false" || env.CDEK_AUTO_FROM)throw Error("Check server settings");
const sql=postgres(env.DATABASE_URL,{max:1,connect_timeout:5});
try {
  const [rights]=await sql`select current_user as role,has_table_privilege('shop.orders','INSERT') as orders,has_table_privilege('shop.payment_events','INSERT') as bank`;
  if(rights.role!=="scentory_app"||!rights.orders||rights.bank)throw Error();
  await sql`select c.id, s.expires, o.pickup, p.state from shop.customers c join shop.sessions s on s.customer=c.id join shop.orders o on o.customer=c.id left join shop.shipments p on p.order_id=o.id limit 0`;
} catch {throw Error("Check database and grants")} finally {await sql.end()}
for(const path of ["/account","/admin/users","/candlescience","/api/pickup?city=Пермь"]){
 const r=await fetch("http://127.0.0.1:3000"+path,{redirect:"manual",signal:AbortSignal.timeout(20000)});
 if(path==="/admin/users"){
  if(![307,308].includes(r.status)||new URL(r.headers.get("location"),r.url).pathname!=="/admin")throw Error("Admin access check");
 }else if(!r.ok)throw Error(path);
 else if(path==="/account"&&!(await r.text()).includes("Авторизация"))throw Error("Login check");
 else if(path.startsWith("/api/")&&!(await r.json()).points?.length)throw Error("Pickup check");
}
JS
}
site() {
  curl -fsS --max-time 12 --retry 2 https://scentory.ru/ | grep -F '<main' >/dev/null
}
activate() {
  docker image tag "$1" "$image" &&
  "${compose[@]}" -f "$2" up -d --no-deps --no-build --pull never --force-recreate "$app" &&
  [[ $(docker inspect -f '{{.Image}}' "$app") == "$(docker image inspect -f '{{.Id}}' "$1")" ]] &&
  ready "$app" && site
}
restore=0
cleanup() {
  local rc=$?
  trap - EXIT INT TERM
  docker container rm -f "$trial" >/dev/null 2>&1 || true
  if [[ $restore == 1 && $(git rev-parse HEAD) == "$old" ]]; then
    if activate "$previous" "$backup/old.yml"; then
      rm -f "$state/pending"
      echo 'Rollback verified'
    else
      echo 'URGENT: check rollback and site' >&2
    fi
    exit 1
  fi
  exit "$rc"
}
trap cleanup EXIT
trap 'exit 1' INT TERM
site
"${compose[@]}" -f "$backup/new.yml" config --quiet
/usr/local/sbin/scentory-backup.sh
/usr/local/sbin/scentory-upload.sh
git archive "$target" | DOCKER_BUILDKIT=0 docker build --memory 2g --cpu-period 100000 --cpu-quota 140000 -t "$candidate" -
"${compose[@]}" -f "$backup/new.yml" -f "$backup/check.yml" run -d --no-deps --name "$trial" "$app" >/dev/null
check "$trial" "${2:-}"
docker container rm -f "$trial" >/dev/null
verify
[[ $(docker inspect -f '{{.Image}}' "$app") == "$running" ]]
printf '%s %s\n' "$old" "$target" >"$state/pending"
restore=1
activate "$candidate" "$backup/new.yml"
check "$app" "${2:-}"
curl -fsS --max-time 15 https://scentory.ru/account | grep -F 'Авторизация' >/dev/null
if [[ ${2:-} == --maps ]]; then
  # Persist only the domain-restricted browser key, after the new image passed checks.
  tmp=$(mktemp .env.maps-XXXXXXXX)
  sed '/^YANDEX_MAPS_BROWSER_KEY=/d' .env >"$tmp"
  printf '\nYANDEX_MAPS_BROWSER_KEY=%s\n' "$YANDEX_MAPS_BROWSER_KEY" >>"$tmp"
  mv "$tmp" .env
fi
git merge --ff-only "$target"
restore=0
rm -f "$state/pending"
echo "SCENTORY ORDERS OK $target"
