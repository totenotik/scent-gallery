import Link from "next/link";
import Image from "next/image";
import { Search, UserRound, ShoppingCart } from "lucide-react";
import { listing, cards } from "./Listing";
import "@fontsource/manrope/600.css";
import "./storefront.css";
export type Query = Promise<Record<string, string | string[] | undefined>>;
function photo(id: string | undefined, alt: string, priority = false) {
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
const groups = { winter: "Зимняя коллекция", hit: "Популярные ароматы" };
export default async function Storefront({
  brand = false,
  query,
}: {
  brand?: boolean;
  query: Query;
}) {
  const { page, products, banners } = await listing(brand ? 1 : 0);
  const params = await query;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 120) : "";
  const group =
    params.group === "winter" || params.group === "hit" ? params.group : null;
  const matches = products.filter(
    (p) =>
      (!group || p.sections.includes(group)) &&
      [
        p.name,
        p.description,
        ...p.variants.map((v) => v.sku),
        p.sections.includes("cs") ? "CandleScience" : "",
      ]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  const filtered = Boolean(group || q);
  return (
    <main className="shop">
      <header>
        <Link className="word" href="/">
          {photo(banners.header, "SCENTORY")}
        </Link>
        <nav>
          <a className="current" href="/candlescience">
            Каталог
          </a>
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
          <details name="shop">
            <summary>Опт</summary>
            <aside>Оптовый раздел готовится к открытию.</aside>
          </details>
        </nav>
        <form action="/" role="search">
          <button aria-label="Найти">
            <Search />
          </button>
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Поиск по каталогу"
            aria-label="Поиск по каталогу"
            maxLength={120}
            required
          />
        </form>
        <details name="shop">
          <summary aria-label="Профиль">
            <UserRound />
          </summary>
          <aside>Личный кабинет покупателя пока недоступен.</aside>
        </details>
        <details name="shop">
          <summary aria-label="Корзина">
            <ShoppingCart />
          </summary>
          <aside>Корзина пуста. Оформление заказов пока недоступно.</aside>
        </details>
      </header>
      {brand ? (
        <div className="brandIntro">
          <h1>{photo(banners.logo, page.name)}</h1>
          {page.cover &&
            photo(
              page.cover,
              "Канистры ароматических масел CandleScience на столе",
              true,
            )}
          <p>{page.description}</p>
        </div>
      ) : (
        !filtered && (
          <>
            <h1 className="hero">
              <a href="/candlescience">
                {photo(
                  page.cover,
                  "Мир ароматических масел · CandleScience · США — В каталог",
                  true,
                )}
              </a>
            </h1>
            <div className="pair">
              {Object.entries(groups).map(([key, title]) => (
                <a key={key} href={"/?group=" + key}>
                  {photo(banners[key as keyof typeof groups], title)}
                </a>
              ))}
            </div>
          </>
        )
      )}
      {filtered && (
        <div className="results">
          <Link href="/">← На главную</Link>
          <h1>{group ? groups[group] : "Поиск по каталогу"}</h1>
          {q && <p>Запрос «{q}»</p>}
          {!matches.length && (
            <p>
              {q
                ? "По запросу ничего не найдено."
                : "Подборка готовится к публикации."}
            </p>
          )}
        </div>
      )}
      {!!matches.length && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl mx-auto p-6">
          {cards(matches)}
        </div>
      )}
    </main>
  );
}
