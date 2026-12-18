import { BasketButton } from "./Basket";
import OilSearch from "./OilSearch";
import Link from "next/link";
import { UserRound } from "lucide-react";
import "@fontsource/manrope/600.css";
import "./storefront.css";
import Image from "next/image";
export function photo(id: string | undefined, alt: string, priority = false) {
  return id ? (
    <Image
      unoptimized
      src={"/media/" + id}
      width={2172}
      height={724}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "auto"}
      alt={alt}
    />
  ) : (
    alt
  );
}
export const groups = { winter: "Зимняя коллекция", hit: "Популярные ароматы" };
export function ShopHeader({
  logo,
  q = "",
  active,
}: {
  logo?: string;
  q?: string;
  active?: string;
}) {
  return (
    <div className="shop stickyNav">
      <header>
        <Link className="word" href="/">
          {photo(logo, "SCENTORY", true)}
        </Link>
        <nav>
          <Link
            className={active === "catalog" ? "current" : undefined}
            href="/?catalog=1"
          >
            Каталог
          </Link>
          <details name="shop">
            <summary>Бренды</summary>
            <aside>
              <a href="/candlescience">CandleScience</a>
            </aside>
          </details>
          <details name="shop">
            <summary>Коллекции</summary>
            <aside>
              {Object.entries(groups).map(([k, title]) => (
                <a key={k} href={"/?group=" + k}>
                  {title}
                </a>
              ))}
            </aside>
          </details>
          <Link
            className={active === "delivery" ? "current" : undefined}
            href="/paydelivery"
          >
            Оплата и доставка
          </Link>
        </nav>
        <OilSearch key={q} initial={q} />
        <details name="shop">
          <summary aria-label="Профиль">
            <UserRound />
          </summary>
          <aside>Личный кабинет покупателя пока недоступен.</aside>
        </details>
        <BasketButton />
      </header>
    </div>
  );
}
