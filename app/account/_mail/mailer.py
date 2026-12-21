"""Transactional email. Run as a single systemd service, independent from MAX."""
import base64
import getpass
import json
import os
import re
import runpy
import smtplib
import ssl
import sys
import time
from email.message import EmailMessage
from email.utils import formatdate
from html import escape
from pathlib import Path
from uuid import UUID,uuid4

BASE=Path(__file__).resolve().parent
ROOT=Path("/var/lib/scentory-mail")
CONFIG=ROOT/"private.json"
common=runpy.run_path(str(BASE.parent/"_max/worker.py"))
sql,money,pack=common["sql"],common["money"],common["pack"]
SITE="https://scentory.ru"
SENDER="orders@scentory.ru"
TITLES={
 "payment":("Заказ готов к оплате","Проверьте состав и итоговую сумму. После оплаты мы подготовим посылку к отправке."),
 "invoice":("Счёт на оплату","Счёт для юридического лица во вложении. Оплатите заказ по реквизитам из PDF."),
 "paid_track":("Оплата получена","Спасибо! Мы оформили накладную СДЭК. Движение посылки появится после передачи перевозчику."),
 "ready":("Заказ готов к выдаче","Заберите посылку в пункте выдачи СДЭК. Срок хранения можно проверить по треку."),
 "done":("Спасибо за покупку!","Получение подтверждено. Пусть новые ароматы вдохновят вас на творчество."),
 "cancelled":("Заказ отменён","Если остались вопросы, ответьте на это письмо и укажите номер заказа."),
 "bonus_credit":("Сэ́нтрики доступны","Баллы за покупку уже можно использовать. 1 сэ́нтрик = 1 ₽."),
 "test":("Почта подключена","Тестовое письмо SCENTORY. Заказы и баланс не изменились.")}
