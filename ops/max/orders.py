"""Private, read-only Scentory order notifier for Brenda. Python 3.9+."""
import fcntl
import getpass
import json
import os
import secrets
import sqlite3
import subprocess
import sys
import time
from decimal import Decimal
import ssl
import hashlib
from urllib.request import HTTPSHandler
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import build_opener, HTTPRedirectHandler, ProxyHandler, Request
from uuid import UUID

API = "https://platform-api2.max.ru"
ROOT_FP = "d26d2d0231b7c39f92cc738512ba54103519e4405d68b5bd703e9788ca8ecf31"
ROOT = Path("/var/lib/scentory-max")
CONFIG = ROOT / "private.json"
SITE = "https://scentory.ru"
DB = "scentory-db"


def label(value):
    return " ".join(str(value).split())


def amount(number, divisor=100):
    return format((Decimal(number) / divisor).normalize(), "f").replace(".", ",")


def pack(item):
    if item.get("ml"):
        return amount(item["ml"], 1000) + " л"
    mg = item["mg"]
    if not mg:
        return "не указана"
    return amount(mg, 1000000) + " кг" if mg >= 1000000 else amount(mg, 1000) + " г"


def money(value):
    rubles, change = divmod(int(value), 100)
    return f"{rubles:,}".replace(",", " ") + f",{change:02d} ₽"


def messages(order):
    number = int(order["number"])
    title = f"Заказ оформлен · №{number}"
    text = title + "\nЗаказ получен магазином."
    if order["status"] == "new":
        text += " Ожидает обработки."
    text += "\n\n📦 Состав заказа"
    total = 0
    blocks = []
    for item in order["items"]:
        qty, price = int(item["qty"]), int(item["price"])
        total += qty * price
        blocks.append(f"• {label(item['name'])}\n{qty} шт. × {money(price)} = {money(qty * price)}"
                      f" · Объём (вес): {pack(item)}")
    subtotal = int(order["subtotal"])
    summary = f"Товары: {money(total)}"
    if total > subtotal:
        summary += f"\nСкидка / бонус: −{money(total - subtotal)}"
    delivery = order["delivery"]
    summary += "\n\n🚚 Доставка: " + ("Уточняется" if delivery is None else money(delivery))
    summary += f"\nСумма без доставки: {money(subtotal)}"
    if delivery is not None:
        summary += f"\nС доставкой: {money(subtotal + int(delivery))}"
    blocks.append(summary + f"\nГород: {label(order['city'])}\n\nИмя: {label(order['given'] or '—')}"
                  f"\nТелефон: +{str(order['phone']).lstrip('+')}"
                  f"\n{SITE}/admin/orders?id={UUID(order['id'])}")
    for block in blocks:
        if len((text + block).encode("utf-16-le")) > 7600:
            yield text
            text = title + " · продолжение"
        text += "\n\n" + block
    yield text


def query(statement):
    # No credentials on the host command line. All input variables are integers.
    cmd = ["docker", "exec", "-i", DB, "sh", "-ec",
           'exec psql -XqAtw -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"']
    sql = "BEGIN READ ONLY; SET LOCAL ROLE scentory_app; SET LOCAL statement_timeout='5s'; " + statement + "; COMMIT;"
    result = subprocess.run(cmd, input=sql.encode(), capture_output=True, check=True, timeout=12)
    return [json.loads(line) for line in result.stdout.splitlines()]


def last_number():
    return int(query("SELECT coalesce(max(number),0) FROM shop.orders")[0])


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


class Retry(Exception):
    pass


def connection():
    pem = (ROOT / "root.pem").read_text()
    der = ssl.PEM_cert_to_DER_cert(pem)
    if hashlib.sha256(der).hexdigest() != ROOT_FP:
        sys.exit("Проверьте сертификат MAX.")
    ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
    ctx.load_verify_locations(cadata=ssl.DER_cert_to_PEM_cert(der))
    return build_opener(ProxyHandler({}), NoRedirect(), HTTPSHandler(context=ctx))


def api(token, path, body=None):
    req = Request(API + path, data=json.dumps(body).encode() if body is not None else None,
                  headers={"Content-Type": "application/json", "Authorization": token})
    try:
        with connection().open(req, timeout=22) as response:
            return json.load(response)
    except HTTPError as exc:
        if exc.code == 429:
            raise Retry(60) from None
        raise RuntimeError(f"MAX HTTP {exc.code}") from None


def send(cfg, text):
    result = api(cfg["token"], "/messages?user_id=" + str(int(cfg["chat"])) + "&disable_link_preview=true",
                 {"text": text})
    if not result.get("message"):
        raise RuntimeError("Нет подтверждения MAX")


def process(cfg, state, reconcile=False):
    first = int(cfg["after"])
    high = state.execute("SELECT max(number) FROM sent").fetchone()[0] or first
    # Revisit out-of-order commits. A periodic full pass catches long transactions.
    start = first if reconcile else max(first, high - 100)
    numbers = query(f"SELECT number FROM shop.orders WHERE number > {start} ORDER BY number")
    for number in numbers:
        number = int(number)
        row = state.execute("SELECT parts,done FROM sent WHERE number=?", (number,)).fetchone()
        if row and row[1]:
            continue
        order, = query("SELECT row_to_json(o) FROM (SELECT id,number,items,subtotal,city,status,delivery,"
                       "(regexp_split_to_array(trim(name), '[[:space:]]+'))[2] AS given,phone "
                       f"FROM shop.orders WHERE number={number}) o")
        chunks = list(messages(order))
        for index, text in enumerate(chunks, 1):
            if row and index <= row[0]:
                continue
            send(cfg, text)
            with state:
                state.execute("INSERT OR REPLACE INTO sent VALUES (?,?,?)",
                              (number, index, index == len(chunks)))
            time.sleep(1.1)
        print("DELIVERED", number, flush=True)


