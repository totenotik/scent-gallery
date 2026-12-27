import { cache } from "react";
import { ProfilePhone } from "@/components/PhoneField";
import Channels from "@/components/Channels";
import { settings } from "./_mail/settings";
import Invoice from "./_mail/Invoice";
import Messages, { Failures } from "./_max/Messages";
import Notifications from "./_max/Notifications";
import {Wallet} from "./_points/Wallet";
import type {Reward} from "@/components/points";
import { packLabel } from "@/components/packLabel";
import Avatar from "./Avatar";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { DeliveryFields } from "@/components/DeliveryFields";
import Sidebar, { tabs } from "./Sidebar";
import LoginDialog from "./LoginDialog";
import { StatusFilter } from "./StatusFilter";
import { LayoutGrid, List } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowUpRight, Droplet } from "lucide-react";
import {
  customer,
  db,
  stages,
  type Customer,
  type Order,
  type Line,
} from "@/lib/orders";
import { dir } from "@/lib/store";
import { catalog } from "@/app/storefrontCatalog";
import { owner, accountAdmin } from "@/app/access";
import { inspectCustomer, saveProfile, changeOrder, registerShipment } from "./actions";
import { Delivery, CopyLink } from "./_bank/Payment";
import { link, credentials } from "./_bank/bank.mjs";
import "./cabinet.css";

const timeline = {
  new: "Заказ оформлен",
  packing: "Собираем",
  tracked: "Создан трек",
  shipped: "Заказ в пути",
  ready: "Готов к выдаче",
  done: "Завершён",
  cancelled: "Отменён",
};
const rub = (price: number) => (price / 100).toLocaleString("ru-RU") + " ₽";
const errors: Record<string, string> = {
  review: "Проверьте операцию в Точке. Повторное выставление заблокировано до сверки.",
  rejected: "Точка отклонила запрос. Проверьте подключение, состав и данные для чека.",
  invoice:"Проверьте PDF, стоимость доставки и номер ИМ. Обновите заказ перед повтором.",
  shipment: "Не удалось подтвердить трек. Проверьте ПВЗ и статус накладной в СДЭК.",
  missing: "Клиент с такой почтой не найден.",
  fields: "Проверьте заполнение полей.",
  limit: "Слишком много попыток. Повторите через минуту.",
  exists: "Этот адрес уже занят. Войдите в аккаунт.",
  credentials: "Неверный email или пароль.",
  conflict: "Заявку уже обновили. Проверьте новые данные.",
};
// Scoped to the current render. Do not retain unpublished photos across requests.
const visibleCovers = cache(() => new Map(
  catalog().products.filter(p => p.visible && p.cover).map(p => [p.product_id, p.cover]),
));

