import { BreadcrumbSchema } from "./ProductSchema";
import { PublicStore } from "./PublicStore";
import { Collections } from "./Collections";
import { photo } from "./ShopHeader";
import { CatalogGrid } from "./CatalogCards";
import { searchProducts } from "./searchHit";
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
  const { page, products, banners } = await listing(
    brand ? 1 : 0,
  );
  const params = await query;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 120) : "";
  const matches = searchProducts(products, q);
  const view =
    params.view === "compact" || params.view === "list" ? params.view : "large";
  const filtered = Boolean(
    q || params.catalog === "1" || params.note || params.brand || params.group || params.season,
  );
  const title = q ? "Поиск по каталогу" : "Каталог";
  return (
    <PublicStore q={q} active="catalog">
      <main className="shop">
        {!brand && filtered && !q && <BreadcrumbSchema links={[["Главная", "/"], ["Каталог", "/?catalog=1"]]} />}
        {brand && !filtered && <link rel="preload" as="image" href="/collections/all-bg.webp" media="not all and (max-width: 1560px) and (min-width: 741px) and (max-resolution: 1dppx)" fetchPriority="high" />}
        {(brand || filtered) && (
          <nav className="crumbs" aria-label="Хлебные крошки">
            <Link href="/">Главная</Link>
            {(brand || title !== "Каталог") && (
              <Link href="/?catalog=1">Каталог</Link>
            )}
            <span aria-current="page">{brand ? "CandleScience" : title}</span>
          </nav>
        )}
        {!brand && !filtered && (
            <h1 className="hero">
              <a href="/candlescience">
                {photo(
                  page.cover,
                  "Мир ароматических масел · CandleScience · США — В каталог",
                  true,
                  true,
                )}
                {page.cover === "5bb1b0f3-122a-443c-9a8b-c660f3c2f428" && <span aria-hidden className="heroAction">В каталог</span>}
              </a>
            </h1>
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
              view,
              params.category,
              params.group,
              params.brand,
              params.family,
              params.facet,
              params.season,
              params.note,
              q,
            ])}
            collectionTiles={brand && !q && !params.note && <Collections />}
            brandLogo={brand && photo(banners.logo, page.name)}
            categoryArt={{
              oils: products.find(p => p.cover && !p.sections.includes("bases-additives"))?.cover,
              bases: products.find(p => p.cover && p.sections.includes("bases-additives"))?.cover,
            }}
            initial={view}
            params={params}
            sortRows={matches.map(p=>({
              name:p.name, skus:p.variants.map(v=>v.sku),
              price:Math.min(...p.variants.map(v=>v.price)),
            }))}
            facets={matches.map((p) => ({
              category: [p.sections.includes("bases-additives") ? "bases" : "oils"],
              brand: p.sections.includes("cs") ? ["cs"] : [],
              family: p.family || [],
              facet: p.facet || [],
              group: [...p.sections, ...(p.season ?? [])],
              note: [
                ...new Set([
                  ...(p.top || []),
                  ...(p.heart || []),
                  ...(p.base || []),
                ]),
              ],
            }))}
          >
            {cards(matches, !brand || filtered)}
          </CatalogGrid>
        )}
        {brand && (
          <div className="brandIntro" data-brand-banner>
            {page.cover &&
              photo(
                page.cover,
                "Канистры ароматических масел CandleScience на столе",
                false,
                true,
              )}
            <p>{page.description}</p>
          </div>
        )}
      </main>
    </PublicStore>
  );
}