def run():
    lock = (ROOT / "lock").open("a")
    fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    cfg = json.loads(CONFIG.read_text())
    state = sqlite3.connect(ROOT / "progress.sqlite")
    state.execute("CREATE TABLE IF NOT EXISTS sent(number INTEGER PRIMARY KEY, parts INTEGER, done INTEGER)")
    scan, delay = 0, 15
    while True:
        try:
            full = time.monotonic() >= scan
            process(cfg, state, full)
            if full:
                scan = time.monotonic() + 3600
            delay = 15
        except Retry as exc:
            delay = max(15, exc.args[0])
            print("MAX rate limit", flush=True)
        except Exception as exc:
            # Never log URLs, responses or customer data.
            print("Delivery retry", type(exc).__name__, flush=True)
            delay = min(delay * 2, 300)
        time.sleep(delay)


def recipient(update, code):
    if update.get("update_type") != "message_created":
        return None
    msg = update.get("message") or {}
    sender = msg.get("sender") or {}
    uid = sender.get("user_id")
    if ((msg.get("recipient") or {}).get("chat_type") == "dialog"
            and not msg.get("link") and not sender.get("is_bot")
            and type(uid) is int and uid > 0
            and (msg.get("body") or {}).get("text") == code):
        return uid
    return None


def bind(token):
    bot = api(token, "/me")
    if not bot.get("is_bot"):
        sys.exit("Нужен токен бота MAX.")
    if api(token, "/subscriptions")["subscriptions"]:
        sys.exit("У бота есть webhook. Используйте отдельного бота.")
    code = secrets.token_hex(12)
    print("Бот MAX:", bot.get("username") or bot["user_id"])
    print("Нажмите Начать в личном чате с этим ботом и отправьте ему код:", code, flush=True)
    marker = None
    until = time.monotonic() + 300
    while time.monotonic() < until:
        path = "/updates?timeout=10"
        if marker is not None:
            path += "&marker=" + str(int(marker))
        page = api(token, path)
        for update in page["updates"]:
            uid = recipient(update, code)
            if uid:
                return uid
        marker = page.get("marker")
        time.sleep(1)
    sys.exit("Код истёк. Запустите установку заново.")


UNIT = """[Unit]
Description=Scentory private order notifications
After=docker.service network-online.target
Wants=network-online.target

[Service]
Type=simple
ExecStart=/usr/bin/python3 -I /usr/local/sbin/scentory-max.py run
Restart=always
RestartSec=20
UMask=0077
LimitCORE=0
NoNewPrivileges=yes
PrivateTmp=yes
ProtectHome=yes
ProtectSystem=strict
ReadWritePaths=/var/lib/scentory-max
Environment=HOME=/var/lib/scentory-max
RestrictAddressFamilies=AF_UNIX AF_INET AF_INET6
CapabilityBoundingSet=

[Install]
WantedBy=multi-user.target
"""


def write_private(path, data, mode):
    tmp = path.with_name(path.name + "." + secrets.token_hex(8))
    with tmp.open("xb") as file:
        file.write(data)
        file.flush()
        os.fsync(file.fileno())
    tmp.chmod(mode)
    tmp.replace(path)


def install():
    if os.geteuid() != 0 or not sys.stdin.isatty():
        sys.exit("Нужна интерактивная консоль root.")
    os.umask(0o077)
    ROOT.mkdir(mode=0o700, exist_ok=True)
    if ROOT.is_symlink() or ROOT.stat().st_uid or ROOT.stat().st_mode & 0o077:
        sys.exit("Проверьте права на каталог службы.")
    lock = (ROOT / "setup.lock").open("a")
    fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    last_number()
    connection()
    if input("Передавать в MAX имя, телефон, город и состав новых заказов? Введите ДА: ") != "ДА":
        sys.exit("Установка отменена.")
    token = getpass.getpass("Токен бота MAX (ввод скрыт): ").strip()
    chat = bind(token)
    cfg = {"token": token, "chat": chat}
    check = secrets.token_hex(3)
    send(cfg, "SCENTORY · проверка связи\nКод подтверждения для консоли Brenda: " + check)
    if getpass.getpass("Введите код из MAX (ввод скрыт): ").strip() != check:
        sys.exit("Код неверный. Настройки не изменены.")
    if CONFIG.exists():
        cfg["after"] = json.loads(CONFIG.read_text())["after"]
    else:
        cfg["after"] = last_number()
    write_private(Path("/usr/local/sbin/scentory-max.py"), Path(__file__).read_bytes(), 0o700)
    write_private(Path("/etc/systemd/system/scentory-max.service"), UNIT.encode(), 0o644)
    write_private(CONFIG, json.dumps(cfg).encode(), 0o600)
    subprocess.run(["systemctl", "daemon-reload"], check=True)
    subprocess.run(["systemctl", "enable", "scentory-max.service"], check=True)
    subprocess.run(["systemctl", "restart", "scentory-max.service"], check=True)
    time.sleep(3)
    subprocess.run(["systemctl", "is-active", "scentory-max.service"], check=True)
    print("MAX OK")


if __name__ == "__main__":
    try:
        if sys.argv[1:] == ["install"]:
            install()
        elif sys.argv[1:] == ["run"]:
            run()
        else:
            sys.exit("install | run")
    except Exception as exc:
        # Never print token-bearing request URLs or subprocess output.
        sys.exit("Ошибка: " + (str(exc) if type(exc) is RuntimeError else type(exc).__name__))
