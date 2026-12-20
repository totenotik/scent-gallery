import { BreadcrumbSchema } from "@/components/ProductSchema";
import { connection } from "next/server";
import Link from "next/link";
import { catalog } from "@/lib/store";
import { bases, basesSection } from "@/components/Bases";
import { cards } from "@/components/Listing";
import { PublicStore } from "@/components/PublicStore";

export const metadata = {
  title: bases.title,
  description: bases.description,
  alternates: { canonical: "https://scentory.ru" + bases.path },
};

export default async function BasesPage() {
  await connection();
  const data = catalog();
  const section = basesSection(data.sections);
  const items = data.products.filter(p => p.visible && section && p.sections.includes(section.id));
  return (
    <PublicStore active={bases.id}>
      <main className="shop">
        <BreadcrumbSchema links={[["Главная", "/"], [bases.name, bases.path]]} />
        <nav className="crumbs" aria-label="Хлебные крошки">
          <Link href="/">Главная</Link>
          <span aria-current="page">{bases.name}</span>
        </nav>
        <div className="catalogArea basesPage" data-view="large">
          <h1>{bases.name}</h1>
          <p>{bases.description}</p>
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
