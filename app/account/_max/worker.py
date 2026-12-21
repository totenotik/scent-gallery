"""Dedicated Scentory MAX worker. Credentials stay on the host outside the web root."""
import re
from decimal import Decimal
from uuid import UUID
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
    "cancelled":"Заказ отменён",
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


def clean(value):
    return " ".join(str(value or "").split())


def money(kopecks):
    rub,frac=divmod(int(kopecks),100)
    return f"{rub:,}".replace(",", " ") + (f",{frac:02d}" if frac else "") + " ₽"


def pack(item):
    size=int(item.get("ml") or item.get("mg") or 0)
    if not size:
        return ""
    unit,scale=("л",1000) if item.get("ml") else (("кг",1000000) if size>=1000000 else ("г",1000))
    return format((Decimal(size)/scale).normalize(),"f").replace(".",",")+" "+unit


def payment(o,footer):
    bank=o.get("bank") or {}
    if not o["revision"] or o["paid"] or bank.get("state")!="open" or o["status"] in ("ready","done","cancelled"):
        return None
    url=bank.get("url") or ""
    if not re.fullmatch(r"https://(?:merch\.securepaytb\.ru|pay\.tochka\.com)/[^\s<>]+",url):
        raise ValueError("Invalid payment link")
    total=int(o["subtotal"])+int(o["delivery"])
    if bank["amount"]!=total:
        raise ValueError("Payment mismatch")
    gross=0
    lines=[]
    for item in o["items"]:
        q,price=int(item["qty"]),int(item["price"])
        gross+=q*price
        name=" · ".join(filter(None,[clean(item["name"]),pack(item)]))
        lines.append(f"• {name}\n  {q} × {money(price)} = {money(q*price)}")
    discount=gross-int(o["subtotal"])
    if discount<0:
        raise ValueError("Order mismatch")
    head="Можно оплатить\n\nМы проверили состав заказа и стоимость доставки.\n\n📦 В заказе\n"
    end=f"\n\nТовары · {money(gross)}"
    if discount:
        end+=f"\nСкидка и сэ́нтрики · −{money(discount)}"
    end+=f"\n🚚 Доставка СДЭК · {money(o['delivery'])}\nК оплате · {money(total)}\n\n💳 Перейти к оплате\n{url}"+footer
    # Keep one notification even for a long cart. Preserve the total and both links.
    while lines and len((head+"\n".join(lines)+end).encode("utf-16-le"))>7500:
        lines.pop()
    if len(lines)<len(o["items"]):
        lines.append(f"Ещё позиций в кабинете · {len(o['items'])-len(lines)}")
    return head+"\n".join(lines)+end


def message(row,o):
    event=row["event"]
    if row["number"] is None:
        return "СЭ́НТОРИ · "+LABELS[event]+f"\n{SITE}/account?tab=profile#notifications"
    if not o.get("id"):
        return None
    header=f"SCENTORY · Заказ №{int(row['number'])} · "
    footer=f"\n\nОткрыть заказ\n{SITE}/account?tab=orders&id={UUID(o['id'])}"
    track=o["track"]
    if event=="payment":
        body=payment(o,footer)
        return header+body if body else None
    if event=="paid_track":
        if not o["paid"] or not re.fullmatch("[0-9]+",track) or o["status"] in ("ready","done","cancelled"):
            return None
        text=("Оплата получена\n\n✅ Оплата подтверждена. Спасибо!\n📦 Накладная СДЭК создана."
              f"\n\nТрек СДЭК · {track}\nОтследить отправление\nhttps://www.cdek.ru/ru/tracking?order_id={track}")
    elif event=="ready" and o["status"]=="ready":
        city,address=clean(o["city"]),clean(o["address"])
        place=address if city.casefold() in address.casefold() else ", ".join(filter(None,[city,address]))
        text="Готов к выдаче\n\nВаш заказ можно забрать в пункте выдачи СДЭК."
        if place:
            text+="\n\n📍 "+place
        if re.fullmatch("[0-9]+",track):
            text+="\nТрек СДЭК · "+track
    elif event=="cancelled" and o["status"]=="cancelled":
        text=LABELS[event]
    elif event.startswith("bonus_"):
        text=LABELS[event]+f" · {int(row['points']):+d} S"
    else:
        return None
    return header+text+footer


# The CDEK credentials remain inside the application container. Only the
# registered provider UUID goes into this fixed read-only lookup.
CDEK_READ = """
const env=process.env;
if(env.CDEK_ENABLED!=='true'||env.CDEK_MODE!=='live') process.exit(2);
const call=async (path,options)=>{
 const r=await fetch('https://api.cdek.ru/v2/'+path,{...options,signal:AbortSignal.timeout(9000),redirect:'error'});
 if(!r.ok)throw Error();
 return r.json();
};
const auth=await call('oauth/token',{method:'POST',body:new URLSearchParams({
 grant_type:'client_credentials',client_id:env.CDEK_CLIENT_ID,client_secret:env.CDEK_CLIENT_SECRET})});
if(!auth.access_token)throw Error();
const {entity:e,requests}=await call('orders/'+process.argv[2],{headers:{Authorization:'Bearer '+auth.access_token}});
console.log(JSON.stringify({uuid:e.uuid,number:e.number,track:e.cdek_number,point:e.delivery_point,
 invalid:e.is_deleted||requests?.some(r=>r.state==='INVALID'||r.type==='DELETE'),
 states:e.statuses?.map(s=>s.code)}));
"""


