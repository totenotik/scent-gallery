
import Channels from "@/components/Channels";
import {settings} from "../_mail/settings";
import { redirect } from "next/navigation";
import { customer, db } from "@/lib/orders";

const feedback = {
  off:"MAX отключён.",
  limited:"Слишком много попыток. Попробуйте через 10 минут.",
  paused:"Отправка приостановлена.",
  enabled:"Уведомления включены.",
  invalid:"Попробуйте подключить MAX заново.",
  conflict:"Чат или профиль уже подключён. Сначала отключите прежнюю привязку.",
  linked:"MAX подключён. Проверьте приветственное сообщение.",
  offline:"Нет связи с ботом. Попробуйте позже.",
};
async function unlink() {
  "use server";
  const user = await customer();
  if (!user) redirect("/account");
  const [row]=await db()`select shop.max_setting(${user.id},'unlink','') as result`;
  redirect("/account?tab=profile&notice=" + row.result + "#notifications");
}

export default async function Notifications({id, notice}:{id:string;notice:unknown}) {
  const sql=db();
  const [state] = await sql`select (select json_agg(h) from (select event, number, created from shop.max_events
      where customer=${id} and state='sent' and event<>'test' order by id desc limit 20) h) as history, seen>now()-interval '2 minutes' as online
    from shop.max_bot`.catch(()=>[]);
  const initial = await settings();
  const message = typeof notice==="string" && Object.hasOwn(feedback,notice) ? feedback[notice as keyof typeof feedback] : "";
  return <section className="sheet notices" id="notifications">
    <h2>Как получать уведомления</h2>
    <Channels mode="profile" initial={initial}>
      <form action={unlink}><button className="secondary">Отвязать чат MAX</button></form>
    </Channels>
    {message && <p role="status">{message}</p>}
    {!state?.online && <p>Бот временно недоступен. Заказы и баллы можно посмотреть в кабинете.</p>}
    {initial.max != null && <p>Ссылка на оплату, подтверждение оплаты с треком СДЭК, готовность к выдаче и завершение заказа.</p>}
    <History events={state?.history || []}/>
  </section>;
}

function History({events}:{events:{event:string;number:number|null;created:string}[]}) {
  if (!events.length) return null;
  const titles:Record<string,string> = {connected:"MAX подключён",payment:"Можно оплатить",
    paid_track:"Оплата и трек СДЭК",ready:"Готов к выдаче",done:"Заказ завершён",cancelled:"Заказ отменён",
    bonus_credit:"Сэ́нтрики доступны",bonus_cancel:"Возврат баллов",bonus_revoke:"Отмена начисления",bonus_spend:"Списание баллов"};
  return <details><summary>История уведомлений MAX</summary>{events.map((e,i)=><p key={i}>
    {new Date(e.created).toLocaleDateString("ru-RU")} · {titles[e.event] || "Сообщение магазина"} {e.number && "№"+e.number}
  </p>)}</details>;
}
