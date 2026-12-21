import { randomUUID } from "node:crypto";
import { owner } from "@/app/access";
import { db } from "@/lib/orders";
import { revalidatePath } from "next/cache";

async function post(data:FormData) {
  "use server";
  if(!await owner()) return;
  const text=String(data.get("text")||"").trim();
  if(!text || text.length>1500) return;
  await db()`insert into shop.max_notes(id,purchase,body)
    values(${String(data.get("nonce"))}::uuid,${String(data.get("purchase"))}::uuid,${text}) on conflict do nothing`;
  revalidatePath("/admin/orders");
}
export default async function Messages({id,admin}:{id:string;admin:boolean}) {
  const notes=await db()`select body,id from shop.max_notes where purchase=${id} order by created`;
  if(!admin&&!notes.length) return null;
  return <section className="sheet" id="messages"><h3>Сообщения магазина</h3>
    {notes.map(n=><p key={n.id} style={{overflowWrap:"anywhere"}}>{n.body}</p>)}
    {admin && <form action={post}>
      <input type="hidden" name="nonce" value={randomUUID()}/><input type="hidden" name="purchase" value={id}/>
      <label>Сообщение покупателю<input required name="text" maxLength={1500}/></label>
      <button>Отправить в кабинет</button>
    </form>}
  </section>;
}

export async function Failures() {
  const [row]=await db()`select count(*) as total from shop.max_events where state in ('failed','unknown') and created>now()-interval '7 days'`;
  if(!Number(row.total)) return null;
  return <p role="status">MAX · За 7 дней не подтверждена отправка сообщений — {row.total}. Проверьте очередь перед повторной отправкой.</p>;
}
