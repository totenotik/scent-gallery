#!/usr/bin/python3 -I
"""Scentory disk guard 2.0. Manual historical review is isolated from scheduled maintenance."""

import fcntl, json, os, re, hashlib, subprocess, sys, tempfile, time
from pathlib import Path
from contextlib import contextmanager

NAME = "scentory-disk"
PROJECT = "scent-gallery"
CONTAINER = "scentory-app"
REPO = PROJECT + "-scentory-app"
ROOT = Path("/root/scent-gallery")
BASE = Path("/var/lib") / NAME
DB = BASE / "images.json"
BIN = Path("/usr/local/sbin") / NAME
UNIT = Path("/etc/systemd/system")
STAGES = BASE / "stages.json"
MIN = 4 * 1024**3
BUILD_MIN = 6 * 1024**3
DEPLOY = Path("/var/lib/scentory-deploy")
AGE = 24 * 3600
KEEP = 3
SERVICE = f"""[Unit]
Description=Scentory disk and previous image check
After=docker.service
[Service]
Type=oneshot
ExecStart={BIN} maintain
UMask=0077
TimeoutStartSec=10min
Environment=HOME=/root
"""
TIMER = """[Unit]
Description=Scentory disk check every 15 minutes
[Timer]
OnActiveSec=2min
OnUnitActiveSec=15min
AccuracySec=30s
[Install]
WantedBy=timers.target
"""


def require(v, msg):
    if not v:
        raise RuntimeError(msg)


def output(*args):
    return subprocess.check_output(args, text=True, timeout=60).strip()


def docker(*args):
    return output("docker", *args)


def valid(x):
    return isinstance(x, str) and re.fullmatch("sha256:[0-9a-f]{64}", x)


def write(path, data, mode):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as t:
        t.write(data)
        os.fchmod(t.fileno(), mode)
        t.flush()
        os.fsync(t.fileno())
    os.replace(t.name, path)


def local():
    require(
        not os.getenv("DOCKER_HOST") and not os.getenv("DOCKER_CONTEXT"),
        "Ожидается локальный Docker без переопределений",
    )
    require(docker("context", "show") == "default", "Нужен локальный контекст default")
    d = Path(docker("info", "--format", "{{.DockerRootDir}}"))
    require(d.is_absolute() and d.is_dir(), "Не удалось проверить диск Docker")
    return d


def space(d):
    values = []
    for p in (Path("/"), d):
        s = os.statvfs(p)
        values.append((s.f_bavail * s.f_frsize, s.f_favail if s.f_files else 10**9))
    return min(v[0] for v in values), min(v[1] for v in values)


def enough(d):
    b, i = space(d)
    return b >= MIN and i >= 30000


def display(d):
    b, i = space(d)
    print(
        "Свободно %.2f ГиБ · свободных inode %d · порог новой сборки 6 ГиБ"
        % (b / 2**30, i),
        flush=True,
    )


def active():
    fmt = '{{.Image}}|{{.Config.Image}}|{{index .Config.Labels "com.docker.compose.project"}}|{{index .Config.Labels "com.docker.compose.service"}}|{{.State.Status}}|{{if .State.Health}}{{.State.Health.Status}}{{end}}'
    image, ref, project, service, status, health = docker(
        "container", "inspect", "--format", fmt, CONTAINER
    ).split("|")
    require(
        project == PROJECT
        and service == "scentory-app"
        and ref in (REPO, REPO + ":latest")
        and valid(image),
        "Не совпадает проект, сервис или имя образа Scentory. Изменений образов нет",
    )
    require(
        status == "running" and health in ("healthy", ""),
        "Scentory не запущен или не healthy. Очистка пропущена",
    )
    return image


def tagged():
    v = docker("image", "inspect", "--format", "{{.Id}}", REPO + ":latest")
    require(valid(v), "Неверный ID latest")
    return v


def dangling():
    return set(
        docker(
            "image", "ls", "--quiet", "--no-trunc", "--filter", "dangling=true"
        ).splitlines()
    )


