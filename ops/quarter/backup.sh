#!/bin/bash
set -euo pipefail
umask 077
mode=${1:-auto}
if [[ $mode == auto && $(date -u +%H%M) == 0105 ]]; then mode=cloud; fi
dir=/root/backups/scentory-quarter
src=/var/lib/scentory-studio
exec 9>/run/scentory-quarter.lock
flock -w 60 9
[[ -s $src/catalog.json && ! -L $dir ]]
install -d -m700 "$dir"
cd "$dir"
if (( $(df -B1 --output=avail . | tail -1) < 6710886400 )); then
  echo 'STOP: free space below 6.25 GiB'
  exit 1
fi
tmp=$(mktemp .tmp.XXXXXXXX)
trap 'rm -f -- "$tmp"' EXIT
file="sc-$(date -u +%Y%m%dT%H%M%SZ)-${tmp##*.}.tar.age"
hash=$(sha256sum "$src/catalog.json")
(
ulimit -f 32768
python3 -I - "$src" <<'PY' | /opt/scentory/age/age -R /opt/scentory/recipient.txt >"$tmp"
import io,json,sys,tarfile,pathlib,subprocess,resource
resource.setrlimit(resource.RLIMIT_AS,(192<<20,192<<20))
root=pathlib.Path(sys.argv[1])
json.loads((root/'catalog.json').read_bytes())
dump=subprocess.check_output(['docker','exec','scentory-db','sh','-ec',
'exec pg_dump -w -Fc -U "$POSTGRES_USER" -d "$POSTGRES_DB"'])
subprocess.run(['docker','exec','-i','scentory-db','pg_restore','-l'],
input=dump,check=True,stdout=subprocess.DEVNULL)
def regular(f):
    if not (f.isfile() or f.isdir()): raise ValueError('Unsafe file')
    return f
with tarfile.open(fileobj=sys.stdout.buffer,mode='w|') as t:
    info=tarfile.TarInfo('database.dump')
    info.size=len(dump)
    info.mode=0o600
    t.addfile(info,io.BytesIO(dump))
    t.add(root,'scentory-studio',filter=regular)
PY
)
[[ -s $tmp && $(sha256sum "$src/catalog.json") == "$hash" ]]
mv -T "$tmp" "$file"
echo "LOCAL OK $file"
python3 -I - "$file" <<'PY'
import pathlib,re,time,sys
files=[p for p in pathlib.Path('.').iterdir() if re.fullmatch(r'sc-\d{8}T\d{6}Z-[a-zA-Z0-9]{8}\.tar\.age',p.name) and not p.is_symlink() and p.is_file()]
files.sort(key=lambda p:(p.name==sys.argv[1],p.stat().st_mtime),reverse=True)
n=0
for i,p in enumerate(files):
    s=p.stat()
    n+=s.st_blocks*512
    if i and (i>=96 or time.time()-s.st_mtime>=86400 or n>512*1024**2):
        p.unlink()
PY
if [[ $mode == cloud ]]; then
  rclone --config /opt/scentory/rclone.conf copyto "$file" "scentory:scentory-backups/daily/studio/$file" --no-check-dest --s3-no-check-bucket --s3-no-head --s3-upload-cutoff 64M --retries 2
  echo "UPLOAD OK $file"
fi
