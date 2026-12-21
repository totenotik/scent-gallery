import { owner } from "@/app/access";
import { db, type Order } from "@/lib/orders";
import { redirect } from "next/navigation";
import { z } from "zod";
import Copy from "./Copy";

async function save(data:FormData){
  "use server";
  if(!await owner())redirect("/admin");
  const id=z.uuid().parse(data.get("id"));
  const v=z.coerce.number().int().parse(data.get("version"));
  const op=data.get("op");
  const sql=db();
  let ok=false;
  if(op==="im"){
    const value=String(data.get("im")||"").trim();
    if(/^[а-яёa-z0-9._/-]{0,64}$/i.test(value)){
      const rows=await sql`update shop.orders set im_number=nullif(${value},''),version=version+1 where id=${id}
        and version=${v} and tracking='' and not exists(select from shop.shipments where order_id=${id})`.catch(()=>({count:0}));
      ok=!!rows.count;
    }
  }else if(op==="pdf"){
    const f=data.get("pdf");
    const amount=String(data.get("delivery"));
    if(f instanceof File&&f.size<=5242880&&/^\d{1,7}([.,]\d{1,2})?$/.test(amount)){
      const bytes=Buffer.from(await f.arrayBuffer());
      if(bytes.subarray(0,5).toString()==="%PDF-"&&bytes.subarray(-1024).includes("%%EOF")){
        const cost=Math.round(Number(amount.replace(",","."))*100);
        const [row]=await sql`select shop.issue_pdf(${id},${v},${cost},${bytes}) as ok`;
        ok=row.ok;
      }
    }
  }else if(op==="confirm"&&data.has("verified")){
    const [row]=await sql`select shop.confirm_pdf(${id},${v},${String(data.get("amount"))}) as ok`;
    ok=row.ok;
  }
  redirect("/admin/orders?id="+id+(ok?"&saved=1":"&error=invoice"));
}

export default async function Invoice({order:o,admin,eligible}:{order:Order;admin:boolean;eligible:boolean}){
  const key=<><input type="hidden" name="id" value={o.id}/><input type="hidden" name="version" value={o.version}/></>;
  const im=o.merchant_number||o.im_number||"SCENTORY-"+o.number;
  const amount=Number(o.subtotal)+(o.delivery||0);
  const [event]=admin&&o.invoice?await db()`select state from shop.mail_queue where purchase=${o.id} and event='invoice'`:[];
  return <>
    {admin&&<form action={save} className="acform bankPanel">
      {key}<label>Номер ИМ для СДЭК<input name="im" defaultValue={im} maxLength={64} readOnly={!!o.shipment||!!o.tracking}/></label>
      <Copy value={im}/>
      {!o.shipment&&!o.tracking&&<button name="op" value="im">Сохранить номер ИМ</button>}
      <small>Трек СДЭК · {o.tracking||"Пока не присвоен"}</small>
      {o.tracking&&<Copy value={o.tracking}/>}
    </form>}
    {admin&&eligible&&<form action={save} className="acform bankPanel">
      {key}<strong>Счёт для юридического лица</strong>
      <small>PDF до 5 МБ заменяет оплату по ссылке. Проверьте сумму с доставкой. Счёт появится в кабинете и уйдёт вложением, если письма включены.</small>
      <label>Доставка по счёту, ₽<input name="delivery" type="number" step="0.01" min="0" required defaultValue={o.delivery===null?"":o.delivery/100}/></label>
      <label>Файл счёта<input type="file" name="pdf" accept="application/pdf,.pdf" required/></label>
      <button name="op" value="pdf">Сохранить и отправить счёт</button>
    </form>}
    {o.invoice&&o.status!=="cancelled"&&<section className="bankPanel">
      <a href={"/account/invoice?id="+o.id}>Скачать PDF-счёт</a>
      {admin&&<small>Почта · {event?.state==="sent"?"принято SMTP":event?.state==="queued"?"в очереди":event?.state||"отключена"}</small>}
      {admin&&!o.paid&&<form action={save} className="acform">{key}<input type="hidden" name="amount" value={amount}/>
        <label><input type="checkbox" name="verified" required/> По выписке поступило {(amount/100).toLocaleString("ru-RU")} ₽</label>
        <button name="op" value="confirm">Подтвердить полную оплату счёта</button>
      </form>}
    </section>}
  </>;
}
