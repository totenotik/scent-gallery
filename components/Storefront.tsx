import { PublicStore } from "./PublicStore";
import { groups, photo } from "./ShopHeader";
import { CatalogGrid } from "./CatalogCards";
import { matchesOil } from "@/lib/oil";
import Link from "next/link";
import { listing, cards } from "./Listing";
export type Query = Promise<Record<string, string | string[] | undefined>>;
export default async function Storefront({
  brand = false,
  query,
}: {
  brand?: boolean;
  query: Query;
}) {
  const { page, products, banners, winterSection } = await listing(
    brand ? 1 : 0,
  );
  const params = await query;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 120) : "";
  const matches = products.filter((p) => matchesOil(p, q));
  const view =
    params.view === "compact" || params.view === "list" ? params.view : "large";
  const filtered = Boolean(
    q || params.catalog === "1" || params.note || params.group,
  );
  const title = q ? "Поиск по каталогу" : "Каталог";
  return (
    <PublicStore q={q} active="catalog">
      <main className="shop">
        {(brand || filtered) && (
          <nav className="crumbs" aria-label="Хлебные крошки">
            <Link href="/">Главная</Link>
            {(brand || title !== "Каталог") && (
              <Link href="/?catalog=1">Каталог</Link>
            )}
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
        {q && (
          <div className="results">
            <h1>Поиск по каталогу</h1>
            <p>Запрос «{q}»</p>
            {!matches.length && <p>По запросу ничего не найдено.</p>}
          </div>
        )}
        {!!matches.length && (
          <CatalogGrid
            key={JSON.stringify([
              params.group,
              params.family,
              params.facet,
              params.season,
              params.note,
              q,
            ])}
            initial={view}
            params={params}
            facets={matches.map((p) => ({
              family: p.family || [],
              facet: p.facet || [],
              season: p.season || [],
              group: [
                ...p.sections,
                ...(p.season?.includes("winter") ||
                (winterSection && p.sections.includes(winterSection))
                  ? ["winter"]
                  : []),
              ],
              note: [
                ...new Set([
                  ...(p.top || []),
                  ...(p.heart || []),
                  ...(p.base || []),
                ]),
              ],
            }))}
          >
            {cards(matches)}
          </CatalogGrid>
        )}
        {brand && (
          <div className="brandIntro" data-brand-banner>
            {page.cover &&
              photo(
                page.cover,
                "Канистры ароматических масел CandleScience на столе",
                false,
              )}
            <p>{page.description}</p>
          </div>
        )}
      </main>
    </PublicStore>
  );
}
