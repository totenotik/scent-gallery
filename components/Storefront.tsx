import { Questions, HomeGuide } from "./Guides";
import { BrandBanner } from "./BrandBanner";
import { CatalogName } from "./FilterGrid";
import { productPurposes } from "./Bases";
import { BreadcrumbSchema, OrganizationSchema, WebsiteSchema, CatalogSchema } from "./ProductSchema";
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
  const overview = brand && params.collections === "1";
  const allCatalog = params.catalog === "1" && !q && !brand;
  const crumbs: [string, string][] = [["Главная", "/"], ["Каталог", "/?catalog=1"]];
  if (allCatalog) {
    if (params.category === "oils") crumbs.push(["Ароматические масла", "/?catalog=1&category=oils"]);
    else if (params.category === "bases") crumbs.push(["Основы и добавки", "/?catalog=1&category=bases"]);
    else crumbs.push(["Все товары", "/?catalog=1&view=" + view]);
  }
  return (
    <PublicStore q={q} active={brand || params.category === "oils" ? "oils" : "catalog"}>
      <main className="shop">
        {!brand && !filtered && <><WebsiteSchema /><OrganizationSchema logo={banners.header} /></>}
        {!filtered && !overview && !params.sort && !params.category && !params.family &&
          !params.facet && !params.purpose && <CatalogSchema name={page.name} products={matches} />}
        {!brand && filtered && !q && <BreadcrumbSchema links={crumbs} />}
        {params.category === "oils" && !params.group && !params.season && (
          <>
            <link rel="preload" as="image" href="/collections/all-480.webp" media="(max-width:500px)" fetchPriority="high" />
            <link rel="preload" as="image" href="/collections/all-bg.webp" media="(width > 500px)" fetchPriority="high" />
          </>
        )}
        {brand && !q && <h1 className="sr-only">{overview ? "Коллекции CandleScience" : page.name}</h1>}
        {(brand || filtered) && (
          <nav className="crumbs" aria-label="Хлебные крошки">
            <Link href="/">Главная</Link>
            {(brand || q || allCatalog) && (
              <Link href="/?catalog=1">Каталог</Link>
            )}
            <span aria-current="page">{overview ? "Коллекции CandleScience" : brand ? "CandleScience" : q ? "Поиск по каталогу" : allCatalog ? <CatalogName /> : "Каталог"}</span>
          </nav>
        )}
        {!brand && !filtered && (
            <h1 className="hero">
              {page.cover === "5bb1b0f3-122a-443c-9a8b-c660f3c2f428" ? (
                <>
                  {photo(page.cover, "Мир ароматических масел · CandleScience · США", true, "banner")}
                  <a className="heroAction" href="/candlescience" aria-label="В каталог" />
                </>
              ) : (
                <a href="/candlescience">
                  {photo(
                    page.cover,
                    "Мир ароматических масел · CandleScience · США — В каталог",
                    true,
                    "banner",
                  )}
                </a>
              )}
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
              allCatalog,
              view,
              params.collections,
              params.category,
              params.purpose,
              params.group,
              params.brand,
              params.family,
              params.facet,
              params.season,
              params.note,
              q,
            ])}
            collectionTiles={overview && <Collections />}
            brandLogo={banners.logo && photo(banners.logo, "CandleScience")}
            brandBanner={brand && !overview && page.cover && !q && !params.note && (
              <div className="brandHero">
                <BrandBanner cover={page.cover} />
              </div>
            )}
            belowGrid={brand && (
              <div className="brandIntro" data-brand-banner>
                {photo("82db0491-4afc-4aea-811d-50f820f457bf", "Канистры с маслами CandleScience", false, "banner")}
              </div>
            )}
            afterCatalog={!filtered && !overview && !params.category &&
              !params.family && !params.facet && !params.purpose && (
                brand ? <Questions faq={page.faq} /> : <HomeGuide products={products} />
              )}
            initial={view}
            params={params}
            sortRows={matches.map(p=>({
              name:p.name, skus:p.variants.map(v=>v.sku),
              prices:p.variants.filter(v=>v.stock!==0).map(v=>v.price),
            }))}
            facets={matches.map((p) => ({
              purpose: productPurposes(p.product_id),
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
            {cards(matches, !brand || filtered || overview)}
          </CatalogGrid>
        )}
      </main>
    </PublicStore>
  );
}
