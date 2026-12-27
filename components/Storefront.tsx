import { Questions, HomeGuide } from "./Guides";
import { BrandBanner } from "./BrandBanner";
import { CatalogName } from "./FilterGrid";
import { catalogPage } from "./catalogPage";
import { notFound } from "next/navigation";
import { BreadcrumbSchema, OrganizationSchema, WebsiteSchema, CatalogSchema } from "./ProductSchema";
import { PublicStore } from "./PublicStore";
import { Collections } from "./Collections";
import { NearPicture } from "./NearPicture";
import { photo } from "./ShopHeader";
import { CatalogGrid } from "./FilterGrid";
import { searchProducts } from "./searchHit";
import Link from "next/link";
import { listing } from "./Listing";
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
  const {data,productsOnPage} = catalogPage(matches,params);
  if (data.page > 1 && !data.items.length) notFound();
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
        {!filtered && !overview && !params.quick && !params.sort && !params.category && !params.family &&
          !params.facet && !params.purpose && <CatalogSchema name={page.name} products={productsOnPage} />}
        {!brand && filtered && !q && <BreadcrumbSchema links={crumbs} />}
        {params.category === "oils" && !params.group && !params.season && (
          <>
            <link rel="preload" as="image" href="/collections/all-480.webp" media="(max-width:500px)" fetchPriority="high" />
            <link rel="preload" as="image" href="/collections/all-bg.webp" media="(width > 500px)" fetchPriority="high" />
          </>
        )}
        {!brand && filtered && !q && <h1 className="sr-only">{allCatalog ? <CatalogName /> : "Каталог"}</h1>}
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
              allCatalog, data.page, params.quick, params.sort,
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
                <NearPicture>{photo("82db0491-4afc-4aea-811d-50f820f457bf", "Канистры с маслами CandleScience", false, "banner")}</NearPicture>
              </div>
            )}
            afterCatalog={!filtered && !overview && !params.category &&
              !params.family && !params.facet && !params.purpose && (
                brand ? <Questions faq={page.faq} /> : <HomeGuide products={products} />
              )}
            initial={view}
            params={params}
            source={brand ? "brand" : "home"}
            data={data}
          />
        )}
      </main>
    </PublicStore>
  );
}