def compose(o,carrier=None):
    kind=o["event"]
    title,lead=TITLES[kind]
    until=common["storage_date"](carrier) if kind=="ready" else ""
    if until:
        lead="Заберите посылку в пункте выдачи СДЭК."
    n=int(o.get("number",0))
    sub=f"Заказ №{n}" if n else "Уведомления"
    msg=EmailMessage()
    msg["From"]=f"SCENTORY <{SENDER}>"
    msg["Reply-To"]="totenot@yandex.ru"
    msg["To"]=o["email"]
    msg["Subject"]=f"SCENTORY · {sub} · {title}"
    msg["Date"]=formatdate(localtime=False)
    msg["Message-ID"]=f"<{o.get('id',uuid4())}.{kind}@scentory.ru>"
    plain=[title,lead]
    html=[f'''<html lang="ru"><body style="margin:0;background:#f7f5f0;color:#302637;font:16px/1.5 Arial,sans-serif">
    <div style="max-width:570px;margin:24px auto;background:#fff;border:1px solid #e7dcd1;border-radius:20px;padding:24px">
    <div style="border-bottom:1px solid #e7dcd1;padding-bottom:18px"><b style="letter-spacing:4px;font-size:21px">SCENTORY</b>
    <div style="color:#a3482c;font-size:14px">{sub}</div></div>
    <h1 style="font-size:25px;line-height:1.2">{title}</h1><p>{lead}</p>''']
    def line(value):
        plain.append(value)
        html.append('<p style="padding:8px 12px;background:#f7f4f8;border-radius:9px;font-size:14px">'+escape(value)+'</p>')
    def button(label,url,*,account=False):
        color="#ad4e30" if account else "#69468a"
        plain.append(label+" "+url)
        html.append(f'<p><a style="display:inline-block;background:{color};border-radius:8px;padding:9px 14px;font-size:14px;line-height:20px;text-decoration:none;color:white;font-weight:bold" href="{escape(url)}">{label}</a></p>')
    if kind=="bonus_credit":
        line(f"+{int(o['points'])} сэ́нтриков · срок действия до {o['expires']}")
        line("Можно оплатить до 30% стоимости товаров. После списания — от 1 200 ₽ без доставки.")
        button("Открыть бонусы",SITE+"/account?tab=bonuses")
    elif n:
        if kind in ("paid_track","ready"):
            track=o["track"]
            if not re.fullmatch("[0-9]+",track):
                raise ValueError()
            if until:
                line("Бесплатное хранение до "+until)
            line("Трек СДЭК · "+track)
            button("Отследить посылку","https://www.cdek.ru/ru/tracking?order_id="+track)
            line("Пункт выдачи · "+o["city"]+", "+o["address"])
        total=int(o["subtotal"])+int(o["delivery"] or 0)
        if kind in ("payment","invoice"):
            line("К оплате · "+money(total))
            if kind=="payment":
                if not common["payment"](o,""):
                    raise ValueError()
                button("Оплатить заказ",o["bank"]["url"])
        html.append('<h2 style="font-size:18px">Состав заказа</h2><table style="width:100%;font-size:14px;line-height:1.45;border-collapse:collapse;border:1px solid #e7dfe7" cellpadding="0" cellspacing="0">')
        def item(name,quantity,value):
            plain.append(name+" · "+quantity+" · "+value)
            cell="padding:10px;border:1px solid #e7dfe7;vertical-align:middle"
            html.append(f'<tr><td style="{cell};overflow-wrap:anywhere">{escape(name)} <span style="display:block;color:#635869;font-size:13px;margin-top:3px">{escape(quantity)}</span></td>'
                        f'<td align="right" style="{cell};width:1%;white-space:nowrap">{escape(value)}</td></tr>')
        gross=0
        for i in o["items"]:
            v=int(i["price"])*int(i["qty"])
            gross+=v
            item(i["name"],f"{pack(i)} × {i['qty']} шт.",money(v))
        html.append('</table>')
        badge=('<span style="display:inline-block;width:18px;height:18px;line-height:18px;'
               'text-align:center;vertical-align:middle;border-radius:50%;background:#302637;'
               'color:#ffda8b;font-size:13px;font-weight:bold;font-style:italic">S</span>')
        html.append('<table cellpadding="0" cellspacing="0" style="width:100%;margin:16px 0 12px;'
                    'border:1px solid #e8e1eb;border-radius:12px;background:#faf9fb;font-size:14px">')
        def summary(label,value,*,symbol=False,final=False):
            plain.append(label+(" S" if symbol else "")+(" " if label.endswith(":") else " · ")+value)
            style="padding:8px 12px"
            if final:
                style+=";background:#eee8f5;color:#482f61;font-size:16px;font-weight:bold"
            left=";border-radius:0 0 0 11px" if final else ""
            right=";border-radius:0 0 11px 0" if final else ""
            html.append(f'<tr><td style="{style}{left}">{label}{"&nbsp;"+badge if symbol else ""}</td>'
                        f'<td align="right" style="{style}{right};white-space:nowrap">{escape(value)}</td></tr>')
        summary("Товары",money(gross))
        discount=gross-int(o["subtotal"])
        if discount>0:
            summary("Скидка и бонусы","−"+money(discount),symbol=True)
        summary("Доставка",money(o["delivery"]) if o["delivery"] is not None else "Уточняется")
        summary("Оплачено:" if o["paid"] and kind!="cancelled" else "Итого:",money(total),final=True)
        html.append("</table>")
        earned=(o.get("reward") or {}).get("earned")
        if earned and kind!="cancelled":
            credit=f"Начислим за заказ {int(earned)}"
            plain.append(credit+" S")
            html.append(f'<p style="font-size:14px;margin:12px 0;color:#583771"><b>{credit}</b>&nbsp;{badge}</p>')
        if o.get("customer"):
            button("Открыть заказ в кабинете",SITE+"/account?tab=orders&id="+str(UUID(o["id"])),account=True)
        if kind=="invoice":
            pdf=base64.b64decode(o["pdf"])
            if not pdf.startswith(b"%PDF-") or len(pdf)>5242880:
                raise ValueError()
    if o.get("customer"):
        link=SITE+"/account?tab=profile#notifications"
        html.append(f'<a href="{link}" style="color:#69468a;font-size:13px">Настройки уведомлений</a>')
        plain.append("Настройки уведомлений "+link)
    html.append('<p style="color:#756975;font-size:13px">С заботой, команда SCENTORY</p></div></body></html>')
    msg.set_content("\n\n".join(plain))
    msg.add_alternative("".join(html),subtype="html")
    if kind=="invoice":
        msg.add_attachment(pdf,maintype="application",subtype="pdf",filename=f"SCENTORY-{n}.pdf")
    return msg


def load(eid):
    rows=sql(f"""SELECT json_build_object('id',o.id,'number',o.number,'event',e.event,'customer',o.customer,'email',o.email,
        'items',o.items,'paid',o.paid,'status',o.status,'city',o.city,'address',o.address,'reward',o.reward,
        'subtotal',o.subtotal,'delivery',o.delivery,'bank',o.tochka,'track',btrim(o.tracking),
        'revision',v.id IS NOT NULL,'confirmed',v.confirmed,'registered',v.registered,
        'uuid',v.carrier_uuid,'reference',v.merchant_number,'point',v.point,'expired',e.created<=now()-interval '5 days',
        'pdf',CASE WHEN e.event='invoice' THEN encode(i.pdf,'base64') END,
        'points',r.points,'expires',to_char(r.expires AT TIME ZONE 'Europe/Moscow','DD.MM.YYYY'))
      FROM shop.mail_queue e JOIN shop.orders o ON o.id=e.purchase
      LEFT JOIN shop.channels c ON c.customer=o.customer
      LEFT JOIN shop.max_verified v ON v.id=o.id
      LEFT JOIN shop.invoices i ON i.purchase=o.id
      LEFT JOIN shop.reward_lots r ON r.source=o.id AND r.customer=o.customer AND r.revoked IS NULL
        AND r.remaining>0 AND r.starts<=now() AND r.expires>now()
      WHERE e.id={int(eid)} AND e.state='checking' AND o.email=e.address AND o.customer IS NOT DISTINCT FROM e.customer
        AND coalesce(c.email_enabled,true) AND coalesce((o.reward->>'mail')::boolean,true)""")
    return rows[0] if rows else None


