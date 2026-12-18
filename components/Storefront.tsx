import {PublicStore} from "./PublicStore";
import {BasketButton} from "./Basket";
import { CatalogGrid } from "./CatalogCards";
import OilSearch from "./OilSearch";
import { keys, categories, terms, hasNote, matchesOil } from "@/lib/oil";
import Link from "next/link";
import Image from "next/image";
import { UserRound } from "lucide-react";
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
  const note = typeof params.note === "string" ? params.note : "";
  const view = params.view === "compact" || params.view === "list" ? params.view : "large";
  const filterKeys = keys(categories);
  const matches = products.filter(
    (p) =>
      (!note || hasNote(p, note)) &&
      (!group || p.sections.includes(group)) &&
      filterKeys.every(
        (k) => (!brand && params.catalog !== "1") || !params[k] || p[k]?.some((id) => id === params[k]),
      ) &&
      matchesOil(p, q),
  );
  const catalog = params.catalog === "1";
  const filtered = Boolean(group || q || note || catalog);
  const title = note ? (Object.hasOwn(terms.note, note) ? "Ароматы с нотой «" + terms.note[note] + "»" : "Нота не найдена")
    : group ? groups[group] : q ? "Поиск по каталогу" : "Каталог";
  return (
    <PublicStore><main className="shop">
      <ShopHeader logo={banners.header} q={q} active="catalog" />
      {(brand || filtered) && (
        <nav className="crumbs" aria-label="Хлебные крошки">
          <Link href="/">Главная</Link>
          {(brand || title !== "Каталог") && <Link href="/?catalog=1">Каталог</Link>}
          <span aria-current="page">{brand ? "CandleScience" : title}</span>
        </nav>
      )}
      {brand ? (
        <div className="brandIntro">
          <h1>{photo(banners.logo, page.name)}</h1>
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
          <h1>{title}</h1>
          {note && <p>Найдено {matches.length}</p>}
          {q && <p>Запрос «{q}»</p>}
          {!note && !matches.length && (
            <p>
              {q
                ? "По запросу ничего не найдено."
                : "Подборка готовится к публикации."}
            </p>
          )}
        </div>
      )}
      {(brand || catalog) && products.length > 0 && (
        <form id="catalogFilters" className="oilFilters" action={brand ? "/candlescience" : "/"}>
          {!brand && <input type="hidden" name="catalog" value="1" />}
          {filterKeys.map((k) => {
            const ids = [...new Set(products.flatMap((p) => p[k] || []))];
            return ids.length ? (
              <label key={k}>
                {categories[k]}
                <select name={k} defaultValue={String(params[k] || "")}>
                  <option value="">Все</option>
                  {ids
                    .sort((a, b) =>
                      terms[k][a].localeCompare(terms[k][b], "ru"),
                    )
                    .map((id) => (
                      <option key={id} value={id}>
                        {terms[k][id]}
                      </option>
                    ))}
                </select>
              </label>
            ) : null;
          })}
          <button>Применить</button>
          <Link href={brand ? "/candlescience" : "/?catalog=1"}>Сбросить</Link>
          <span>Найдено {matches.length}</span>
        </form>
      )}
      {!!matches.length && (
        <CatalogGrid initial={view}>{cards(matches)}</CatalogGrid>
      )}
      {brand && <div className="brandIntro" data-brand-banner>
          {page.cover &&
            photo(
              page.cover,
              "Канистры ароматических масел CandleScience на столе",
              false,
            )}
          <p>{page.description}</p>
      </div>}
    </main></PublicStore>
  );
}

export function ShopHeader({logo,q="",active}:{logo?:string;q?:string;active?:string}){return (
      <header>
        <Link className="word" href="/">
          {photo(logo, "SCENTORY")}
        </Link>
        <nav>
          <Link className={active==="catalog"?"current":undefined} href="/?catalog=1">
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
          <Link className={active==="delivery"?"current":undefined} href="/paydelivery">Оплата и доставка</Link>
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
)}
