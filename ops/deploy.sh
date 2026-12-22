#!/bin/bash
# Install outside the checkout. Run from the production repository as root.
set -Eeuo pipefail
umask 077
state=/var/lib/scentory-deploy
backup=/usr/local/sbin/scentory-backup.sh
app=scentory-app
image=scent-gallery-scentory-app:latest
previous=scentory-rollback:previous
compose=(docker compose --project-name scent-gallery --env-file .env -f docker-compose.yml)

fail() { echo "$*" >&2; exit 1; }
clean_main() {
  [[ $(git branch --show-current) == main && -z $(git status --porcelain --untracked-files=all) ]] &&
    git diff --quiet && git diff --cached --quiet
}
current_verified() {
  git fetch --quiet --no-tags origin refs/heads/main:refs/remotes/origin/main \
    refs/heads/deploy/verified:refs/remotes/origin/deploy/verified || return 1
  [[ $(git rev-parse origin/main) == "$target" && $(git rev-parse origin/deploy/verified) == "$target" ]]
}
probe() {
  local container=$1 attempt
  for attempt in {1..15}; do
    if docker exec "$container" node -e '
      fetch("http://" + (process.env.HOSTNAME || "127.0.0.1") + ":3000/", {signal: AbortSignal.timeout(3000), redirect:"manual"})
        .then(async r => { if (r.status !== 200 || !(await r.text()).includes("<main")) process.exit(1) })
        .catch(() => process.exit(1))' 2>/dev/null; then return 0; fi
    sleep 2
  done
  return 1
}
site() {
  curl -fsS --max-time 10 --retry 2 --retry-delay 2 https://scentory.ru/ | grep -F '<main' >/dev/null
}
activate() {
  local expected
  expected=$(docker image inspect -f '{{.Id}}' "$1") && [[ -n $expected ]] &&
    docker image tag "$1" "$image" &&
    "${compose[@]}" up -d --no-deps --no-build --pull never --force-recreate "$app" &&
    [[ $(docker inspect -f '{{.Image}}' "$app") == "$expected" ]] &&
    probe "$app" && site
}

install -d -m 700 "$state"
exec 9>"$state/lock"
if [[ ${1:-} == --pack-removal || ${1:-} == --pickup-map || ${1:-} == --leaflet || ${1:-} == --faq || ${1:-} == --geo || ${1:-} == --owner-seo ]]; then
  flock -w 120 9 || fail 'Deployment busy'
else
  flock -n 9 || exit 0
fi
clean_main || fail 'Expected a clean main branch'
old=$(git rev-parse HEAD)
target=$(git ls-remote --exit-code origin refs/heads/main | cut -f1)
[[ $target =~ ^[0-9a-f]{40}$ ]] || fail 'Invalid main SHA'
[[ ! -e $state/pending ]] || fail 'Interrupted deployment. Inspect pending state before resuming.'
if [[ ${1:-} == --check ]]; then
  current_verified || fail 'main is not verified'
  [[ $old == "$target" ]] || fail 'Verify initial server checkout first'
  [[ -x $backup && $(stat -c '%u:%a' .env) == 0:600 && ! -L .env ]] || fail 'Check backups and .env'
  "${compose[@]}" config --quiet
  probe "$app" && site || fail 'Health check failed'
  echo "Ready: $target"
  exit 0
