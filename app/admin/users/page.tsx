import { StaffHeader } from "../../account/StaffHeader";
import Sidebar from "../../account/Sidebar";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { owner, adminId, accountAdmin } from "@/app/access";
import { db } from "@/lib/orders";
import "../../account/cabinet.css";
import "./users.css";

export const metadata = {
  title: "Пользователи · SCENTORY",
  robots: { index: false, follow: false },
};
const date = (v: Date) =>
  v.toLocaleString("ru-RU", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Europe/Moscow",
  });
const headings = [
  "Пользователь",
  "Email",
  "Телефон",
  "Группы",
  "Регистрация",
  "Активность",
];
export default async function Users({
  searchParams,
}: PageProps<"/admin/users">) {
  if (!(await owner())) redirect("/admin");
  const manager = await accountAdmin();
  const assigned = adminId();
  const params = await searchParams;
  const query =
    typeof params.q === "string" ? params.q.trim().slice(0, 120) : "";
  const digits = /^[+()\d -]+$/.test(query)
    ? query.replace(/\D/g, "").replace(/^8(?=\d{10}$)/, "7")
    : "";
  const sql = db();
  const where = query
    ? sql`where strpos(lower(name||' '||email),lower(${query}))>0 or (${digits}<>'' and strpos(phone,${digits})>0)`
    : sql``;
  const [{ count }] =
    await sql`select count(*)::int from shop.customers ${where}`;
  const pages = Math.max(1, Math.ceil(count / 25));
  const page = Math.min(
    pages,
    Math.max(1, Math.floor(Number(params.page) || 1)),
  );
  const users = await sql`select c.*,s.login,o.ordered,o.paid from
 (select id,name,email,phone,created from shop.customers ${where} order by created desc,id limit 25 offset ${(page - 1) * 25}) c
 left join lateral (select max(expires)-interval '14 days' as login from shop.sessions where customer=c.id and expires>now()) s on true
 left join lateral (select max(created) as ordered,bool_or(paid and status!='cancelled') as paid from shop.orders where customer=c.id) o on true
 order by c.created desc,c.id`;
  const url = (n: number) =>
    "/admin/users?" + new URLSearchParams({ q: query, page: String(n) });
  return (
    <>
    <StaffHeader />
    <main className="cab staff users">
      <Sidebar staff active="users" adminEmail={manager?.email} prefix={manager ? "/account?tab=" : undefined} />
      <section className="acbody">
        <div className="acrow">
          <h1>Пользователи · {count}</h1>
          <small>Время по Москве</small>
        </div>
        <form className="acfilter">
          <input
            aria-label="Поиск пользователей"
            type="search"
            placeholder="Имя, почта или телефон"
            name="q"
            defaultValue={query}
            maxLength={120}
          />
          <button>Найти</button>
          {query && <Link href="/admin/users">Сбросить</Link>}
        </form>
        <table>
          <thead>
            <tr>
              {headings.map((h) => (
                <th key={h} scope="col">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td data-label={headings[0]}>
                  <Link
                    prefetch={false}
                    href={"/admin/orders?client=" + u.id}
                    aria-label={"Посмотреть кабинет " + u.email}
                  >
                    {u.id === assigned && <strong>Администратор · </strong>}{u.name || "Открыть кабинет"}{" "}
                    <ArrowUpRight size={15} aria-hidden />
                  </Link>
                </td>
                <td data-label={headings[1]}>{u.email}</td>
                <td data-label={headings[2]}>
                  {u.phone ? "+" + u.phone : "—"}
                </td>
                <td data-label={headings[3]}>
                  <span className="pill" data-state="new">
                    Клиент
                  </span>
                  {u.paid && <span className="pill">Покупатель</span>}
                </td>
                <td data-label={headings[4]}>{date(u.created)}</td>
                <td data-label={headings[5]}>
                  {u.login && <div>Вход · {date(u.login)}</div>}
                  {u.ordered && <div>Заказ · {date(u.ordered)}</div>}
                  {!u.login && !u.ordered && "Нет активных сеансов"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!count && (
          <p>
            {query
              ? "Совпадений нет"
              : "Здесь появятся зарегистрированные клиенты."}
          </p>
        )}
        {pages > 1 && (
          <div className="acrow">
            {page > 1 && <Link href={url(page - 1)}>← Назад</Link>}
            <span>
              {page} из {pages}
            </span>
            {page < pages && <Link href={url(page + 1)}>Далее →</Link>}
          </div>
        )}
      </section>
    </main>
    </>
  );
}