def untagged(v):
    fmt = "{{.Id}}|{{len .RepoTags}}|{{len .RepoDigests}}"
    return docker("image", "inspect", "--format", fmt, v) == v + "|0|0"


def used():
    ids = docker("container", "ls", "-aq", "--no-trunc").splitlines()
    require(bool(ids), "Список контейнеров пуст")
    out = set()
    for i in range(0, len(ids), 80):
        a = docker(
            "container", "inspect", "--format", "{{.Image}}", *ids[i : i + 80]
        ).splitlines()
        require(
            len(a) == len(ids[i : i + 80]) and all(valid(x) for x in a),
            "Не все контейнеры проверены",
        )
        out.update(a)
    return out


def load():
    data = json.loads(DB.read_text()) if DB.exists() else {}
    require(
        isinstance(data, dict)
        and all(
            valid(k)
            and isinstance(v, dict)
            and set(v) == {"seen", "healthy"}
            and all(type(t) == int and t >= 0 for t in v.values())
            for k, v in data.items()
        ),
        "Ошибка журнала ID. Автоочистка остановлена",
    )
    return data


def save(data):
    write(DB, json.dumps(data, sort_keys=True, indent=1).encode(), 0o600)


def remember(data, image, healthy=False):
    require(valid(image), "Неизвестный образ")
    t = time.time_ns()
    rec = data.setdefault(image, dict(seen=0, healthy=0))
    rec["seen"] = t
    if healthy:
        rec["healthy"] = t


def plan(data, live, latest, refs, loose, now):
    blocked = refs | {live, latest}
    retired = [
        k for k in data if data[k]["healthy"] and k not in blocked and k in loose
    ]
    # Include the tagged predecessors. Do not retain another three untagged copies.
    prev = sorted(
        (k for k in data if k != live and data[k]["healthy"]),
        key=lambda k: data[k]["healthy"],
        reverse=True,
    )
    keep = set(prev[:KEEP])
    return sorted(
        (k for k in retired if k not in keep and now - data[k]["seen"] >= AGE * 10**9),
        key=lambda k: data[k]["seen"],
    )


def stage_type(i):
    h = docker(
        "image", "history", "--no-trunc", "--format", "{{json .CreatedBy}}", i
    ).splitlines()
    if not h:
        return ""
    label = docker(
        "image",
        "inspect",
        "--format",
        '{{index .Config.Labels "ru.scentory.stage"}}',
        i,
    )
    if label not in ("build", "ci"):
        return ""
    if label == "build" and "npm run build" in h[0]:
        return "build"
    if label == "ci" and "npm ci" in h[0]:
        return "ci"
    return ""


def read_stages():
    entries = json.loads(STAGES.read_text()) if STAGES.exists() else {}
    require(
        isinstance(entries, dict)
        and all(
            valid(i)
            and isinstance(v, list)
            and len(v) == 2
            and v[0] in ("build", "ci")
            and type(v[1]) == int
            and v[1] > 0
            for i, v in entries.items()
        ),
        "Ошибка журнала этапов",
    )
    return entries


def save_stages(data):
    write(STAGES, json.dumps(data, sort_keys=True, indent=1).encode(), 0o600)


def stage_plan(data, refs, loose, now):
    todo = []
    for category in ("ci", "build"):
        older = sorted(
            (
                i
                for i in data
                if data[i][0] == category and i not in refs and i in loose
            ),
            key=lambda i: data[i][1],
            reverse=True,
        )
        todo.extend(i for i in older[KEEP:] if now - data[i][1] >= AGE * 10**9)
    return todo


def stage_collect(do, live, latest):
    db = read_stages()
    if not db:
        return
    todo = stage_plan(db, used() | {live, latest}, dangling(), time.time_ns())
    print("Промежуточных ID в журнале", len(db), "· к очистке", len(todo))
    if not do:
        return
    for i in todo:
        require(
            active() == live and tagged() == latest, "Сменилась сборка, остановлено"
        )
        if (
            i not in dangling()
            or i in used()
            or not untagged(i)
            or stage_type(i) != db[i][0]
        ):
            continue
        docker("image", "rm", "--no-prune", i)
        del db[i]
        save_stages(db)
        print("Удалён старый этап", i[7:19], flush=True)