fi
extra=()
faq=
pickup=
owner_seo=
if [[ $# == 2 && $1 == --owner-seo ]]; then
  [[ $2 == "$target" ]] || fail 'Unexpected owner SEO release'
  [[ $old == "$target" ]] && exit 0
  [[ $old == d19d6da93e38fe7429bae8a01552114f927c3357 ]] || fail 'Unexpected starting release'
  current_verified || fail 'Unverified owner SEO release'
  feature=d9658a704d29cc360470d75fae6ab8624aeb477f
  git merge-base --is-ancestor "$feature" "$target" &&
    git diff --quiet "$feature" "$target" -- . ':!ops/deploy.sh' ||
    fail 'Unexpected changes in owner SEO release'
  extra=(':!tests/admin-session.mjs' ':!tests/seo.mjs' ':!ops/seo.sql' ':!ops/deploy.sh')
  owner_seo=1
  shift 2
fi
if [[ $# == 2 && $1 == --geo ]]; then
  [[ $2 == "$target" ]] || fail 'Unexpected GEO release'
  [[ $old == "$target" ]] && exit 0
  [[ $old == 7e2a8dc868b3ff374122c0e558f225b36f43c8a6 ]] || fail 'Unexpected starting release'
  current_verified || fail 'Unverified GEO release'
  feature=32e537de23c0b4218491694f4b9657001cb10661
  git merge-base --is-ancestor "$feature" "$target" &&
    git diff --quiet "$feature" "$target" -- . ':!ops/deploy.sh' ':!PROGRESS.md' ||
    fail 'Unexpected changes in GEO release'
  extra=(':!lib/store.ts' ':!lib/faq-defaults.json' ':!lib/faq-original-hashes.json' ':!tests/faq.mjs' ':!ops/deploy.sh')
  faq=1
  shift 2
fi
if [[ $# == 2 && $1 == --faq ]]; then
  [[ $2 == "$target" ]] || fail 'Unexpected FAQ release'
  [[ $old == "$target" ]] && exit 0
  [[ $old == 660882b0e9c4d76db6bd45035929c8620d1bb5e0 ]] || fail 'Unexpected starting release'
  current_verified || fail 'Unverified FAQ release'
  feature=34bf4e2ff4c90daa9673d1250b18820bdad6850c
  git merge-base --is-ancestor "$feature" "$target" &&
    git diff --quiet "$feature" "$target" -- . ':!ops/deploy.sh' ':!PROGRESS.md' ||
    fail 'Unexpected changes in FAQ release'
  extra=(':!lib/catalog.ts' ':!lib/store.ts' ':!lib/faq-defaults.json' ':!tests/faq.mjs' ':!tests/orders.mjs' ':!ops/deploy.sh')
  faq=1
  shift 2
fi
if [[ $# == 2 && $1 == --leaflet ]]; then
  [[ $2 == "$target" ]] || fail 'Unexpected Leaflet release'
  [[ $old == "$target" ]] && exit 0
  [[ $old == fe4ebe89ec3314c3b3811effc145b1c0fdde9d12 || $old == 52e89cdc2f74c641945fe4ef05743ade494ec289 ]] || fail 'Unexpected starting release'
  current_verified || fail 'Unverified Leaflet release'
  extra=(':!next.config.ts' ':!ops/check-headers.mjs' ':!ops/deploy.sh' ':!tests/orders.mjs' ':!tests/pickup-fixture.mjs')
  pickup=leaflet
  shift 2
fi
if [[ $# == 2 && $1 == --pickup-map ]]; then
  [[ $2 == "$target" ]] || fail 'Unexpected pickup release'
  [[ $old == "$target" ]] && exit 0
  [[ $old == 52e89cdc2f74c641945fe4ef05743ade494ec289 ]] || fail 'Unexpected starting release'
  current_verified || fail 'Unverified pickup release'
  feature=a557fbb8d511d556ef7655fa6c5cc458c84a4a96
  git merge-base --is-ancestor "$feature" "$target" &&
    git diff --quiet "$feature" "$target" -- . ':!ops/deploy.sh' ':!PROGRESS.md' ':!CHANGELOG.md' ||
    fail 'Unexpected changes in pickup release'
  extra=(':!next.config.ts' ':!ops/check-headers.mjs' ':!ops/deploy.sh')
  pickup=1
  shift 2
fi
if [[ $# == 2 && $1 == --pack-removal ]]; then
  [[ $2 == "$target" ]] || fail 'Unexpected catalog release'
  [[ $old == "$target" ]] && exit 0
  [[ $old == 4054971ff99a858bbd92dad0cb954260ba11eafb || $old == 2986339dcbd79c35c2a0ed7d53cb3fbb32880d1c || $old == 8ec7b92c2a95b3f27517e1d33a03772d90654d28 ]] || fail 'Unexpected starting release'
  current_verified || fail 'Unverified catalog release'
  extra=(':!lib/catalog.ts' ':!lib/store.ts' ':!ops/deploy.sh')
  if [[ $old == 4054971ff99a858bbd92dad0cb954260ba11eafb ]]; then extra+=(':!tests/studio.mjs'); fi
  shift 2
fi
reviewed=
if [[ $# == 2 && $1 == --cdek-button ]]; then
  [[ $2 == "$target" && $old == e5e365752e7f81e189996794db2100f38843714f ]] || fail 'Unexpected shipment release'
  current_verified || fail 'Unverified shipment release'
  extra=(':!scripts/cdek.mjs' ':!tests/shipment.mjs' ':!tests/orders.mjs' ':!tests/pickup-fixture.mjs' ':!ops/deploy.sh')
  shift 2
fi
if [[ $# == 2 && $1 == --bases ]]; then
  [[ $2 == "$target" && $old == 68f9db81f05df7cc63f052aef2a99191095791a4 ]] || fail 'Unexpected catalog release'
  current_verified || fail 'Unverified catalog release'
  extra=(':!lib/catalog.ts' ':!lib/orders.ts' ':!lib/store.ts' ':!lib/bases-page.json'
         ':!scripts/cdek.mjs' ':!tests/studio.mjs' ':!tests/orders.mjs' ':!tests/shipment.mjs'
         ':!ops/deploy.sh' ':!ops/catalog45/**')
  shift 2
fi
if [[ $# == 2 && $1 == --disk-release ]]; then
  [[ $2 == "$target" && $old == 54a908c6ca6659a72e13624ecd2f105c6e98e209 ]] || fail 'Unexpected disk release'
  current_verified || fail 'Unverified release'
  for pair in deploy.sh:scentory-deploy scentory-disk.py:scentory-disk; do
    git show "$target:ops/${pair%:*}" | cmp - "/usr/local/sbin/${pair#*:}" || fail 'Install reviewed tools first'
  done
  extra=(':!ops/deploy.sh' ':!ops/install-studio.sh' ':!ops/release-orders.sh' ':!ops/test-deploy.sh'
         ':!ops/scentory-disk.py' ':!ops/install-disk.sh' ':!ops/test-disk.py'
         ':!docker-compose.yml' ':!Dockerfile' ':!.dockerignore' ':!lib/oil.ts' ':!next.config.ts' ':!tests/orders.mjs')
  reviewed=1
  shift 2
fi
if [[ $# == 2 && $1 == --oil-cards ]]; then
  [[ $2 == "$target" ]] || fail 'Unexpected target'
  if [[ $old == 37c60f620f81d4f6e83c8d150d9af6dbf078a196 ]]; then
    extra=(':!tests/studio.mjs' ':!ops/deploy.sh' ':!docs/studio/**')
  else
    [[ $old == 734b90b061388f43f7dcc6c4c109502ffe274fc6 ]] || fail 'Unexpected oil release'
    extra=(':!lib/catalog.ts' ':!lib/store.ts' ':!lib/oil.ts' ':!lib/terms.json' ':!lib/cs16.json' ':!tests/studio.mjs' ':!ops/deploy.sh' ':!docs/studio/**' ':!.agents/skills/scentory-oils/SKILL.md' )
  fi
elif [[ $# != 0 ]]; then
  fail 'Unknown option'
fi
[[ $old != "$target" ]] || exit 0
if [[ -f $state/failed && $(cat "$state/failed") == "$target" ]]; then exit 0; fi
current_verified || { echo 'Waiting for Verify'; exit 0; }
git merge-base --is-ancestor "$old" "$target" || fail 'Not a fast-forward'
# Host configuration, service definitions and persistent data changes need review.
git diff --quiet "$old" "$target" -- . ':!app/**' ':!components/**' ':!public/**' \
  ':!package.json' ':!package-lock.json' ':(exclude,top,glob)*.md' "${extra[@]}" || fail 'Infrastructure change requires manual deployment'
[[ $(stat -c '%u:%a' .env) == 0:600 && ! -L .env ]] || fail 'Check .env owner and mode'
"${compose[@]}" config --quiet
if git diff --quiet "$old" "$target" -- . ':(exclude,top,glob)*.md'; then
  git merge --ff-only "$target"
  exit 0
fi

guard=/usr/local/sbin/scentory-disk
"$guard" preflight
running=$(docker inspect -f '{{.Image}}' "$app")
probe "$app" && site || fail 'Existing site unhealthy'
candidate="scentory-candidate:$target"
trial="scentory-check-${target:0:12}-$$"
cleanup() {
  local rc=$?
  if [[ -n ${reviewed:-} ]]; then compose=(docker compose --project-name scent-gallery --env-file .env -f docker-compose.yml); fi
  trap - EXIT INT TERM
  if [[ -f $state/pending && $(git rev-parse HEAD) == "$old" ]]; then
    echo "Rolling back to $old" >&2
    if activate "$previous"; then
      rm -f "$state/pending"
      echo 'Rollback verified' >&2
    else
      echo 'URGENT: check rollback and public site' >&2
    fi
    rc=1
  fi
  if [[ -n ${reviewed:-} ]]; then rm -f "$state/reviewed.yml"; fi
  docker container rm -f "$trial" >/dev/null 2>&1 || true
  docker image rm "$candidate" >/dev/null 2>&1 || true
  if (( rc != 0 )); then echo "$target" > "$state/failed"; fi
  exit "$rc"
}
trap cleanup EXIT
trap 'exit 1' INT TERM
# Only tracked files, no server secrets or checkout metadata in the build context.
if [[ ${1:-} == --oil-cards || -n $faq ]]; then
  [[ -d /var/lib/scentory-studio && ! -L /var/lib/scentory-studio ]] || fail 'Missing studio'
  label=oils
  if [[ -n $faq ]]; then label=faq; fi
  snapshot=$(mktemp "/root/backups/studio-before-$label-XXXXXXXX.tar.gz")
  tar -C /var/lib -czf "$snapshot" scentory-studio
  tar -tzf "$snapshot" >/dev/null
  echo "Studio backup $snapshot"
fi
git archive "$target" | "$guard" candidate "$candidate"
if [[ -n $reviewed ]]; then
  git show "$target:docker-compose.yml" > "$state/reviewed.yml"
  compose=(docker compose --project-directory "$PWD" --project-name scent-gallery --env-file .env -f "$state/reviewed.yml")
  "${compose[@]}" config --quiet
fi
docker run -d --network none --name "$trial" -e HOSTNAME=127.0.0.1 \
  -e DB_USER=test -e DB_PASSWORD=test -e DB_NAME=test "$candidate" \
  node --import ./scripts/database-url.mjs server.js >/dev/null
probe "$trial" || fail 'Candidate failed'
if [[ -n $pickup ]]; then
  git show "$target:ops/check-headers.mjs" | docker exec -i "$trial" node --input-type=module
fi
"$backup"
current_verified || fail 'Target changed during build'
clean_main && [[ $(git rev-parse HEAD) == "$old" ]] || fail 'Checkout changed'
[[ $(docker inspect -f '{{.Image}}' "$app") == "$running" ]] || fail 'Container changed'
if [[ -n $owner_seo ]]; then
  # Additive schema only. No private reports are shipped with the application.
  git show "$target:ops/seo.sql" | docker exec -i scentory-db sh -ec     'exec psql -X -w -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"' || fail 'SEO migration failed'
fi
docker image tag "$running" "$previous"
printf '%s %s\n' "$old" "$target" > "$state/pending"
activate "$candidate" || fail 'Deployment failed health checks'
if [[ -n $owner_seo ]]; then
  docker exec "$app" node -e '
    fetch("http://" + (process.env.HOSTNAME || "127.0.0.1") + ":3000/admin/seo/data",
      {signal: AbortSignal.timeout(5000),redirect:"manual"})
      .then(r=>{if(r.status!==403 || !r.headers.get("cache-control")?.includes("no-store"))process.exit(1)})
      .catch(()=>process.exit(1))' || fail 'SEO guest access check failed'
fi
if [[ ${1:-} == --oil-cards ]]; then
  curl -fsS --max-time 15 https://scentory.ru/admin | grep -F 'Кабинет владельца' >/dev/null
  curl -fsS --max-time 15 https://scentory.ru/candlescience | grep -F 'CandleScience' >/dev/null
  [[ $(curl -fsS --max-time 15 https://scentory.ru/api/search) == '[]' ]]
fi
if [[ -n $pickup ]]; then
  curl -fsSI --max-time 15 --retry 2 https://scentory.ru/admin/orders |
    grep -i '^content-security-policy:' | grep -F 'frame-src https://yandex.ru/map-widget/v1/;' >/dev/null ||
    fail 'Public pickup widget CSP check failed'
fi
if [[ $pickup == leaflet ]]; then
  curl -fsSI --max-time 15 --retry 2 https://scentory.ru/ |
    grep -i '^content-security-policy:' | grep -F 'https://tile.openstreetmap.org' >/dev/null ||
    fail 'Public Leaflet tile CSP check failed'
fi
git merge --ff-only "$target"
rm -f "$state/pending" "$state/failed"
"$guard" history || echo 'Check rollback inventory before next release' >&2
echo "Published $target"
