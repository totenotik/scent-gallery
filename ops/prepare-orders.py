"""Run locally on Brenda as root. No site restart, payments or shipments."""
import fcntl
import getpass
import http.client
import json
import os
from pathlib import Path
import re
import stat
import subprocess
import sys
import tempfile
from urllib.parse import urlencode

ROOT = Path("/root/scent-gallery")
ENV = ROOT / ".env"
DB = ["docker", "exec", "-i", "scentory-db", "psql", "-X", "-qAt",
      "-v", "ON_ERROR_STOP=1", "-U", "scentory_user", "-d", "scentory_db"]


def require(ok, message):
    if not ok:
        raise SystemExit(message)


def api(path, body=None, token=None):
    connection = http.client.HTTPSConnection("api.cdek.ru", timeout=20)
    try:
        headers = ({"Authorization": "Bearer " + token} if token else
                   {"Content-Type": "application/x-www-form-urlencoded"})
        connection.request("POST" if body else "GET", "/v2/" + path, body, headers)
        reply = connection.getresponse()
        require(reply.status == 200, f"СДЭК HTTP {reply.status}. Настройки не изменены.")
        return json.loads(reply.read())
    finally:
        connection.close()


def check_keys(account, secret):
    data = api("oauth/token", urlencode(dict(grant_type="client_credentials",
                                            client_id=account, client_secret=secret)))
    token = data.get("access_token")
    require(token, "СДЭК не выдал токен.")
    cities = api("location/cities?" + urlencode(dict(city="Пермь", country_codes="RU")), token=token)
    codes = [c["code"] for c in cities if c["city"] == "Пермь" and c["country_code"] == "RU"]
    require(len(codes) == 1, "Не удалось определить Пермь.")
    rows = api("deliverypoints?" + urlencode(dict(city_code=codes[0], type="PVZ",
                                                is_handout="true", size=500)), token=token)
    count = sum(p.get("type") == "PVZ" and p.get("location", {}).get("city_code") == codes[0]
                and p.get("is_handout") is not False for p in rows)
    require(count > 0, "Список ПВЗ пуст.")
    print("СДЭК OK. Получено ПВЗ в Перми:", count)


def prepare():
    require(os.geteuid() == 0 and sys.stdin.isatty(), "Нужна интерактивная консоль root.")
    os.umask(0o077)
    os.chdir(ROOT)
    lock = open("/var/lib/scentory-deploy/lock", "a")
    fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    require(not Path("/var/lib/scentory-deploy/pending").exists(), "Идёт выпуск.")
    st = ENV.lstat()
    require(stat.S_ISREG(st.st_mode) and st.st_uid == 0 and stat.S_IMODE(st.st_mode) == 0o600,
            "Проверьте владельца и режим .env.")
    old = ENV.read_bytes()
    require(not re.search(rb"(?m)^\s*(?:export\s+)?CDEK_\w+\s*=", old),
            "Параметры СДЭК уже есть. Перезапись остановлена.")
    sql = Path(__file__).resolve().with_name("orders.sql").read_bytes()
    check = "select current_database(),current_user,rolsuper from pg_roles where rolname='scentory_app'"
    require(subprocess.check_output(DB + ["-c", check]).strip() == b"scentory_db|scentory_user|f",
            "Проверьте базу и роль приложения.")
    import warnings
    warnings.simplefilter("error", getpass.GetPassWarning)
    with open("/dev/tty", "r") as tty:
        import termios
        termios.tcgetattr(tty)
    account = getpass.getpass("Account / Идентификатор API СДЭК: ").strip()
    secret = getpass.getpass("Secure password / Секретный ключ API СДЭК: ").strip()
    require(all(re.fullmatch(r"[a-zA-Z0-9._~+/=-]{6,512}", v) for v in (account, secret)),
            "Проверьте формат реквизитов API.")
    check_keys(account, secret)
    print("Создаю резервную копию SCENTORY.")
    subprocess.run(["/usr/local/sbin/scentory-backup.sh"], check=True, stdout=subprocess.DEVNULL)
    subprocess.run(["/usr/local/sbin/scentory-upload.sh"], check=True, stdout=subprocess.DEVNULL)
    require(ENV.read_bytes() == old, "Конфигурация изменилась во время проверки.")
    with tempfile.NamedTemporaryFile(dir=ROOT, prefix=".env.prepare-", delete=False) as tmp:
        path = Path(tmp.name)
        try:
            tmp.write(old + b"\nCDEK_ENABLED=true\nCDEK_MODE=live\nCDEK_CREATE_ENABLED=false\nCDEK_AUTO_FROM=\n")
            tmp.write(f"CDEK_CLIENT_ID='{account}'\nCDEK_CLIENT_SECRET='{secret}'\n".encode())
            tmp.flush()
            os.fsync(tmp.fileno())
            subprocess.run(DB, input=sql, check=True)
            require(ENV.read_bytes() == old, "Конфигурация изменилась. Схема применена.")
            os.replace(path, ENV)
        finally:
            path.unlink(missing_ok=True)
    print("SCENTORY OK. Схема применена, ключи сохранены. Сайт не переключался.")


if __name__ == "__main__":
    try:
        prepare()
    except Exception as exc:
        sys.exit("Подготовка остановлена. " + type(exc).__name__ + ". Не публикуйте секреты.")