def build_steps(lines):
    found = {}
    step = ""
    for line in lines:
        if line.startswith("Step "):
            m = re.fullmatch(r"Step \d+/\d+ : RUN (.+)", line.strip())
            step = (
                (
                    "build"
                    if "npm run build" in line
                    else "ci" if "npm ci" in line else ""
                )
                if m
                else ""
            )
        elif "Using cache" in line:
            step = ""
        elif step:
            m = re.fullmatch(r"---> ([0-9a-f]{12,64})", line.strip())
            if m:
                found[m.group(1)] = step
                step = ""
    return found


def run_build(tag, d):
    before = set(docker("image", "ls", "--no-trunc", "-aq").splitlines())
    cmd = [
        "docker",
        "build",
        "--force-rm",
        "--memory",
        "2g",
        "--cpu-period",
        "100000",
        "--cpu-quota",
        "140000",
        "--label",
        "ru.scentory.stage=app",
        "-t",
        tag,
        "-",
    ]
    require(
        space(d)[0] >= BUILD_MIN and enough(d),
        "До сборки требуется 6 ГиБ и 30000 inode",
    )

    def echo(stream):
        for line in stream:
            print(line, end="", flush=True)
            yield line

    with subprocess.Popen(
        cmd,
        env=dict(os.environ, DOCKER_BUILDKIT="0"),
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        errors="replace",
    ) as proc:
        steps = build_steps(echo(proc.stdout))
        status = proc.wait()
    possible = dangling() - before - used()
    entries = read_stages()
    added = 0
    for prefix, kind in steps.items():
        matches = [i for i in possible if valid(i) and i[7:].startswith(prefix)]
        if (
            len(matches) == 1
            and untagged(matches[0])
            and stage_type(matches[0]) == kind
        ):
            entries[matches[0]] = [kind, time.time_ns()]
            added += 1
    if added:
        save_stages(entries)
    print("Новых подтверждённых промежуточных ID", added, "· кэш BuildKit не очищается")

    require(status == 0, "Сборка завершилась ошибкой")
    require(
        docker(
            "image",
            "inspect",
            "--format",
            '{{index .Config.Labels "ru.scentory.stage"}}',
            tag,
        )
        == "app",
        "Нет метки приложения",
    )


# Optional, manual review of the one historic group seen on brenda.
def inspect_many(keys):
    return (
        {x["Id"]: x for x in json.loads(docker("image", "inspect", *sorted(keys)))}
        if keys
        else {}
    )


def historic():
    import datetime

    current = active()
    anchor = docker(
        "container", "inspect", "--format", "{{.Image}}", "focused_elbakyan"
    )
    require(valid(anchor), "Нет исходного промежуточного образа для сверки")
    loose = dangling() - used() - set(load())
    rows = inspect_many(loose | {current, anchor})

    def layers(i):
        return rows[i]["RootFS"]["Layers"]

    def born(i):
        return datetime.datetime.fromisoformat(
            rows[i]["Created"].replace("Z", "+00:00")
        ).timestamp()

    matching = []
    for i in loose:
        x = rows[i]
        if (
            not valid(i)
            or x.get("RepoTags")
            or x.get("RepoDigests")
            or len(layers(i)) != 8
            or layers(i)[:4] != layers(current)[:4]
            or x["Config"] != rows[anchor]["Config"]
        ):
            continue
        h = [
            re.sub(r"\b(file|dir|multi):[a-f0-9]{32,64}", r"\1:HASH", s)
            for s in docker(
                "image", "history", "--no-trunc", "--format", "{{json .CreatedBy}}", i
            ).splitlines()
        ]
        if (
            not h
            or "npm run build" not in h[0]
            or "node_modules" not in " ".join(h[:8])
        ):
            continue
        if hashlib.sha256(json.dumps(h).encode()).hexdigest()[:8] != "abb314fb":
            continue
        matching.append(i)
    newest = sorted(matching, key=lambda k: (born(k), k), reverse=True)
    limit = min(time.time() - AGE, born(newest[2]) if len(newest) > 2 else 0)
    todo = [i for i in newest[3:] if born(i) < limit]
    key = hashlib.sha256(json.dumps([current, anchor, todo]).encode()).hexdigest()[:16]
    print(
        "Промежуточные npm run build · группа abb314fb · найдено",
        len(newest),
        "· оставляем",
        len(newest) - len(todo),
        "· кандидатов",
        len(todo),
    )
    print(
        "Нет меток владельца. Подтверждена конфигурация сборки, принадлежность Scentory не доказана."
    )
    for i in todo:
        print("Кандидат", i[7:19], rows[i]["Created"][:16], "UTC")
    print("Только аудит. Удаление исторических образов отключено.")
    return key, todo, current


