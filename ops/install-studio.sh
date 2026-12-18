#!/bin/bash
# One-time transition from the verified database-role release, run by the owner.
set -Eeuo pipefail
umask 077
cd /root/scent-gallery
target=${1:?Pass the verified merge SHA}
[[ $target =~ ^[0-9a-f]{40}$ && $EUID == 0 ]]
exec 9>/var/lib/scentory-deploy/lock
flock -w 15 9
old=5df5b284b2837f533859e550b66a6a1b021eca8f
verify(){
  git fetch -q origin main deploy/verified
  [[ $(git branch --show-current) == main && $(git rev-parse HEAD) == "$old" &&
    $(git rev-parse origin/main) == "$target" && $(git rev-parse origin/deploy/verified) == "$target" &&
    -z $(git status --porcelain) && ! -e /var/lib/scentory-deploy/pending ]]
  git merge-base --is-ancestor "$old" "$target"
}
verify
[[ ! -L .env && $(stat -c '%u:%a' .env) == 0:600 ]]
studio=/var/lib/scentory-studio
[[ ! -L $studio ]]
if [[ -e $studio ]]; then
  [[ -d $studio && $(stat -c '%u:%g:%a' "$studio") == 1001:1001:700 ]]
  [[ -z $(ls -A "$studio") ]] || { echo "Studio already contains data"; exit 1; }
fi
if grep -q SCENT_STUDIO_PASSWORD .env; then exit 1; fi
current=$(docker inspect -f '{{.Image}}' scentory-app)
tag=scent-gallery-scentory-app:latest
candidate=scentory-studio:$target
trial=scentory-studio-check-$$
backup=$(mktemp -d /root/backups/studio-XXXXXXXX)
echo "Rollback files: $backup"
cp .env docker-compose.yml "$backup/"
git show "$target:docker-compose.yml" > "$backup/new.yml"
printf 'services:\n  scentory-app:\n    environment:\n      HOSTNAME: "0.0.0.0"\n' > "$backup/listen.yml"
compose=(docker compose --project-directory "$PWD" -p scent-gallery --env-file .env)
activate(){
  docker image tag "$1" "$tag" &&
  "${compose[@]}" -f "$2" -f "$backup/listen.yml" up -d --no-deps --no-build --pull never --force-recreate scentory-app
}
probe(){
  for i in {1..25}; do
    if curl -fsS --max-time 5 https://scentory.ru/ -o /dev/null 2>/dev/null; then return 0; fi
    sleep 2
  done
  return 1
}
restore=0
cleanup(){
  rc=$?
  trap - EXIT
  docker container rm -f "$trial" >/dev/null 2>&1 || true
  if [[ $restore == 1 && $(git rev-parse HEAD) == "$old" ]]; then
    cp "$backup/.env" .env
    activate "$current" docker-compose.yml && probe && echo 'Rolled back' || echo 'URGENT: check rollback'
    exit 1
  fi
  exit "$rc"
}
trap cleanup EXIT
trap 'exit 1' INT TERM
"${compose[@]}" -f "$backup/new.yml" config --quiet
probe
base=94a3902008d4c20129ea83062348dcc4a11534f4
if git diff --quiet "$base" "$target" -- . ':!docker-compose.yml' ':!ops/install-studio.sh' ':(exclude,top,glob)*.md' &&
   [[ $(docker image inspect -f '{{.Id}}' "scentory-studio:$base" 2>/dev/null) == sha256:068ad175e0c5* ]]; then
  candidate=scentory-studio:$base
  echo "Using tested studio image"
else
  git archive "$target" | DOCKER_BUILDKIT=0 docker build --memory 2g --cpu-period 100000 --cpu-quota 140000 -t "$candidate" -
fi
docker run -d --name "$trial" --network none -e HOSTNAME=127.0.0.1 "$candidate" >/dev/null
for i in {1..20}; do
  if docker exec "$trial" node -e 'fetch("http://127.0.0.1:3000/").then(r=>process.exit(r.ok?0:1))' 2>/dev/null; then break; fi
  sleep 2
done
git show "$target:ops/check-headers.mjs" | docker exec -i "$trial" node --input-type=module
docker exec "$trial" node -e 'require("sharp");fetch("http://127.0.0.1:3000/candlescience").then(r=>process.exit(r.ok?0:1))'
/usr/local/sbin/scentory-backup.sh
/usr/local/sbin/scentory-upload.sh
verify
[[ $(docker inspect -f '{{.Image}}' scentory-app) == "$current" ]]
docker image tag "$current" "scentory-rollback:before-studio-${target:0:12}"
install -d -m 700 -o 1001 -g 1001 /var/lib/scentory-studio
pass=$(openssl rand -hex 32)
restore=1
printf '\nSCENT_STUDIO_PASSWORD=%s\n' "$pass" >> .env
unset pass
activate "$candidate" "$backup/new.yml"
probe
docker exec scentory-app node -e 'require("fs").accessSync("/data/studio",6);if(process.env.SCENT_STUDIO_PASSWORD?.length!==64)process.exit(1)'
curl -fsS --max-time 15 https://scentory.ru/admin | grep -F 'Кабинет владельца' >/dev/null
curl -fsS --max-time 15 https://scentory.ru/candlescience | grep -F 'CandleScience' >/dev/null
git merge --ff-only "$target"
restore=0
echo 'SCENTORY STUDIO OK'
