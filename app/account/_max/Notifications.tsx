import { randomBytes } from "node:crypto";
import { Mail, MessageCircle } from "lucide-react";
import { redirect } from "next/navigation";
import { customer, db, digest } from "@/lib/orders";

const feedback = {
  off:"MAX отключён.",
  limited:"Слишком много попыток. Попробуйте через 10 минут.",
  paused:"Отправка приостановлена.",
  enabled:"Уведомления включены.",
  invalid:"Попробуйте подключить MAX заново.",
  conflict:"Чат или профиль уже подключён. Сначала отключите прежнюю привязку.",
  linked:"MAX подключён. Проверьте приветственное сообщение.",
  offline:"Нет связи с ботом. Попробуйте позже.",
  limit:"Тест доступен раз в минуту.",
  test:"Запрос на проверку отправлен. Обновите статус через несколько секунд.",
};
async function update(form: FormData) {
  "use server";
  const user = await customer();
  if (!user) redirect("/account");
  const requested = String(form.get("action"));
  const action = requested==="save" ? (form.has("messages")?"resume":"pause") : requested;
  const payload = "sc_" + randomBytes(24).toString("hex");
  const code = digest(payload);
  if (!["begin","pause","resume","unlink","test"].includes(action)) redirect("/account?tab=profile");
  const [row] = await db()`select shop.max_setting(${user.id}::uuid,${action},${code}) as result,
    (select username from shop.max_bot) as username`;
  if (row.result==="started" && /^[a-zA-Z0-9_]{2,100}$/.test(row.username)) {
    redirect("https://max.ru/"+row.username+"?start="+payload);
  }
  redirect("/account?tab=profile&notice=" + row.result + "#notifications");
}

export default async function Notifications({id, notice}:{id:string;notice:unknown}) {
  const sql=db();
  const [state] = await sql`select (select json_agg(h) from (select event, number, created from shop.max_events
      where customer=${id} and state='sent' order by id desc limit 20) h) as history, seen>now()-interval '2 minutes' as online,
    (select enabled from shop.max_links where customer=${id}) as enabled,
    (select state from shop.max_events where customer=${id} and event='test' order by id desc limit 1) as test
    from shop.max_bot`.catch(()=>[]);
  const linked = state?.enabled != null;
  const message = typeof notice==="string" && Object.hasOwn(feedback,notice) ? feedback[notice as keyof typeof feedback] : "";
  return <section className="sheet notices" id="notifications">
    <h2>Как получать уведомления</h2>
    <div className="channel"><Mail size={18}/><strong>Электронная почта</strong><small>Пока недоступна</small></div>
    <div className="channel"><MessageCircle size={18}/><strong>MAX</strong>
      <small data-on={!!state?.enabled && state.online}>{linked ? state.enabled ? "Подключено":"На паузе" : "Не подключено"}</small>
    </div>
    {message && <p role="status">{message}</p>}
    {!state?.online && <p>Бот временно недоступен. Заказы и баллы можно посмотреть в кабинете.</p>}
    {linked ? <form action={update}>
      <p>Ссылка на оплату, подтверждение оплаты с треком СДЭК, готовность к выдаче и завершение заказа. Отдельно — отмены и сэ́нтрики.</p>
      <label className="maxSwitch"><input type="checkbox" name="messages" defaultChecked={state.enabled} key={String(state.enabled)}/> Получать сообщения</label>
      <div>
        <button name="action" value="save">Сохранить настройки</button>
        {state.enabled && <button name="action" value="test" disabled={!state.online}>Отправить тест</button>}
        <button name="action" value="unlink">Отключить MAX</button>
      </div>
      {state.test && <p>Последний тест · {state.test==="sent"?"MAX принял сообщение":state.test==="queued"?"В очереди":state.test==="cancelled"?"Отменён":"Доставка не подтверждена"} · <a href="/account?tab=profile#notifications">Обновить</a></p>}
    </form> : state?.online && <form action={update}>
      <p>Откройте MAX и запустите бота. Уведомления включатся автоматически.</p>
      <div><button name="action" value="begin">Подключить MAX</button></div>
      <p>Подключая MAX, вы соглашаетесь получать в этом чате состав и стоимость заказов, ссылки на оплату, статусы, трек СДЭК, адрес пункта выдачи и уведомления о баллах. Отключить их можно в профиле в любой момент.</p>
    </form>}
    <History events={state?.history || []}/>
  </section>;
}

function History({events}:{events:{event:string;number:number|null;created:string}[]}) {
  if (!events.length) return null;
  const titles:Record<string,string> = {connected:"MAX подключён",test:"Тестовое сообщение",payment:"Можно оплатить",
    paid_track:"Оплата и трек СДЭК",ready:"Готов к выдаче",done:"Заказ завершён",cancelled:"Заказ отменён",
    bonus_credit:"Сэ́нтрики доступны",bonus_cancel:"Возврат баллов",bonus_revoke:"Отмена начисления",bonus_spend:"Списание баллов"};
  return <details><summary>История уведомлений MAX</summary>{events.map((e,i)=><p key={i}>
    {new Date(e.created).toLocaleDateString("ru-RU")} · {titles[e.event] || "Сообщение магазина"} {e.number && "№"+e.number}
  </p>)}</details>;
}
