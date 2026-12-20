#!/bin/bash
# Real Git, isolated remotes, fake Docker and HTTPS. Never touch production.
set -euo pipefail
python3 -I ops/test-disk.py
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
export FIXTURE=$tmp
mkdir "$tmp/bin"
sed -e 's|^guard=.*|guard=$FIXTURE/bin/guard|' -e 's|^state=.*|state=$FIXTURE/state|' -e 's|^backup=.*|backup=$FIXTURE/bin/backup|' \
  ops/deploy.sh > "$tmp/deploy"
grep -Fxq 'state=$FIXTURE/state' "$tmp/deploy"
grep -Fxq 'backup=$FIXTURE/bin/backup' "$tmp/deploy"
cat > "$tmp/bin/guard" <<'GUARD'
#!/bin/bash
echo "guard $*" >> "$FIXTURE/calls"
case "$1" in
  preflight) [[ ! -f $FIXTURE/full ]] ;;
  candidate) docker build -t "$2" - ;;
  history) ;;
  *) exit 99 ;;
esac
GUARD
cat > "$tmp/bin/docker" <<'MOCK'
#!/bin/bash
set -eu
echo "$*" >> "$FIXTURE/calls"
case "$1" in
  build) cat >/dev/null ;;
  inspect) cat "$FIXTURE/live" ;;
  image)
    case "$2" in
      tag) if [[ $4 == *:latest ]]; then echo "$3" > "$FIXTURE/tag"; fi ;;
      inspect) echo "$5" ;;
    esac ;;
  compose)
    if [[ " $* " == *' up '* ]]; then
      [[ "$*" == *'--no-deps --no-build --pull never --force-recreate scentory-app' ]]
      cp "$FIXTURE/tag" "$FIXTURE/live"
    fi ;;
  exec) [[ $2 != scentory-check-* || ! -f $FIXTURE/bad-trial ]] ;;
  run|container) ;;
  *) exit 99 ;;
esac
MOCK
printf '%s\n' '#!/bin/bash' '[[ $(cat "$FIXTURE/live") != scentory-candidate:* || ! -f $FIXTURE/bad-site ]] && echo "<main>"' > "$tmp/bin/curl"
printf '%s\n' '#!/bin/bash' 'echo backup >> "$FIXTURE/calls"' > "$tmp/bin/backup"
printf '%s\n' '#!/bin/bash' 'echo 0:600' > "$tmp/bin/stat"
printf '%s\n' '#!/bin/bash' 'exit 0' > "$tmp/bin/sleep"
chmod +x "$tmp/bin/"*
export PATH="$tmp/bin:$PATH"
cd "$tmp"
git init -q -b main source
cd source
git config user.name test
git config user.email test@example.invalid
mkdir app
echo initial > app/page.tsx
git add app
git commit -qm base
git branch deploy/verified
git clone -q . ../server
echo release > app/page.tsx
git commit -qam release
target=$(git rev-parse HEAD)
cd ../server
old=$(git rev-parse HEAD)
echo initial > "$tmp/live"
bash ../deploy
[[ ! -e $tmp/calls ]]
git -C ../source branch -f deploy/verified main
touch "$tmp/full"
if bash ../deploy; then exit 1; fi
! grep -q '^build ' "$tmp/calls" || exit 1
[[ ! -e $tmp/state/failed ]]
rm "$tmp/full"
touch "$tmp/bad-trial"
if bash ../deploy; then exit 1; fi
[[ $(cat "$tmp/live") == initial && $(git rev-parse HEAD) == "$old" ]]
rm "$tmp/bad-trial" "$tmp/state/failed"
touch "$tmp/bad-site"
if bash ../deploy; then exit 1; fi
[[ $(cat "$tmp/live") == scentory-rollback:previous && $(git rev-parse HEAD) == "$old" ]]
[[ ! -f $tmp/state/pending && $(cat "$tmp/state/failed") == "$target" ]]
rm "$tmp/bad-site"
bash ../deploy
[[ $(git rev-parse HEAD) == "$old" ]]
rm "$tmp/state/failed"
bash ../deploy
[[ $(git rev-parse HEAD) == "$target" && $(cat "$tmp/live") == "scentory-candidate:$target" ]]
grep -qx backup "$tmp/calls"
before=$(wc -l < "$tmp/calls")
bash ../deploy
[[ $(wc -l < "$tmp/calls") == "$before" ]]
git -C ../source commit --allow-empty -qm 'empty'
touch ../source/docker-compose.yml
git -C ../source add docker-compose.yml
git -C ../source commit -qm infrastructure
git -C ../source branch -f deploy/verified main
if bash ../deploy; then exit 1; fi
[[ $(git rev-parse HEAD) == "$target" && $(wc -l < "$tmp/calls") == "$before" ]]
echo 'Deployment scenarios passed'
