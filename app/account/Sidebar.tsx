import Link from "next/link";
import {
  BookOpen,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  UserRound,
  Users,
  Store,
  Inbox,
  ArrowUpRight,
} from "lucide-react";
import { signOut } from "./actions";
export const tabs = [
  ["overview", "Обзор", LayoutDashboard],
  ["orders", "Заказы", ClipboardList],
  ["shelf", "Моя полка", BookOpen],
  ["profile", "Профиль", UserRound],
] as const;
export default function Sidebar({
  active,
  staff = false,
  prefix = staff ? "/admin/orders?client=preview&tab=" : "/account?tab=",
}: {
  active: string;
  staff?: boolean;
  prefix?: string;
}) {
  return (
    <aside className="sheet side">
      <Link className="acbrand" href="/">
        SCENTORY
      </Link>
      <small>{staff ? "Администратор" : "Личный кабинет"}</small>
      <nav aria-label="Разделы кабинета">
        {tabs.map(([key, title, Icon]) => (
          <Link
            aria-current={active === key ? "page" : undefined}
            prefetch={false}
            href={prefix + key}
            key={key}
          >
            <Icon size={17} />
            {title}
          </Link>
        ))}
        {staff && (
          <>
            <small className="shopGroup">Магазин</small>
            <Link
              href="/admin/orders"
              prefetch={false}
              aria-current={active === "inbox" ? "page" : undefined}
            >
              <Inbox size={17} />
              Заявки и заказы
            </Link>
            <Link
              href="/admin/users"
              prefetch={false}
              aria-current={active === "users" ? "page" : undefined}
            >
              <Users size={17} />
              Пользователи
            </Link>
            <Link href="/admin" prefetch={false} target="_blank" rel="noopener">
              <Store size={17} />
              Управление магазином <ArrowUpRight size={14} />
            </Link>
          </>
        )}
      </nav>
      {!staff && (
        <form action={signOut}>
          <button className="exit">
            <LogOut size={15} />
            Выйти
          </button>
        </form>
      )}
    </aside>
  );
}
