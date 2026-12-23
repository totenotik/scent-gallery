import { basesContent } from "../bases/content";
import { notFound } from "next/navigation";
import { enabled, read } from "@/lib/store";
import { owner } from "@/app/access";
import { login } from "./actions";
import Studio from "./Studio";
import "./studio.css";
export const metadata = {
  title: "Кабинет SCENTORY",
  robots: { index: false, follow: false },
};
export default async function Admin({ searchParams }: PageProps<"/admin">) {
  const query = await searchParams;
  if (!enabled()) notFound();
  if (!(await owner()))
    return (
      <main className="studio entrance">
        <form action={login}>
          <b className="logo">SCENTORY</b>
          <h1>Кабинет владельца</h1>
          <label>
            Пароль
            <input
              required
              type="password"
              autoComplete="current-password"
              name="password"
            />
          </label>
          {query.error && <p role="alert">Неверный пароль</p>}
          <button className="primary">Войти</button>
        </form>
      </main>
    );
  const note = typeof query.note === "string" ? query.note : "";
  const data = read();
  data.pages[2] = basesContent(data.pages[2]);
  return <Studio key={note} initial={data} note={note} showProducts={query.products === "1"} />;
}
