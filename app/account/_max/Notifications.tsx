import { Mail, MessageCircle } from "lucide-react";
import { redirect } from "next/navigation";
import { customer, db, digest } from "@/lib/orders";

const feedback = {
  off:"MAX отключён.",
  paused:"Отправка приостановлена.",
  enabled:"Уведомления включены.",
  invalid:"Код недействителен. Запросите новый код в личном чате бота.",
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
  const action = String(form.get("action"));
  const code = String(form.get("code") || "").trim().toLowerCase();
  const [row] = await db()`select shop.max_setting(${user.id}::uuid,${action},${digest(code)}) as result`;
  redirect("/account?tab=profile&notice=" + row.result + "#notifications");
}

export default async function Notifications({id, notice}:{id:string;notice:unknown}) {
  const sql=db();
  const [state] = await sql`select username, seen>now()-interval '2 minutes' as online,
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
      <p>Ссылка на оплату, подтверждение оплаты с треком СДЭК и готовность к выдаче. Отдельно — отмены и сэ́нтрики.</p>
      <div>
        <button name="action" value={state.enabled?"pause":"resume"} disabled={!state.enabled&&!state.online}>{state.enabled?"Приостановить":"Включить уведомления"}</button>
        {state.enabled && <button name="action" value="test" disabled={!state.online}>Отправить тест</button>}
        <button name="action" value="unlink">Отключить MAX</button>
      </div>
      {state.test && <p>Последний тест · {state.test==="sent"?"MAX принял сообщение":state.test==="queued"?"В очереди":state.test==="cancelled"?"Отменён":"Доставка не подтверждена"} · <a href="/account?tab=profile#notifications">Обновить</a></p>}
    </form> : state?.online && <form action={update}>
      <p>Откройте <a target="_blank" rel="noopener noreferrer" href={"https://max.ru/"+state.username}>бота Scentory в MAX</a> и отправьте ему слово «Код» в личном чате. Код действует 10 минут.</p>
      <div>
        <input aria-label="Код из MAX" name="code" placeholder="Код из MAX" maxLength={12} minLength={12} autoComplete="one-time-code" required/>
        <button name="action" value="link">Подключить MAX</button>
      </div>
      <p>Подключая MAX, вы соглашаетесь получать в этом чате состав и стоимость заказов, ссылки на оплату, статусы, трек СДЭК, адрес пункта выдачи и уведомления о баллах. Отключить их можно в профиле в любой момент.</p>
    </form>}
  </section>;
}
