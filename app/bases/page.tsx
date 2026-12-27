import { canonicalStorefront } from "@/app/storefront-host";
import { Comparison } from "./Comparison";
import { basesContent } from "./content";
import { BasesGuide } from "@/components/Guides";
import { BreadcrumbSchema, CatalogSchema } from "@/components/ProductSchema";
import { connection } from "next/server";
import Link from "next/link";
import { catalog } from "@/app/storefrontCatalog";
import { CatalogGrid } from "@/components/FilterGrid";
import { bases, basesSection } from "@/components/Bases";
import { catalogPage } from "@/components/catalogPage";
import { notFound } from "next/navigation";
import { PublicStore } from "@/components/PublicStore";

import { catalogSeo } from "@/components/catalogSeo";
import { photo } from "@/components/ShopHeader";

export async function generateMetadata({ searchParams }: PageProps<"/bases">) {
  await connection();
  return catalogSeo(basesContent(catalog().pages[2]),await searchParams);
}

export default async function BasesPage({ searchParams }: PageProps<"/bases">) {
  await canonicalStorefront("/bases", searchParams);
  const {view, sort, purpose, page: number, quick} = await searchParams;
  const params = {sort,purpose,page:number,quick};
  await connection();
  const data = catalog();
  const page = basesContent(data.pages[2]);
  const section = basesSection(data.sections);
  const items = data.products.filter(p => p.visible && section && p.sections.includes(section.id));
  const {data:result,productsOnPage} = catalogPage(items,params,true);
  if (result.page > 1 && !result.items.length) notFound();
  return (
    <PublicStore active={bases.id}>
      <main className="shop">
        {!sort && !purpose && !quick && <CatalogSchema products={productsOnPage} name={page.name} />}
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
              source="bases" data={result} key={JSON.stringify(params)}
              initial={view === "compact" || view === "list" ? view : "large"}
              params={params}
            />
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
