import { BreadcrumbSchema } from "@/components/ProductSchema";
import { connection } from "next/server";
import Link from "next/link";
import { catalog } from "@/lib/store";
import { bases, basesSection } from "@/components/Bases";
import { cards } from "@/components/Listing";
import { PublicStore } from "@/components/PublicStore";

import { seo } from "@/lib/catalog";
import { photo } from "@/components/ShopHeader";

export async function generateMetadata() {
  await connection();
  return seo(catalog().pages[2]);
}

export default async function BasesPage() {
  await connection();
  const data = catalog();
  const page = data.pages[2];
  const section = basesSection(data.sections);
  const items = data.products.filter(p => p.visible && section && p.sections.includes(section.id));
  return (
    <PublicStore active={bases.id}>
      <main className="shop">
        <BreadcrumbSchema links={[["Главная", "/"], [page.name, bases.path]]} />
        <nav className="crumbs" aria-label="Хлебные крошки">
          <Link href="/">Главная</Link>
          <span aria-current="page">{page.name}</span>
        </nav>
        <div className="catalogArea basesPage" data-view="large">
          <div className="basesIntro">
            <div><h1>{page.name}</h1><p>{page.description}</p></div>
            {page.cover && photo(page.cover, page.name, true)}
          </div>
          {items.length ? (
            <div className="grid">{cards(items)}</div>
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
      </main>
    </PublicStore>
  );
}
