"""Offline MIME and link checks, no credentials required."""
import runpy
from pathlib import Path
from uuid import uuid4

m=runpy.run_path(str(Path(__file__).with_name("mailer.py")))
url="https://merch.securepaytb.ru/order/?uuid="+str(uuid4())
order=dict(id=str(uuid4()),email="user@example.test",number=123,revision=True,customer="buyer",
           bank=dict(state="open",amount=201000,url=url),items=[dict(name="Лён <b>",mg=10000,qty=2,price=100000)],
           delivery=11000,subtotal=190000,track="123456789",city="Пермь",address="Пункт",reward=dict(earned=38),
           points=38,expires="31.10.2027",pdf="JVBERi0xLjcgJSVFT0Y=")
for event in m["TITLES"]:
    o=dict(order,event=event,paid=event in ("paid_track","ready","done","bonus_credit"),status="packing")
    msg=m["compose"](o)
    html=msg.get_body(("html",)).get_content()
    assert "отзыв" not in html.lower() and "souwers" not in html.lower()
    assert ("https://www.cdek.ru/ru/tracking?order_id=123456789" in html)==(event in ("paid_track","ready"))
    assert (url in html)==(event=="payment")
    assert bool(list(msg.iter_attachments()))==(event=="invoice")
    assert "Лён <b>" not in html
    assert msg.as_bytes()
assert not m["relevant"](dict(order,event="payment",paid=True,status="packing"))
assert not m["relevant"](dict(order,event="invoice",paid=False,status="cancelled"))
print("EMAIL templates and tracking OK")

ready=dict(order,event="ready",paid=True,status="ready",confirmed=True,registered=True)
carrier=dict(keep_free_until="2026-12-28T00:00:00+05:00",states=["READY_FOR_ISSUE"])
m["common"].update(shipment=lambda _: carrier,matches=lambda o,c: True)
verified={}
assert m["relevant"](ready,verified)
mail=m["compose"](ready,verified)
for part in ("plain","html"):
    body=mail.get_body((part,)).get_content()
    for label in ("Бесплатное хранение до 28.12.2026","Начислим за заказ 38","Открыть заказ в кабинете","−100 ₽","2 010 ₽"):
        assert label in body
    assert "можно проверить" not in body
for bad in (None,123,"2026-02-31","неизвестно"):
    assert "можно проверить по треку" in m["compose"](ready,dict(keep_free_until=bad)).get_body(("plain",)).get_content()
assert "Скидка и бонусы" not in m["compose"](dict(ready,subtotal=200000)).get_body(("plain",)).get_content()
print("EMAIL totals and storage OK")
for event in ("payment","ready","paid_track"):
    content=m["compose"](dict(order,event=event,paid=event!="payment",status="ready" if event=="ready" else "packing")).get_body(("html",)).get_content()
    assert content.index("background:#69468a") < content.index("background:#ad4e30") < content.index("Открыть заказ в кабинете")
table=m["compose"](dict(ready,items=order["items"]*2)).get_body(("html",)).get_content().split("</table>")[0]
assert table.count("<tr>")==2 and table.count("border:1px solid #e7dfe7")==5
assert table.count('align="right"')==2
assert "Итого: 2 010 ₽" in m["compose"](dict(order,event="payment",paid=False,status="packing")).get_body(("plain",)).get_content()
assert "Оплачено: 2 010 ₽" in mail.get_body(("plain",)).get_content()
