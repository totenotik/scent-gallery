import { canonicalStorefront } from "@/app/storefront-host";
import { Comparison } from "./Comparison";
import { basesContent } from "./content";
import { BasesGuide } from "@/components/Guides";
import { BreadcrumbSchema, CatalogSchema } from "@/components/ProductSchema";
import { connection } from "next/server";
import Link from "next/link";
import { catalog } from "@/lib/store";
import { CatalogGrid } from "@/components/FilterGrid";
import { bases, basesSection, productPurposes } from "@/components/Bases";
import { cards } from "@/components/Listing";
import { PublicStore } from "@/components/PublicStore";

import { seo } from "@/lib/catalog";
import { photo } from "@/components/ShopHeader";

export async function generateMetadata() {
  await connection();
  return seo(basesContent(catalog().pages[2]));
}

export default async function BasesPage({ searchParams }: PageProps<"/bases">) {
  await canonicalStorefront("/bases", searchParams);
  const {view, sort, purpose} = await searchParams;
  await connection();
  const data = catalog();
  const page = basesContent(data.pages[2]);
  const section = basesSection(data.sections);
  const items = data.products.filter(p => p.visible && section && p.sections.includes(section.id));
  return (
    <PublicStore active={bases.id}>
      <main className="shop">
        {!sort && !purpose && <CatalogSchema products={items} name={page.name} />}
        <BreadcrumbSchema links={[["Главная", "/"], [page.name, bases.path]]} />
        <nav className="crumbs" aria-label="Хлебные крошки">
          <Link href="/">Главная</Link>
          <span aria-current="page">{page.name}</span>
        </nav>
        <div className="basesPage">
          <div className="basesIntro">
            <div><h1>{page.name}</h1><p>{page.description}</p></div>
            {page.cover && photo(page.cover, page.name, true)}
          </div>
          {items.length ? (
            <CatalogGrid
              materials
              initial={view === "compact" || view === "list" ? view : "large"}
              params={{sort, purpose}}
              facets={items.map(p => ({
                purpose:productPurposes(p.product_id), category:[], group:[], brand:[], family:[], facet:[], note:[],
              }))}
              sortRows={items.map(p => ({
                name:p.name, keywords:p.keywords, skus:p.variants.map(v=>v.sku),
                prices:p.variants.filter(v=>v.stock!==0).map(v=>v.price),
              }))}
            >{cards(items)}</CatalogGrid>
          ) : (
            <section>
              <h2>Какие материалы выбрать</h2>
              <p><strong>Основы</strong> подбирают под готовый продукт. Для духов, диффузора с палочками и спрея нужны разные составы.</p>
              <p><strong>Растворители</strong> помогают равномерно распределить ароматическое масло в смеси.</p>
              <p><strong>Фиксаторы и усилители</strong> используют для работы со стойкостью и интенсивностью аромата.</p>
              <p>Товаров в разделе пока нет. <Link href="/candlescience">Посмотреть ароматические масла</Link></p>
            </section>
          )}
        </div>
      {items.length > 0 && <BasesGuide faq={page.faq}><Comparison /></BasesGuide>}
      </main>
    </PublicStore>
  );
}