def maintenance(d, do=False):
    live = active()
    latest = tagged()
    data = load()
    present = set(docker("image", "ls", "--no-trunc", "-aq").splitlines())
    require(live in present and latest in present, "Неполный список образов")
    data = {i: v for i, v in data.items() if i in present}
    remember(data, live, True)
    if do:
        save(data)
    loose = dangling()
    todo = plan(data, live, latest, used(), loose, time.time_ns())
    print(
        "Scentory запущен · учтено ID",
        len(data),
        "· кандидатов",
        len(todo),
        "· вне журнала без тегов",
        len(loose - set(data)),
        flush=True,
    )
    stage_collect(do, live, latest)
    if not do:
        for i in todo:
            print("Кандидат", i)
        display(d)
        return
    for v in todo:
        require(
            active() == live and tagged() == latest,
            "Во время проверки сменилась версия, остановлено",
        )
        if v not in dangling() or v in used() or not untagged(v):
            continue
        docker("image", "rm", "--no-prune", v)
        del data[v]
        save(data)
        print("Удалён старый образ Scentory", v, flush=True)
    display(d)
    require(enough(d), "Свободно менее 4 ГиБ или мало inode. Сборка заблокирована")
    if space(d)[0] < BUILD_MIN:
        print("<4>SCENTORY: менее 6 ГиБ, новые сборки запрещены", file=sys.stderr)


def preflight(d):
    require(not (DEPLOY / "pending").exists(), "Не завершён откат, проверьте pending")
    require(active() == tagged(), "Рабочий образ не совпадает с latest")
    maintenance(d, True)
    require(space(d)[0] >= BUILD_MIN, "Нужно минимум 6 ГиБ для новой сборки")


def build(d, tag):
    require(Path.cwd().resolve() == ROOT, "Запускать только из каталога SCENTORY")
    require(
        re.fullmatch(r"scentory-(candidate|orders|studio):[a-f0-9]{40}", tag),
        "Неизвестный тег",
    )
    preflight(d)
    before = space(d)[0]
    try:
        run_build(tag, d)
    finally:
        display(d)
        print(
            "Изменение свободного места %+.2f ГиБ" % ((space(d)[0] - before) / 2**30),
            flush=True,
        )
    require(enough(d), "После сборки мало места, переключение отменено")


def history():
    # Keep three distinct known-good predecessors under stable, project-only tags.
    data = load()
    live = active()
    require(live == tagged(), "Сменился текущий образ")
    available = set(docker("image", "ls", "--no-trunc", "-aq").splitlines())
    previous = sorted(
        (i for i in data if i != live and i in available and data[i]["healthy"]),
        key=lambda i: data[i]["healthy"],
        reverse=True,
    )[:KEEP]
    aliases = docker(
        "image", "ls", "--no-trunc", "--format", "{{.Tag}} {{.ID}}", "scentory-history"
    ).splitlines()
    for alias in aliases:
        name, ref = alias.split()
        require(
            not name.startswith("rollback-") or ref in data,
            "Неизвестный тег истории. Проверить вручную",
        )
    for index, image in reversed(list(enumerate(previous, 1))):
        docker("image", "tag", image, "scentory-history:rollback-" + str(index))
    remember(data, live, True)
    save(data)


def units():
    return [
        (UNIT / (NAME + ".service"), SERVICE.encode()),
        (UNIT / (NAME + ".timer"), TIMER.encode()),
    ]


