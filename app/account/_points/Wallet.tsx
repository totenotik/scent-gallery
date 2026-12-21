import Link from "next/link";
import { db } from "@/lib/orders";
const coin = <span className="walletCoin" role="img" aria-label="сэ́нтриков" />;
const date = (v: Date) =>
  v.toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/Moscow",
  });
const labels: Record<string, string> = {
  spend: "Списание",
  credit: "Начисление",
  cancel: "Отмена и возврат",
  revoke: "Начисление отозвано",
  review: "Возврат на сверке",
  expired: "Срок истёк",
  wait: "Ожидает завершения",
  verify: "Ожидает сверки банка",
};
export async function Wallet({ id, prefix }: { id?: string; prefix: string }) {
  const sql = db();
  const lots = id
    ? await sql`select * from shop.reward_lots where customer=${id} and revoked is null and expires>now() and starts<=now() and remaining>0 order by expires`
    : [];
  const pending = id
    ? await sql`select id,number,created,reward->>'earned' as earned,completed_at+interval '14 days' as activation from shop.orders o where customer=${id} and reward is not null and status!='cancelled' and coalesce(tochka->>'state','')!='partial' and not exists(select from shop.reward_lots where source=o.id) order by number desc`
    : [];
  const events = id
    ? await sql`select o.id,o.number,l.created,l.points,l.event from shop.reward_log l join shop.orders o on o.id=l.purchase where o.customer=${id}
 union all select o.id,o.number,r.expires,-r.remaining,'expired' from shop.reward_lots r join shop.orders o on o.id=r.source where r.customer=${id} and r.expires<=now() and r.remaining>0 and (r.revoked is null or r.revoked>r.expires) order by created desc`
    : [];
  const held = id ? await sql`select coalesce(sum(u.points),0) as n from shop.reward_use u
    join shop.orders o on o.id=u.purchase where o.customer=${id} and not o.paid and u.released is null` : [];
  const active = lots.reduce((s, x) => s + Number(x.remaining), 0);
  const future = pending.reduce((s, x) => s + Number(x.earned), 0);
  return (
    <div className="wallet">
      <section className="sBalance">
        <div>
          <small>СЭ́НТРИКИ · ДОСТУПНО</small>
          <h2>{active.toLocaleString("ru-RU")} {coin}</h2>
          <p>Сэ́нтрики — бонусы магазина. 1 Сэ́нтрик = 1 ₽.</p>
          {Number(held[0]?.n)>0 && <p>В неоплаченных заказах · {held[0].n} {coin} уже вычтено из баланса</p>}
        </div>
        <div>
          <small>ОЖИДАЮТ НАЧИСЛЕНИЯ</small>
          <h2>{future.toLocaleString("ru-RU")} {coin}</h2>
          <p>Через 14 дней после завершения оплаченного заказа</p>
        </div>
      </section>
      <section className="sheet">
        <h2>Как использовать</h2>
        <p>
          Начисляем 1–2% от стоимости товаров после скидок, без доставки. За акционные фасовки и
          отдельные товары — 1%. Списывайте до 30% за товары. После списания
          должно остаться не менее 1 200 ₽. Доставка оплачивается отдельно.
        </p>
        <p>
          Сэ́нтрики действуют 180 дней. Первыми списываются те, которые сгорят
          раньше. Списание происходит при оформлении заказа.
        </p>
        {!!lots.length && (
          <strong>
            Ближайшее сгорание · {date(lots[0].expires)} ·{" "}
            {lots
              .filter((x) => date(x.expires) === date(lots[0].expires))
              .reduce((n, x) => n + Number(x.remaining), 0)} {coin}
          </strong>
        )}
      </section>
      <section className="sheet">
        <h2>История Сэ́нтриков</h2>
        {!events.length && !pending.length && (
          <p>Здесь появятся операции по вашим заказам.</p>
        )}
        {pending.map((o) => (
          <div key={o.id} className="sEntry">
            <Link href={prefix + "orders&id=" + o.id}>
              Заказ №{o.number}
              <small>
                {o.activation
                  ? "Активация после сверки · " + date(o.activation)
                  : labels.wait}
              </small>
            </Link>
            <b>≈{o.earned} {coin}</b>
          </div>
        ))}
        {events.map((o) => (
          <div className="sEntry" key={o.id + o.event}>
            <Link href={prefix + "orders&id=" + o.id}>
              {labels[o.event]} · №{o.number}
              <small>{date(o.created)} · {o.created.toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit",timeZone:"Europe/Moscow"})} мск</small>
            </Link>
            <b>
              {Number(o.points) > 0 ? "+" : ""}
              {o.points} {coin}
            </b>
          </div>
        ))}
      </section>
    </div>
  );
}