def relevant(o,verified=None):
    if not o:
        return False
    kind=o["event"]
    if o["status"]=="cancelled" or kind=="cancelled":
        return kind==o["status"]
    if kind=="invoice":
        return o["revision"] and not o["paid"] and o["pdf"] and o["status"] not in ("ready","done")
    if kind=="payment":
        return common["payment"](o,"")
    if kind=="bonus_credit":
        return o["paid"] and o["status"]=="done" and o["points"]
    if kind=="done":
        return o["paid"] and o["status"]=="done"
    if kind not in ("paid_track","ready") or o["status"]=="done" or (o["status"]=="ready")!=(kind=="ready"):
        return False
    if not o["confirmed"] or not o["registered"]:
        raise ValueError()
    carrier=common["shipment"](o)
    if not common["matches"](o,carrier) or (kind=="ready" and "READY_FOR_ISSUE" not in carrier["states"]):
        raise ValueError()
    if verified is not None:
        verified.update(carrier)
    return True


def connect(cfg):
    smtp=smtplib.SMTP_SSL("smtp.mail.selcloud.ru",1127,context=ssl.create_default_context(),timeout=20)
    smtp.login(cfg["user"],cfg["password"])
    return smtp


def process(eid,cfg):
    smtp=None
    state="checking"
    try:
        o=load(eid)
        verified={}
        if not relevant(o,verified):
            state="cancelled"
            return
        msg=compose(o,verified)
        smtp=connect(cfg)
        if load(eid)!=o:
            return
        if not sql(f"UPDATE shop.mail_queue SET state='sending',attempts=attempts+1 WHERE id={eid} AND state='checking' RETURNING 1"):
            return
        state="unknown"
        try:
            smtp.send_message(msg)
            state="sent"
        except smtplib.SMTPRecipientsRefused as exc:
            state="retry" if all(400<=n<500 for n,_ in exc.recipients.values()) else "failed"
        except smtplib.SMTPResponseException as exc:
            state="retry" if 400<=exc.smtp_code<500 else "failed"
    except Exception as e:
        print("MAIL",eid,type(e).__name__,flush=True)
    finally:
        if smtp:
            smtp.close()
        if state=="checking":
            sql(f"UPDATE shop.mail_queue SET state='queued',retry_at=now()+interval '2 minutes' WHERE id={eid} AND state='checking'")
        else:
            sql(f"""UPDATE shop.mail_queue SET state=CASE WHEN '{state}'='retry' THEN
              CASE WHEN attempts<5 THEN 'queued' ELSE 'failed' END ELSE '{state}' END,
              retry_at=now()+interval '1 minute'*power(2,attempts-1)
              WHERE id={eid} AND state IN ('sending','checking')""")


def tick(cfg):
    sql("INSERT INTO shop.mail_health VALUES(true,now()) ON CONFLICT(singleton) DO UPDATE SET seen=now()")
    rows=sql("""WITH pick AS (SELECT e.id FROM shop.mail_queue e JOIN shop.orders o ON e.purchase=o.id
      WHERE e.state='queued' AND e.retry_at<=now() AND
      (e.event!='paid_track' OR o.status IN ('ready','done','cancelled') OR (o.paid AND btrim(o.tracking)~'^[0-9]+$'))
      ORDER BY e.id LIMIT 1 FOR UPDATE OF e SKIP LOCKED)
      UPDATE shop.mail_queue e SET state='checking' FROM pick WHERE e.id=pick.id RETURNING e.id""")
    if rows:
        process(int(rows[0]),cfg)


if __name__=="__main__":
    os.umask(0o077)
    try:
        if sys.argv[1:]==["setup"]:
            cfg=dict(user=getpass.getpass("SMTP login (скрыт): ").strip(),password=getpass.getpass("SMTP пароль (скрыт): "))
            with connect(cfg) as smtp:
                smtp.send_message(compose(dict(event="test",email="totenot@yandex.ru")))
            common["write_private"](CONFIG,json.dumps(cfg).encode(),0o600)
            print("SMTP TEST ACCEPTED")
        elif sys.argv[1:]==["run"]:
            cfg=json.loads(CONFIG.read_text()) if CONFIG.exists() else None
            sql("UPDATE shop.mail_queue SET state='unknown' WHERE state='sending'; UPDATE shop.mail_queue SET state='queued' WHERE state='checking'")
            next_check=0
            while True:
                if time.monotonic()>=next_check:
                    sql("DO $$ BEGIN PERFORM shop.invoice_rewards(); END $$")
                    next_check=time.monotonic()+300
                if cfg:
                    tick(cfg)
                time.sleep(10)
    except Exception as e:
        sys.exit(type(e).__name__+" "+str(getattr(e,"smtp_code","")))
