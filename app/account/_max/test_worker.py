"""Offline checks. Run with python3 -IB app/account/_max/test_worker.py."""
from pathlib import Path
import runpy
import uuid

worker = runpy.run_path(str(Path(__file__).with_name("worker.py")))
render = worker["message"]
row = dict(event="payment",number=123,points=None)
url = "https://merch.securepaytb.ru/order/?uuid="+str(uuid.uuid4())
o = dict(id=str(uuid.uuid4()),revision=True,status="packing",paid=False,
         bank=dict(state="open",amount=200000,url=url),track="12345678",
         items=[dict(name="Голубая Ель",mg=50000,qty=3,price=65000)],
         subtotal=165000,delivery=35000,city="Пермь",address="Пермь, Складская, 1")
payment = render(row,o)
assert url in payment and o["id"] in payment and "−300 ₽" in payment and "2 000 ₽" in payment
assert not render(row,dict(o,paid=True))
assert not render(row,dict(o,revision=False))
assert "Спасибо" in render(dict(row,event="done"),dict(o,status="done",paid=True))
assert not render(dict(row,event="paid_track"),o)
assert "12345678" in render(dict(row,event="paid_track"),dict(o,paid=True))
assert "Складская" in render(dict(row,event="ready"),dict(o,status="ready"))
order = dict(o,uuid=str(uuid.uuid4()),point="PRM1",reference="SCENTORY-123")
carrier = dict(uuid=order["uuid"],point="PRM1",number=order["reference"],track=o["track"],states=["CREATED"])
assert worker["matches"](order,carrier)
for invalid in [dict(states=["DELETED"]),dict(track="000"),dict(uuid="other"),dict(point="other"),dict(invalid=True)]:
    assert not worker["matches"](order,dict(carrier,**invalid))
print("MAX templates and shipment checks OK")
assert not render(row,dict(o,expired=True))
assert not render(dict(row,event="ready"),dict(o,status="cancelled"))
assert not render(dict(row,event="paid_track"),dict(o,paid=True,status="ready"))
assert "Открыть сообщение" in render(dict(row,event="note_123"),o)
assert not render(dict(row,event="bonus_credit",points=10),dict(o,paid=True,status="done",active_bonus=False))
seen=[]
worker["incoming"].__globals__.update(sql=seen.append,secret=lambda:"a"*64)
start=dict(update_type="bot_started",user=dict(user_id=101,is_bot=False),payload="sc_"+"a"*48,timestamp=123)
for bad in [dict(chat_type="chat"),dict(user=dict(user_id=101,is_bot=True)),dict(payload="sc_bad")]:
    worker["incoming"]("",dict(start,**bad))
assert not seen
worker["incoming"]("",start)
assert len(seen)==1 and start["payload"] not in seen[0] and "max_receive" in seen[0]
print("MAX4 pairing checks OK")

ready_order=dict(o,status="ready")
ready_event=dict(row,event="ready")
assert "Бесплатное хранение до 28.12.2026" in render(ready_event,ready_order,{"keep_free_until":"2026-12-28T00:00:00+0500"})
assert "Бесплатное хранение" not in render(ready_event,ready_order)
print("MAX storage OK")
