"""Private, read-only Scentory order notifier for Brenda. Python 3.9+."""
import fcntl
import getpass
import json
import os
import re
import secrets
import sqlite3
import subprocess
import sys
import time
from decimal import Decimal
from html import escape
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import build_opener, HTTPRedirectHandler, ProxyHandler, Request
from uuid import UUID

BOT = "scentory_orders_bot"
ROOT = Path("/var/lib/scentory-telegram")
CONFIG = ROOT / "private.json"
SITE = "https://scentory.ru"
DB = "scentory-db"


def label(value):
    return escape(" ".join(str(value).split()), quote=False)


def amount(number, divisor=100):
    return format((Decimal(number) / divisor).normalize(), "f").replace(".", ",")


def pack(item):
    if item.get("ml"):
        return amount(item["ml"], 1000) + " л"
    mg = item["mg"]
    if not mg:
        return "не указана"
    return amount(mg, 1000000) + " кг" if mg >= 1000000 else amount(mg, 1000) + " г"


def messages(order):
    number = int(order["number"])
    oid = UUID(order["id"])
    title = f"<b>Заказ №{number}</b>"
    blocks = []
    for i, item in enumerate(order["items"], 1):
        link = f'{SITE}/oils/{UUID(item["product_id"])}?variant={UUID(item["variant_id"])}'
        qty, price = int(item["qty"]), int(item["price"])
        blocks.append(
            f'{i}. <a href="{link}">{label(item["name"])}</a>\n'
            f'{amount(price * qty)} ₽ ({qty} × {amount(price)} ₽) · {pack(item)}'
        )
    code = (order["pickup"] or {}).get("code")
    method = "СДЭК · пункт выдачи" if code else "Доставка по адресу"
    address = label(order["address"])
    if code and label(code) not in address:
        address = label(code) + ", " + address
    blocks.extend([
        f'<b>{method}</b>\nАдрес доставки: {label(order["city"])}, {address}\n'
        f'<b>Сумма заказа: {amount(order["subtotal"])} RUB</b>\nБез стоимости доставки',
        f'<b>Информация о покупателе</b>\nИмя: {label(order["given"])}\n'
        f'Телефон: +{label(order["phone"])}',
        f'<b>Дополнительная информация</b>\nКод заявки: <code>{oid}</code>\n'
        f'Форма: Cart · SCENTORY\n<a href="{SITE}/admin/orders?id={oid}">Открыть заказ в кабинете</a>'
    ])
    text = title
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


def api(token, method, **body):
    request = Request(f"https://api.telegram.org/bot{token}/{method}",
                      data=json.dumps(body).encode(), headers={"Content-Type": "application/json"})
    try:
        with build_opener(ProxyHandler({}), NoRedirect()).open(request, timeout=18) as response:
            result = json.load(response)
    except HTTPError as exc:
        if exc.code == 429:
            wait = json.load(exc).get("parameters", {}).get("retry_after", 60)
            raise Retry(int(wait) + 1) from None
        raise RuntimeError(f"Telegram HTTP {exc.code}") from None
    if not result.get("ok"):
        raise RuntimeError("Telegram API")
    return result["result"]


def send(cfg, text):
    return api(cfg["token"], "sendMessage", chat_id=cfg["chat"], text=text,
               parse_mode="HTML", protect_content=True, link_preview_options={"is_disabled": True})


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
        order, = query("SELECT row_to_json(o) FROM (SELECT id,number,items,subtotal,city,address,"
                       "pickup,(regexp_split_to_array(trim(name), '[[:space:]]+'))[2] AS given,phone "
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
            print("Telegram rate limit", flush=True)
        except Exception as exc:
            # Never log URLs, responses or customer data.
            print("Delivery retry", type(exc).__name__, flush=True)
            delay = min(delay * 2, 300)
        time.sleep(delay)


def bind(token):
    if not re.fullmatch(r"[0-9]+:[A-Za-z0-9_-]{25,}", token):
        sys.exit("Проверьте формат токена BotFather.")
    if api(token, "getMe")["username"].lower() != BOT:
        sys.exit("Токен принадлежит другому боту.")
    if api(token, "getWebhookInfo").get("url"):
        sys.exit("У бота уже настроен webhook. Настройки не изменены.")
    code = secrets.token_hex(12)
    print(f"Откройте https://t.me/{BOT} и отправьте ему в личный чат:\n/start {code}", flush=True)
    offset = 0
    until = time.monotonic() + 300
    while time.monotonic() < until:
        for update in api(token, "getUpdates", offset=offset, timeout=10, allowed_updates=["message"]):
            offset = update["update_id"] + 1
            msg = update.get("message", {})
            sender, chat = msg.get("from", {}), msg.get("chat", {})
            if (chat.get("type") == "private" and chat.get("id", 0) > 0
                    and sender.get("id") == chat["id"] and not sender.get("is_bot")
                    and not msg.get("forward_origin") and msg.get("text") == "/start " + code):
                return chat["id"]
    sys.exit("Код истёк. Запустите установку заново.")


UNIT = """[Unit]
Description=Scentory private order notifications
After=docker.service network-online.target
Wants=network-online.target

[Service]
Type=simple
ExecStart=/usr/bin/python3 -I /usr/local/sbin/scentory-telegram.py run
Restart=always
RestartSec=20
UMask=0077
LimitCORE=0
NoNewPrivileges=yes
PrivateTmp=yes
ProtectHome=yes
ProtectSystem=strict
ReadWritePaths=/var/lib/scentory-telegram
Environment=HOME=/var/lib/scentory-telegram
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
    token = getpass.getpass("Токен @scentory_orders_bot (ввод скрыт): ").strip()
    chat = bind(token)
    cfg = {"token": token, "chat": chat}
    check = secrets.token_hex(3)
    send(cfg, "<b>SCENTORY · проверка связи</b>\nКод подтверждения для консоли Brenda: " + check)
    if getpass.getpass("Введите код из Telegram (ввод скрыт): ").strip() != check:
        sys.exit("Код неверный. Настройки не изменены.")
    if CONFIG.exists():
        cfg["after"] = json.loads(CONFIG.read_text())["after"]
    else:
        cfg["after"] = last_number()
    write_private(Path("/usr/local/sbin/scentory-telegram.py"), Path(__file__).read_bytes(), 0o700)
    write_private(Path("/etc/systemd/system/scentory-telegram.service"), UNIT.encode(), 0o644)
    write_private(CONFIG, json.dumps(cfg).encode(), 0o600)
    subprocess.run(["systemctl", "daemon-reload"], check=True)
    subprocess.run(["systemctl", "enable", "scentory-telegram.service"], check=True)
    subprocess.run(["systemctl", "restart", "scentory-telegram.service"], check=True)
    time.sleep(3)
    subprocess.run(["systemctl", "is-active", "scentory-telegram.service"], check=True)
    print("TELEGRAM OK @" + BOT)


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
