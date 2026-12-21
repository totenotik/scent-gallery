"""Dedicated Scentory MAX worker. Credentials stay on the host outside the web root."""
import re
import json
import os
import secrets

import subprocess
import sys
import time

import ssl
import hashlib
from urllib.request import HTTPSHandler
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import build_opener, HTTPRedirectHandler, ProxyHandler, Request


API = "https://platform-api2.max.ru"
ROOT_FP = "d26d2d0231b7c39f92cc738512ba54103519e4405d68b5bd703e9788ca8ecf31"
ROOT = Path("/var/lib/scentory-max")
CONFIG = ROOT / "profile.json"
SITE = "https://scentory.ru"
DB = "scentory-db"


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


UNIT = """[Unit]
Description=Scentory profile notifications
After=docker.service network-online.target
Wants=network-online.target

[Service]
Type=simple
ExecStart=/usr/bin/python3 -I /usr/local/sbin/scentory-profile-max.py run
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


LABELS = {
    "connected":"MAX подключён. Теперь сюда будут приходить уведомления о ваших заказах и баллах.",
    "test":"Тестовое уведомление. Бот на связи, заказы и баланс не изменились.",
    "new":"Заказ оформлен", "confirmed":"Заказ подтверждён", "packing":"Собираем заказ",
    "shipped":"Заказ отправлен", "tracking":"Трек-номер доступен в кабинете",
    "paid":"Оплата получена", "payment":"Ссылка на оплату доступна в кабинете",
    "ready":"Заказ готов к выдаче", "done":"Заказ завершён", "cancelled":"Заказ отменён",
    "bonus_credit":"Начисление", "bonus_spend":"Списание", "bonus_cancel":"Возврат баллов",
    "bonus_revoke":"Отзыв начисления",
}


def sql(statement):
    # Interpolated identifiers are integers, fixed enum values or validated hex.
    cmd = ["docker", "exec", "-i", DB, "sh", "-ec",
           'exec psql -XqAtw -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"']
    result = subprocess.run(cmd, input=("SET statement_timeout='5s';"+statement).encode(),
                            capture_output=True, check=True, timeout=15)
    return [json.loads(line) for line in result.stdout.splitlines()]


def notify(token, uid, text):
    send({"token":token,"chat":uid}, text)


def incoming(token, update):
    text = ((update.get("message") or {}).get("body") or {}).get("text")
    if not isinstance(text,str):
        return
    uid = recipient(update, text)
    if not uid:
        return
    command = text.strip().lower()
    if command in ("стоп", "/stop"):
        sql(f"DELETE FROM shop.max_codes WHERE recipient={uid}; DELETE FROM shop.max_links WHERE recipient={uid}")
        notify(token,uid,"Уведомления Scentory отключены.")
    elif command in ("код","/code","/start"):
        code = secrets.token_hex(6)
        digest = hashlib.sha256(code.encode()).hexdigest()
        rows = sql(f"""INSERT INTO shop.max_codes VALUES({uid},'{digest}',now()+interval '10 minutes')
          ON CONFLICT(recipient) DO UPDATE SET digest=excluded.digest,expires=excluded.expires
          WHERE shop.max_codes.expires<=now()+interval '9 minutes 45 seconds' RETURNING 1""")
        if rows:
            notify(token,uid,f"Код Scentory для подключения MAX\n{code}\nВведите в своём профиле в течение 10 минут. Никому не передавайте код.\n{SITE}/account?tab=profile#notifications")


def message(row):
    text = "СЭ́НТОРИ · " + LABELS[row["event"]]
    if row["number"]:
        text += " · №" + str(int(row["number"]))
    if row["points"] is not None:
        text += f"\n{int(row['points']):+d} S"
    return text + "\n" + SITE + "/account?tab=" + ("bonuses" if row["points"] is not None else "orders")


def flush(token):
    batch = sql("""WITH picks AS (
      SELECT e.id,l.recipient FROM shop.max_events e JOIN shop.max_links l USING(customer)
      WHERE e.state='queued' AND l.enabled ORDER BY e.id LIMIT 15 FOR UPDATE OF e SKIP LOCKED)
      UPDATE shop.max_events e SET state='sending' FROM picks p WHERE e.id=p.id
      RETURNING json_build_object('id',e.id,'recipient',p.recipient,'number',e.number,'event',e.event,'points',e.points)""")
    for row in sorted(batch,key=lambda r:r["id"]):
        eid, uid = int(row["id"]), int(row["recipient"])
        if not sql(f"""SELECT 1 FROM shop.max_events e JOIN shop.max_links l USING(customer)
          WHERE e.id={eid} AND l.enabled AND l.recipient={uid} AND e.state='sending'"""):
            continue
        try:
            notify(token,uid,message(row))
            status = "sent"
        except Retry:
            sql(f"UPDATE shop.max_events SET state='queued' WHERE state='sending' AND id>={eid}")
            raise
        except Exception as exc:
            # Unknown delivery is never resent automatically.
            print("MAX delivery",eid,type(exc).__name__,flush=True)
            status = "unknown"
        sql(f"UPDATE shop.max_events SET state='{status}' WHERE id={eid}")


def identity(token):
    bot = api(token,"/me")
    name = str(bot.get("username") or "").lstrip("@")
    if not bot.get("is_bot") or not re.fullmatch(r"[a-zA-Z0-9_]{2,100}",name):
        sys.exit("Проверьте имя бота MAX")
    if api(token,"/subscriptions").get("subscriptions") != []:
        sys.exit("Обнаружен webhook. Нужен отдельный бот.")
    return name,int(bot["user_id"])


def run(token):
    name,bot = identity(token)
    if not sql(f"""INSERT INTO shop.max_bot(username,bot) VALUES('{name}',{bot})
      ON CONFLICT(singleton) DO UPDATE SET username=excluded.username,seen=now()
      WHERE shop.max_bot.bot=excluded.bot RETURNING 1"""):
        sys.exit("Бот изменился. Проверьте прежние привязки.")
    marker_file = ROOT/"profile.marker"
    marker = int(marker_file.read_text()) if marker_file.exists() else None
    sql("UPDATE shop.max_events SET state='unknown' WHERE state='sending'")
    while True:
        try:
            flush(token)
            path = "/updates?timeout=5&limit=100"
            if marker is not None:
                path += "&marker="+str(marker)
            page = api(token,path)
            for update in page["updates"]:
                incoming(token,update)
            if page.get("marker") is not None and marker != int(page["marker"]):
                marker = int(page["marker"])
                write_private(marker_file,str(marker).encode(),0o600)
            sql("UPDATE shop.max_bot SET seen=now(); DELETE FROM shop.max_codes WHERE expires<now()")
            time.sleep(1)
        except Exception as exc:
            print("MAX worker",type(exc).__name__,flush=True)
            time.sleep(60 if isinstance(exc,Retry) else 10)


def install(token):
    name,bot = identity(token)
    base=Path(__file__).resolve().parent
    sql((base/"schema.sql").read_text())
    if sql(f"SELECT 1 FROM shop.max_bot WHERE bot<>{bot}"):
        sys.exit("Установлен другой бот")
    write_private(Path("/usr/local/sbin/scentory-profile-max.py"),Path(__file__).read_bytes(),0o700)
    write_private(Path("/etc/systemd/system/scentory-profile-max.service"),UNIT.encode(),0o644)
    subprocess.run(["systemctl","daemon-reload"],check=True)
    subprocess.run(["systemctl","enable","scentory-profile-max.service"],check=True)
    subprocess.run(["systemctl","restart","scentory-profile-max.service"],check=True)
    for _ in range(25):
        time.sleep(1)
        if sql(f"SELECT 1 FROM shop.max_bot WHERE bot={bot} AND seen>now()-interval '30 seconds'"):
            print("MAX PROFILE OK",name)
            return
    sys.exit("Проверьте службу scentory-profile-max")


if __name__=="__main__":
    os.umask(0o077)
    try:
        token=json.loads(CONFIG.read_text())["token"]
        if sys.argv[1:]==["install"]:
            install(token)
        elif sys.argv[1:]==["run"]:
            run(token)
        else:
            sys.exit("install | run")
    except Exception as exc:
        sys.exit(str(exc) if isinstance(exc,RuntimeError) else type(exc).__name__)
