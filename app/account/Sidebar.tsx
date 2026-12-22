import "@/components/role.css";
import Link from "next/link";
import {
  Coins,
  ChartNoAxesCombined,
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
import { logout } from "../admin/actions";

export const tabs = [
  ["overview", "Обзор", LayoutDashboard],
  ["orders", "Заказы", ClipboardList],
  ["shelf", "Моя полка", BookOpen],
  ["bonuses","Бонусная система",Coins],
  ["profile", "Профиль", UserRound],
] as const;

const management = [
  ["inbox", "Заявки и заказы", Inbox, "/admin/orders"],
  ["bonuses","Бонусная система",Coins,"/admin/bonuses"],
  ["users", "Пользователи", Users, "/admin/users"],
  ["seo", "SEO · AI-аналитик", ChartNoAxesCombined, "/admin/seo"],
  ["studio", "Управление магазином", Store, "/admin"],
] as const;

export default function Sidebar({
  active,
  staff = false,
  adminEmail,
  prefix = "/admin/orders?client=preview&tab=",
  canManage = staff,
  popup = false,
  clientMode = !staff,
  preview = false,
}: {
  active: string;
  staff?: boolean;
  adminEmail?: string;
  canManage?: boolean;
  prefix?: string;
  popup?: boolean;
  clientMode?: boolean;
  preview?: boolean;
}) {
  const links = clientMode
    ? tabs.map(
        ([key, title, Icon]) => [key, title, Icon, prefix + key] as const,
      )
    : management;
  return (
    <aside className="sheet side">
      {!popup && (
        <Link title="СЭ́НТОРИ" className="acbrand" href="/">
          SCENTORY
        </Link>
      )}
      {!popup && (
        <small>{adminEmail ? <>Администратор<br />{adminEmail}</> : canManage ? "Кабинет владельца" : "Личный кабинет"}</small>
      )}
      {canManage && (
        <div className="roleChoice" aria-label="Режим кабинета" role="group">
          <Link
            prefetch={false}
            aria-current={!clientMode ? "true" : undefined}
            href={
              clientMode
                ? "/admin/orders"
                : active === "users"
                  ? "/admin/users"
                  : "/admin/orders"
            }
          >
            Администратор
          </Link>
          <Link
            prefetch={false}
            aria-current={clientMode ? "true" : undefined}
            href={
              prefix +
              (clientMode && tabs.some(([k]) => k === active)
                ? active
                : "overview")
            }
          >
            Клиент
          </Link>
        </div>
      )}
      <nav aria-label="Разделы кабинета">
        {links.map(([key, title, Icon, href]) => (
          <Link
            key={key}
            href={href}
            prefetch={false}
            aria-current={active === key ? "page" : undefined}
            target={key === "studio" ? "_blank" : undefined}
            rel={key === "studio" ? "noopener" : undefined}
          >
            <Icon size={17} />
            {title}
            {key === "studio" && <ArrowUpRight size={14} />}
          </Link>
        ))}
      </nav>
      {!preview && (clientMode || popup) && (
        <form action={clientMode ? signOut : logout}>
          <button className="exit">
            <LogOut size={15} />
            {clientMode ? "Выйти" : "Выйти из админки"}
          </button>
        </form>
      )}
    </aside>
  );
}