def normalized(path):
    # Read as text to normalize CRLF, standalone CR and optional UTF-8 BOM.
    return path.read_text(encoding="utf-8-sig").rstrip("\n").encode("utf-8") + b"\n"


def install():
    require(Path("/run/systemd/system").is_dir(), "Для таймера нужен systemd")
    src = normalized(Path(__file__))
    require(src.startswith(b"#!/usr/bin/python3 -I\n"), "Проверьте первую строку файла")
    require(not BIN.is_symlink(), "Установленная команда является ссылкой")
    if BIN.exists():
        existing = normalized(BIN)
        require(existing == src, "Установлена другая версия " + str(BIN))
    for p, body in units():
        require(
            not p.is_symlink() and (not p.exists() or p.read_bytes() == body),
            "Другой файл уже существует: " + str(p),
        )
    write(BIN, src, 0o755)
    require(
        output(str(BIN), "--check-launch") == "scentory-disk-2.0",
        "Ошибка запуска команды",
    )
    for p, body in units():
        write(p, body, 0o644)
    subprocess.run(["systemctl", "daemon-reload"], check=True)
    subprocess.run(["systemctl", "enable", "--now", NAME + ".timer"], check=True)
    subprocess.run(["systemctl", "is-active", NAME + ".timer"], check=True)
    print("OK · таймер активен · проверка каждые 15 минут")


@contextmanager
def lock(inherited=False):
    DEPLOY.mkdir(mode=0o700, parents=True, exist_ok=True)
    path = DEPLOY / "lock"
    if inherited:
        require(
            os.path.samestat(os.fstat(9), path.stat()),
            "Нужна блокировка службы обновления",
        )
    with os.fdopen(
        os.dup(9) if inherited else os.open(path, os.O_CREAT | os.O_WRONLY, 0o600), "a"
    ) as f:
        try:
            fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            raise RuntimeError("Идёт другая проверка или сборка")
        BASE.mkdir(mode=0o700, parents=True, exist_ok=True)
        require(
            not BASE.is_symlink()
            and BASE.stat().st_uid == 0
            and not BASE.stat().st_mode & 0o077,
            "Журнал должен принадлежать root с правами 700",
        )
        require(not (DEPLOY / "pending").exists(), "Есть незавершённое переключение")
        yield


def main():
    require(os.geteuid() == 0, "Нужен root на brenda")
    os.umask(0o077)
    mode = sys.argv[1:] or ["audit"]
    d = local()
    if mode == ["--audit-old"]:
        historic()
        return
    if mode in (["audit"], ["status"]):
        maintenance(d)
        print(
            "Журналы приложения",
            docker(
                "inspect",
                "--format",
                '{{.HostConfig.LogConfig.Type}} {{index .HostConfig.LogConfig.Config "max-size"}} {{index .HostConfig.LogConfig.Config "max-file"}}',
                CONTAINER,
            ),
        )
        print(docker("system", "df"))
        if mode == ["status"]:
            subprocess.run(["systemctl", "is-active", NAME + ".timer"], check=True)
            subprocess.run(
                ["systemctl", "list-timers", NAME + ".timer", "--no-pager"], check=True
            )
        return
    inherited = mode[0] in ("preflight", "candidate", "history", "install-locked")
    with lock(inherited):
        if mode == ["install-locked"]:
            maintenance(d)
            require(active() == tagged(), "Проверьте образ приложения")
            data = load()
            remember(data, active(), True)
            save(data)
            install()
        elif mode == ["maintain"]:
            maintenance(d, True)
        elif mode == ["preflight"]:
            preflight(d)
        elif mode == ["history"]:
            history()
        elif len(mode) == 2 and mode[0] == "candidate":
            build(d, mode[1])
        else:
            raise RuntimeError("Для сборки используйте службу scentory-deploy")


if __name__ == "__main__":
    if sys.argv[1:] == ["--check-launch"]:
        print("scentory-disk-2.0")
        sys.exit(0)
    try:
        main()
    except (RuntimeError, ValueError, OSError, subprocess.SubprocessError) as e:
        print("СТОП ·", e, file=sys.stderr)
        sys.exit(1)