function Photo({ line, shelf = false }: { line: Line; shelf?: boolean }) {
  const cover = visibleCovers().get(line.product_id);
  return cover ? (
    <a
      href={"/oils/" + line.product_id + "?variant=" + line.variant_id}
      aria-label={line.name}
    >
      {/* The media route checks current product visibility on every request. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="thumb" alt="" loading="lazy" decoding="async"
        src={`/media/${cover}?w=${shelf ? 144 : 96}`}
        srcSet={shelf ? undefined : `/media/${cover}?w=96 2x, /media/${cover}?w=144 3x`} />
    </a>
  ) : (
    <Droplet />
  );
}
function RequestCard({
  order: o,
  admin,
  base,
  detail = false, ready=false,
}: {
  ready?:boolean;
  order: Order & {reward?:Reward;tochka?:{state:string;url?:string}};
  admin: boolean;
  base: string;
  detail?: boolean;
}) {
  const bankState=o.tochka?.state;
  const locked=!!o.invoice || !!bankState && bankState!=="expired";
  const paymentUrl=link(o.tochka?.url);
  const eligible=!locked && !o.paid && ["new","confirmed","packing"].includes(o.status);
  const url = base + (admin ? "?" : "&") + "id=" + o.id;
  const current =
    o.tracking && ["new", "confirmed", "packing"].includes(o.status)
      ? "tracked"
      : o.status === "confirmed"
        ? "new"
        : o.status;
  const stage = Object.keys(timeline).indexOf(current);
  return (
    <article className="sheet orderCard">
      <div className="acrow cardTop">
        <div>
          <Link prefetch={false} className="orderLink" href={url}>
            Заказ №{o.number} <ArrowUpRight size={16} />
          </Link>
          <small>
            {o.created.toLocaleString("ru-RU", {
              dateStyle: "medium",
              timeStyle: "short",
              timeZone: "Europe/Moscow",
            })}{" "}
            мск
          </small>
        </div>
        <div className="photos">
          {o.items.slice(0, 3).map((i) => (
            <Photo key={i.variant_id} line={i} />
          ))}
          {o.items.length > 3 && "+" + (o.items.length - 3)}
        </div>
        <div>
          <strong>{rub(Number(o.subtotal) + (o.delivery ?? 0))}</strong>
          <small className="pill" data-state={o.paid ? "paid" : "unpaid"}>
            {o.paid ? "Оплачен" : "Не оплачен"}
          </small>
        </div>
      </div>
      {admin && (
        <p>
          {o.name} · {o.phone} · {o.city}
          {o.customer && (
            <Link
              className="inspect"
              prefetch={false}
              href={"/admin/orders?client=" + o.customer}
            >
              Посмотреть глазами клиента →
            </Link>
          )}
        </p>
      )}
      <div className="acrow">
        <b className="pill" data-state={current}>
          {current === "tracked" || !admin
            ? timeline[current]
            : stages[o.status]}
        </b>
        {admin&&<small>ИМ · {o.merchant_number||o.im_number||"SCENTORY-"+o.number}</small>}
        {o.tracking &&
          (/^\d+$/.test(o.tracking) ? (
            <a
              href={"https://www.cdek.ru/ru/tracking?order_id=" + o.tracking}
              target="_blank"
              rel="noreferrer"
            >
              СДЭК · {o.tracking}
            </a>
          ) : (
            <span>СДЭК · {o.tracking}</span>
          ))}
      </div>
      <details open={detail}>
        <summary>
          <span>Показать товары</span>
          <span>Свернуть товары</span> · {o.items.length}
        </summary>
        {o.items.map((i: Line & {rate?:number;old?:number;discount?:number;earn?:number}) => (
          <div className="acline" key={i.variant_id}>
            <Photo line={i} />
            <div>
              {i.name}
              <small>
                {i.sku} · {packLabel(i)} · {i.qty} × {i.old ? <del>{rub(i.old)}</del> : null} {rub(i.price)}
              </small>
              {i.rate && <small>
                {i.old ? "Акция · " : ""}{i.rate/100}%
                {i.discount ? " · скидка за S −"+rub(i.discount) : ""}
                {o.customer && o.status!=="cancelled" && bankState!=="partial" ? " · +"+i.earn+" S" : ""}
              </small>}
            </div>
            <b>{rub(i.qty * i.price - (i.discount||0))}</b>
          </div>
        ))}
        {detail && (
          <>
            {" "}
            <div className="receipt">
              <div className="acrow">
                Товары<b>{rub(Number(o.subtotal)+(o.reward?.spent||0)*100)}</b>
              </div>
              {o.reward && <><div className="acrow">Сэ́нтрики<b>{o.reward.spent?"−"+o.reward.spent+" ₽":"Не применены"}</b></div>
              {o.status!=="cancelled" && o.customer && <div className="acrow">За покупку<b>{bankState==="partial"?"На сверке":o.reward.earned+" S"}</b></div>}</>}
              <div className="acrow">
                Доставка
                <b>{o.delivery === null ? "Уточняется" : rub(o.delivery)}</b>
              </div>
              <div className="acrow">
                <b>
                  {o.delivery === null
                    ? "Итого без доставки"
                    : "Итого за заказ"}
                </b>
                <strong>{rub(Number(o.subtotal) + (o.delivery ?? 0))}</strong>
              </div>
            </div>
            <div className="acrow settlement">
              <b>Оплата заказа</b>
              <span className="pill" data-state={o.paid ? "paid" : "unpaid"}>
                {o.paid ? "Заказ оплачен" : "Не оплачен"}
              </span>
            </div>
            {!admin && !o.paid && bankState==="open" && paymentUrl && o.status!=="cancelled" &&
              <a className="bankPay" href={paymentUrl} rel="noreferrer">Оплатить картой или СБП</a>}
            <section className="receipt">
              <strong>Доставка СДЭК</strong>
              <div>
                <small>Получатель</small>
                {o.name} · {o.phone} · {o.email}
              </div>
              <div>
                <small>Город</small>
                {o.city}
              </div>
              <div>
                <small>Пункт выдачи</small>
                {o.address}
                {!o.pickup && !o.tracking && (
                  <small>Адрес требует проверки менеджером</small>
                )}
                {o.pickup?.mode === "test" && <small>Тестовый ПВЗ</small>}
              </div>
              {o.tracking && (
                <div className="acrow">
                  <b>Отправление №{o.tracking}</b>
                  {/^\d+$/.test(o.tracking) && (
                    <a
                      target="_blank"
                      rel="noreferrer"
                      href={
                        "https://www.cdek.ru/ru/tracking?order_id=" + o.tracking
                      }
                    >
                      Отследить на сайте СДЭК ↗
                    </a>
                  )}
                </div>
              )}
            </section>
          </>
        )}{" "}
      </details>
      {o.status !== "cancelled" && (
        <ol className="stages">
          {Object.entries(timeline)
            .slice(0, -1)
            .map(([k, v], i) => (
              <li
                key={k}
                className={i <= stage ? "reached" : ""}
                aria-current={i === stage ? "step" : undefined}
              >
                {v}
              </li>
            ))}
        </ol>
      )}

      {admin && detail && !o.tracking && o.pickup && !["cancelled","done"].includes(o.status) &&
        (o.shipment === "pending" || (!o.shipment && ["new","confirmed","packing"].includes(o.status))) && (
        <form action={registerShipment} className="acform shipmentAction">
          <input type="hidden" name="id" value={o.id} />
          <input type="hidden" name="version" value={o.version} />
          <input type="hidden" name="action" value={o.shipment ? "refresh" : "create"} />
          <small>{o.shipment ? "СДЭК обрабатывает накладную. Можно проверить номер ещё раз." :
            "СДЭК · 1 кг, 18 × 17 × 16 см, объявленная стоимость 100 ₽. Минимальный тариф между ПВЗ. Перед сдачей уточните вес и габариты в СДЭК."}</small>
          <button>{o.shipment ? "Проверить трек" : "Создать трек"}</button>
        </form>
      )}
      {admin && detail && (
        <form action={changeOrder} className="acform">
          <input type="hidden" name="id" value={o.id} />
          <input type="hidden" name="version" value={o.version} />
          <label>
            Статус
            <select name="status" defaultValue={o.status}>
              {Object.entries(stages).map(([k, v]) => (
                <option key={k} value={k} disabled={!!o.reward && ((k==="done"&&!o.paid)||(k==="cancelled"&&locked&&(!o.invoice||o.paid)))}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label>
            Трек СДЭК
            {o.shipment && (
              <small>
                {o.merchant_number||"SCENTORY-"+o.number} ·{" "}
                {o.shipment === "registered"
                  ? "Трек получен"
                  : o.shipment === "review" || o.shipment === "posting"
                    ? "Сверьте накладную в СДЭК"
                    : "Ожидаем трек"}
              </small>
            )}
            <input name="tracking" maxLength={80} defaultValue={o.tracking} />
          </label>
          <label className="paid">
            <input type="checkbox" name="paid" disabled={locked || !!o.reward} defaultChecked={o.paid} /> Оплата
            получена
          </label>
          <button>Сохранить</button>
          <Delivery id={o.id} delivery={o.delivery} subtotal={Number(o.subtotal)} locked={locked}
            enabled={eligible} ready={ready} quote={eligible && o.delivery===null && !!o.pickup}/>
          {["partial","refunded"].includes(bankState||"") && <strong>Возврат · проверьте операции в Точке и бонусный журнал</strong>}
          {paymentUrl && ["open","paid"].includes(bankState||"") && <CopyLink url={paymentUrl} paid={o.paid}/>}
          {locked && !url && <small>Сверьте операцию в Точке перед повторным выставлением.</small>}
          {bankState==="expired" && <small>Срок ссылки истёк.</small>}
        </form>
      )}
      {detail&&<Invoice order={o} admin={admin} eligible={eligible}/>}
    </article>
  );
}
export type Query = Promise<Record<string, string | string[] | undefined>>;
export default async function Cabinet({
  params,
  admin = false,
}: {
  params: Query;
  admin?: boolean;
}) {
  const q = await params;
  const manager = await accountAdmin();
  if (admin && !(await owner())) redirect("/admin");
  const preview = admin && typeof q.client === "string" && !!q.client;
  const demo = preview && q.client === "preview";
  const user = demo
    ? { id: "preview", name: "", email: "", phone: "", city: "", address: "" }
    : preview
      ? (
          await db()<
            Customer[]
          >`select id,email,name,phone,city,address from shop.customers where id::text=${String(q.client)}`
        )[0]
      : admin
        ? undefined
        : manager ?? await customer();
  if (preview && !user) redirect("/admin/orders");
  admin = admin && !preview;
  const prefix = preview
    ? "/admin/orders?client=" + user!.id + "&tab="
    : "/account?tab=";
  const error =
    typeof q.error === "string" && Object.hasOwn(errors, q.error)
      ? errors[q.error]
      : "";
  const register = q.mode === "register";
  if (!user && !admin) {
    const logo = catalog().banners.header;
    return (
      <LoginDialog
        initial={register}
        error={error}
        logo={logo ? "/media/" + logo + "?w=324" : undefined}
      />
    );
  }
  const tab = admin
    ? "orders"
    : (tabs.find(([id]) => id === q.tab)?.[0] ?? "overview");
  const editing = !preview && (q.edit === "1" || q.error === "fields");
  const photo = tab === "profile" && user && !preview
    ? readFile(join(dir, "avatars", user.id + ".webp"), "base64")
        .then(data => "data:image/webp;base64," + data, () => "")
    : "";
  const base = admin ? "/admin/orders" : prefix + "orders";
  const sql = db();
  const scope = admin
    ? sql`true`
    : demo
      ? sql`false`
      : sql`customer=${user!.id}`;
  const id = typeof q.id === "string" ? q.id : "";
  const list = tab === "orders" && !id && q.view === "list";
  const filters = admin ? { ...stages, tracked: "Создан трек" } : timeline;
  const status =
    typeof q.status === "string" && Object.hasOwn(filters, q.status)
      ? q.status
      : "";
  const page = Math.min(100000, Math.max(1, Math.floor(Number(q.page) || 1)));
  const pageSize = admin ? 20 : 6;
  // Only the admin view and an opened order need the shipment and invoice lookup.
  const extras = admin || (tab === "orders" && id)
    ? sql`exists(select from shop.invoices where purchase=orders.id) as invoice,
          (select merchant_number from shop.shipments where order_id=orders.id) as merchant_number,
          (select state from shop.shipments where order_id=orders.id) as shipment`
    : sql`null as shipment`;
  const filterStatus = sql`case when tracking<>'' and status in ('new','confirmed','packing') then 'tracked' when status='confirmed' and ${!admin} then 'new' else status end`;
  // Scope every query to the authenticated customer before starting parallel reads.
  const [orders, [stats], shelf] = await Promise.all([
    tab === "orders" || tab === "overview"
      ? sql<
          Order[]
        >`select *, ${extras} from shop.orders where ${scope}
 ${id && tab === "orders" ? sql`and id::text=${id}` : sql``}
 ${status && tab === "orders" ? sql`and ${filterStatus}=${status}` : sql``}
 order by number desc limit ${tab === "overview" ? 2 : id ? 1 : pageSize + 1} offset ${tab === "orders" && !id ? (page - 1) * pageSize : 0}`
      : [],
    tab === "overview" || admin
      ? sql`select count(*) as total,count(*) filter(where status='new') as fresh,count(*) filter(where status not in ('done','cancelled')) as active from shop.orders where ${scope}`
      : [],
    tab === "shelf" || tab === "overview"
      ? sql<
          { item: Line; total: number }[]
        >`select item, count(*) over ()::int as total from (
            select distinct on (item->>'product_id') item
            from shop.orders cross join lateral jsonb_array_elements(items) item
            where ${scope} and paid and status!='cancelled'
            order by item->>'product_id', number desc
          ) latest
          order by item->>'product_id'
          ${tab === "overview" ? sql`limit 4` : sql``}`
      : [],
  ]);
  const ready = !!(admin && id && orders.length && Object.hasOwn(orders[0],"tochka") && await credentials().catch(()=>null));
  const caption = admin
    ? "Заявки и заказы"
    : tabs.find(([key]) => key === tab)?.[1];
  const pageUrl = (n: number) =>
    base +
    (admin ? "?" : "&") +
    "status=" +
    status +
    "&page=" +
    n +
    (list ? "&view=list" : "");
  return (
    <main className={admin || preview ? "cab staff" : "cab"}>
      <Sidebar
        staff={admin}
        canManage={admin || preview || await owner()}
        preview={preview}
        active={admin ? "inbox" : tab}
        adminEmail={manager?.email}
        prefix={admin && !manager ? undefined : prefix}
      />
      <section className="acbody ym-hide-content ym-disable-keys">
        {preview && (
          <div className="acrow preview">
            <div>
              <b>Кабинет клиента · Только просмотр</b>
              <small>
                {demo
                  ? "Предпросмотр без данных. Для просмотра покупок выберите клиента в разделе «Пользователи»."
                  : user!.name + " · " + user!.email}
              </small>
            </div>
            <Link href="/admin/orders">← В кабинет администратора</Link>
          </div>
        )}
        <div className="acrow">
          <Link href="/">← В магазин</Link>
          {(tab !== "profile" || preview) && <small>{user?.email}</small>}
        </div>
        <div className="acrow">
          <h1>{caption}</h1>
          {id && <Link prefetch={false} href={base}>Все заказы</Link>}
        </div>
        {error && <p role="alert">{error}</p>}
        {q.saved && <p role="status">Изменения сохранены</p>}
        {tab==="bonuses" && <Wallet id={demo?undefined:user?.id} prefix={prefix}/>}
        {tab === "overview" && (
          <section className="welcome sheet">
            <small>SCENTORY · Личный кабинет</small>
            <h2>
              {user?.name
                ? (user.name.split(/\s+/)[1] || user.name) +
                  ", рады видеть вас в SCENTORY"
                : "Добро пожаловать в SCENTORY"}
            </h2>
            <p>Здесь собраны ваши заказы и товары из прошлых покупок.</p>
            <Droplet size={100} strokeWidth={0.75} aria-hidden />
            <Link href="/?catalog=1">Открыть каталог →</Link>
          </section>
        )}
        {admin && !id && (
          <form className="sheet lookup" action={inspectCustomer}>
            <label>
              Кабинет клиента
              <input
                type="email"
                name="email"
                required
                autoComplete="off"
                placeholder="Почта клиента"
              />
            </label>
            <button>Открыть для просмотра</button>
          </form>
        )}
        {stats && (
          <div className="stats">
            <Link prefetch={false} href={base}>
              Всего заказов<b>{stats.total}</b>
            </Link>
            <Link prefetch={false} href={base}>
              В работе<b>{stats.active}</b>
            </Link>
            {admin ? (
              <Link href="/admin/orders?status=new">
                Новые заявки<b>{stats.fresh}</b>
              </Link>
            ) : (
              <Link prefetch={false} href={prefix + "shelf"}>
                На полке<b>{shelf[0]?.total ?? 0}</b>
              </Link>
            )}
          </div>
        )}
        {tab === "overview" && (
          <div className="acrow">
            <h2>Последние заказы</h2>
            <Link prefetch={false} href={base}>Все заказы →</Link>
          </div>
        )}
        {tab === "orders" && !id && (
          <div className="acrow history">
            <h2>История заказов</h2>
            <div className="acrow">
              <div className="viewSwitch">
                <Link
                  prefetch={false}
                  aria-current={!list ? "page" : undefined}
                  href={pageUrl(page).replace("&view=list", "")}
                >
                  <LayoutGrid size={16} />
                  Карточки
                </Link>
                <Link
                  prefetch={false}
                  aria-current={list ? "page" : undefined}
                  href={pageUrl(page).replace("&view=list", "") + "&view=list"}
                >
                  <List size={16} />
                  Список
                </Link>
              </div>
              <form className="acfilter">
                {preview && (
                  <input type="hidden" name="client" value={user!.id} />
                )}
                {!admin && <input type="hidden" name="tab" value="orders" />}
                {list && <input type="hidden" name="view" value="list" />}
                <StatusFilter key={status} value={status} options={filters} />
                <noscript>
                  <button>Показать</button>
                </noscript>
              </form>
            </div>
          </div>
        )}
        {(tab === "orders" || tab === "overview") && !orders.length && (
          <div className="sheet">
            {id
              ? "Заказ не найден"
              : status
                ? "Нет заказов с этим статусом"
                : "Здесь появятся новые заявки."}
          </div>
        )}
        {user&&!admin&&!preview&&!demo&&(tab==="overview"||(tab==="orders"&&id&&orders[0]))&&<Channels mode="offer" initial={await settings()}/>}
        {admin && !id && <Failures/>}
        {tab==="orders" && id && orders[0] && <Messages id={orders[0].id} admin={!!admin}/> }
        {!!orders.length && (
          <div
            className={
              tab === "overview" ? "recent" : list ? "orderList" : "acbody"
            }
          >
            {orders.slice(0, pageSize).map((o) => (
              <RequestCard
                key={o.id + o.version}
                base={base}
                order={o}
                admin={admin}
                ready={ready} detail={!!id}
              />
            ))}
          </div>
        )}
        {tab === "orders" && !id && (
          <div className="acrow">
            {page > 1 && <Link prefetch={false} href={pageUrl(page - 1)}>← Назад</Link>}
            {orders.length > pageSize && (
              <Link prefetch={false} href={pageUrl(page + 1)}>Далее →</Link>
            )}
          </div>
        )}
        {(tab === "shelf" || tab === "overview") && (
          <section className="sheet">
            <div className="shelfHeading">
              <div>
                <h2>Моя полка</h2>
                <p>Товары из оплаченных заказов</p>
              </div>
              <Link href="/?catalog=1">Выбрать товары →</Link>
            </div>
            {shelf.length > 0 && (
              <div className="shelf">
                {shelf.map(({ item }) => (
                  <div key={item.product_id}>
                    <Photo line={item} shelf />
                    {item.name}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
        {tab === "profile" && user && (
          <section className="sheet profileSheet">
            {!preview && <Avatar key={user.id} initial={await photo} name={user.name} email={user.email}/>}
            <h2>Получатель и доставка</h2>
            <p>{preview ? "Сохранённые данные клиента" : "Эти данные подставятся в следующий заказ."}</p>
            <form action={editing ? saveProfile : "/account"} key={editing ? "edit" : "view"}>
              <fieldset disabled={preview} className="acform profileGrid">
                <div className="profileLeft">
                <fieldset disabled={!editing} className="profileContacts">
                  <legend>Получатель</legend>
                  <label>
                    ФИО получателя
                    <input
                      name="name"
                      required
                      maxLength={150}
                      defaultValue={user.name}
                    />
                  </label>
                  <div>
                    Электронная почта
                    <span className="profileValue">{user.email}</span>
                  </div>
                  <label>
                    Телефон
                    <ProfilePhone initial={user.phone || ""} />
                  </label>
                </fieldset>
                {!preview && <div className="profileButtons">
                  {editing ? <>
                    <button type="submit">Сохранить</button>
                    <Link href="/account?tab=profile" className="secondary">Отмена</Link>
                  </> : <>
                    <input type="hidden" name="tab" value="profile"/>
                    <button name="edit" value="1" type="submit">Изменить данные профиля</button>
                  </>}
                </div>}
                </div>
                <div className="shipping profileDelivery">
                  {!editing ? (
                    <fieldset>
                      <legend>Доставка СДЭК</legend>
                      <div>Город доставки<span className="profileValue">{user.city || "Не указан"}</span></div>
                      <div>Пункт выдачи или адрес<span className="profileValue">{user.address || "Не указан"}</span></div>
                    </fieldset>
                  ) : (
                    <DeliveryFields profile mapKey={process.env.CDEK_ENABLED === "true" ? process.env.YANDEX_MAPS_BROWSER_KEY : undefined} saved={{city:user.city,address:user.address}}/>
                  )}
                </div>
              </fieldset>
            </form>
          </section>
        )}
        {tab==="profile" && user && !preview && !editing && <Notifications id={user.id} notice={q.notice}/>}
      </section>
    </main>
  );
}