def shipment(o):
    result = subprocess.run(["docker","exec","-i","scentory-app","node","--input-type=module",
                             "-",str(UUID(o["uuid"]))],input=CDEK_READ.encode(),
                            capture_output=True,check=True,timeout=24)
    return json.loads(result.stdout)


def matches(o, carrier):
    states=carrier.get("states") or []
    return (not carrier.get("invalid") and carrier.get("uuid")==o["uuid"]
            and carrier.get("number")==o["reference"] and str(carrier.get("track"))==o["track"]
            and o["point"] and carrier.get("point")==o["point"] and bool(states)
            and not any(s in ("INVALID","DELETED","NOT_ACCEPTED","DELIVERED","REMOVED","CANCELLED")
                        or "RETURN" in s for s in states))


def current_order(eid,uid):
    result=sql(f"""SELECT json_build_object('id',o.id,'status',o.status,'paid',o.paid,
            'track',btrim(o.tracking),'city',o.city,'address',o.address,'items',o.items,
            'subtotal',o.subtotal,'delivery',o.delivery,'bank',o.tochka,
            'revision',v.id IS NOT NULL,'confirmed',v.confirmed,'registered',v.registered,
            'uuid',v.carrier_uuid,'reference',v.merchant_number,'point',v.point)
          FROM shop.max_events e JOIN shop.max_links l USING(customer)
          LEFT JOIN shop.orders o ON o.customer=e.customer AND o.number=e.number
          LEFT JOIN shop.max_verified v ON v.id=o.id
          WHERE e.id={eid} AND l.enabled AND l.recipient={uid} AND e.state='checking'""")
    return result[0] if result else None


def flush(token):
    batch = sql("""WITH picks AS (
      SELECT e.id,l.recipient FROM shop.max_events e JOIN shop.max_links l USING(customer)
      LEFT JOIN shop.orders o ON e.number=o.number AND o.customer=e.customer
      WHERE e.state='queued' AND l.enabled AND (e.retry_at IS NULL OR e.retry_at<=now())
      AND (e.event!='paid_track' OR o.status IN ('ready','done','cancelled')
           OR (o.paid AND btrim(o.tracking) ~ '^[0-9]+$'))
      ORDER BY e.id LIMIT 15 FOR UPDATE OF e SKIP LOCKED)
      UPDATE shop.max_events e SET state='checking' FROM picks p WHERE e.id=p.id
      RETURNING json_build_object('id',e.id,'recipient',p.recipient,'number',e.number,'event',e.event,'points',e.points)""")
    for row in sorted(batch,key=lambda r:r["id"]):
        eid, uid = int(row["id"]), int(row["recipient"])
        try:
            o=current_order(eid,uid)
            body=message(row,o) if o else None
            if body and row["event"] in ("paid_track","ready"):
                if not o["confirmed"] or not o["registered"]:
                    raise ValueError("unverified")
                carrier=shipment(o)
                if not matches(o,carrier) or current_order(eid,uid)!=o:
                    raise ValueError("shipment_changed")
        except Exception as exc:
            print("MAX verification",eid,type(exc).__name__,flush=True)
            sql(f"UPDATE shop.max_events SET state='queued',retry_at=now()+interval '5 minutes' WHERE id={eid} AND state='checking'")
            continue
        if not body:
            sql(f"UPDATE shop.max_events SET state='cancelled' WHERE id={eid}")
            continue
        if not sql(f"""UPDATE shop.max_events e SET state='sending' FROM shop.max_links l
         WHERE e.id={eid} AND e.state='checking' AND l.enabled AND l.customer=e.customer
           AND l.recipient={uid} RETURNING 1"""):
            continue
        try:
            notify(token,uid,body)
            status = "sent"
        except Retry:
            sql(f"UPDATE shop.max_events SET state='queued' WHERE state='checking' OR (state='sending' AND id={eid})")
            raise
        except Exception as exc:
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
    sql("UPDATE shop.max_events SET state='unknown' WHERE state='sending'; UPDATE shop.max_events SET state='queued' WHERE state='checking'")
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
            sql("UPDATE shop.max_events SET state='queued' WHERE state='checking'")
            time.sleep(60 if isinstance(exc,Retry) else 10)


def install(token):
    name,bot = identity(token)
    base=Path(__file__).resolve().parent
    unit="scentory-profile-max.service"
    active=subprocess.run(["systemctl","is-active","--quiet",unit]).returncode==0
    if active:
        subprocess.run(["systemctl","stop",unit],check=True)
    try:
        sql((base/"schema.sql").read_text())
    except Exception:
        if active:
            subprocess.run(["systemctl","start",unit],check=True)
        raise
    if sql(f"SELECT 1 FROM shop.max_bot WHERE bot<>{bot}"):
        sys.exit("Установлен другой бот")
    write_private(Path("/usr/local/sbin/scentory-profile-max.py"),Path(__file__).read_bytes(),0o700)
    write_private(Path("/etc/systemd/system/scentory-profile-max.service"),UNIT.encode(),0o644)
    subprocess.run(["systemctl","daemon-reload"],check=True)
    subprocess.run(["systemctl","enable","scentory-profile-max.service"],check=True)
    sql("UPDATE shop.max_bot SET seen=to_timestamp(0)")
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
