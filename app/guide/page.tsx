import { canonicalStorefront } from "@/app/storefront-host";
import Link from "next/link";
import { PublicStore } from "@/components/PublicStore";
import Image from "next/image";
import { Topics } from "./Topics";
import { articlePath, articleTitle } from "./article";
import "./hub.css";
import { BreadcrumbSchema } from "@/components/ProductSchema";
import { listing } from "@/components/Listing";
import { pathOf } from "@/lib/catalog";

const title = "Гид по ароматам";
export const metadata = {
  title: "Как выбрать отдушку для свечей и диффузоров | SCENTORY",
  description:
    "Сравните хвойные и пряные отдушки CandleScience. Рассчитайте массу отдушки для свечи и узнайте, как проверить смесь на пробном образце.",
  alternates: { canonical: "https://scentory.ru/guide" },
};

export default async function Guide({ searchParams }: PageProps<"/guide">) {
  await canonicalStorefront("/guide", searchParams);
  const { products } = await listing(1);
  function oil(id: string, name: string) {
    const product = products.find((p) => p.product_id === id);
    return product ? (
      <Link prefetch={false} href={pathOf(product)}>
        {name}
      </Link>
    ) : (
      name
    );
  }
  return (
    <PublicStore active="guide">
      <main className="shop">
        <nav className="crumbs" aria-label="Хлебные крошки">
          <Link href="/">Главная</Link>
          <span aria-current="page">{title}</span>
        </nav>
        <div className="guideHub">
          <h1>{title}</h1>
          <BreadcrumbSchema
            links={[
              ["Главная", "/"],
              [title, "/guide"],
            ]}
          />
          <Topics
            feature={
              <section className="guideHero">
                <Image
                  src="/bases-diffuser.webp"
                  loading="eager"
                  fetchPriority="high"
                  unoptimized
                  width={672}
                  height={840}
                  alt="Диффузор с деревянными палочками"
                />
                <div>
                  <small>Основы и добавки</small>
                  <h2>{articleTitle}</h2>
                  <p>
                    Почему одна смесь быстрее поднимается по палочкам, а другая
                    быстрее испаряется? Разберём, как сравнить две основы с
                    одной отдушкой.
                  </p>
                  <div className="guideActions">
                    <Link href={articlePath}>Читать статью →</Link>
                    <Link href="/bases#compare">Сравнить основы</Link>
                  </div>
                </div>
              </section>
            }
            entries={[
              {
                topic: "Свечи",
                content: (
                  <details>
                    <summary>
                      <h2>
                        <small>Свечи</small>Как выбрать отдушку для свечи
                      </h2>
                    </summary>
                    <p>
                      Начните с того, какой запах хотите получить при горении.
                      Например, для фруктовой свечи с мягкой ванильной основой
                      подойдёт{" "}
                      {oil(
                        "28a9fa31-bd3d-5b9b-a1a9-1a86e9bf9dda",
                        "«Кашемировая Слива»",
                      )}
                      , а для аромата выпечки с пряностями —{" "}
                      {oil(
                        "9285c9e4-cbe3-5e7a-9afc-7d10b819de3d",
                        "«Штрудель и Специи»",
                      )}
                      . В карточке проверьте строку «Свечи» и сравните диапазон
                      с инструкцией к воску.
                    </p>
                  </details>
                ),
              },
              {
                topic: "Библиотека ароматов",
                content: (
                  <details>
                    <summary>
                      <h2>
                        <small>Библиотека ароматов</small>Чем отличаются хвойные
                        ароматы CandleScience
                      </h2>
                    </summary>
                    <p>
                      {oil(
                        "ba00fbaf-1207-54c7-a0e3-d62c491f2b6a",
                        "«Голубая Ель»",
                      )}{" "}
                      напоминает свежую ветку. Мята и эвкалипт подчёркивают
                      прохладу хвои. В{" "}
                      {oil(
                        "bda460b3-6ca4-5be0-a928-d667deaea426",
                        "«Рождественском Очаге»",
                      )}{" "}
                      сосна и пихта звучат вместе с апельсиновой цедрой, корицей
                      и имбирём. Для сравнения сделайте две пробные свечи в
                      одинаковых ёмкостях с одним воском и фитилём.
                    </p>
                  </details>
                ),
              },
              {
                topic: "Калькуляторы",
                content: (
                  <details>
                    <summary>
                      <h2>
                        <small>Калькуляторы</small>Сколько отдушки нужно на 100
                        г воска
                      </h2>
                    </summary>
                    <p>
                      При дозировке 6% от массы воска на 100 г воска понадобится
                      6 г отдушки. Получится 106 г смеси. Для другой партии
                      умножьте массу воска на процент и разделите на 100.
                    </p>
                    <p>
                      Если в инструкции проценты даны от массы готовой смеси,
                      расчёт меняется. На 100 г смеси при тех же 6% возьмите 94
                      г воска и 6 г отдушки. Это примеры расчёта. Допустимая
                      доля зависит от воска и конкретной отдушки.
                    </p>
                  </details>
                ),
              },
              {
                topic: "Диффузоры",
                content: (
                  <details>
                    <summary>
                      <h2>
                        <small>Диффузоры</small>Как подобрать отдушку для
                        диффузора
                      </h2>
                    </summary>
                    <p>
                      Откройте «Диффузоры с палочками» в карточке. Сверьте
                      рекомендации производителя для выбранной базы и
                      действующий сертификат IFRA для нужного применения. Предел
                      IFRA не гарантирует растворимость. Если применение не
                      одобрено, выберите другой аромат.
                    </p>
                    <p>
                      Перед большой партией проверьте небольшую пробу с
                      выбранной <Link href="/bases">основой для диффузора</Link>
                      . Оцените прозрачность, отсутствие расслоения и то, как
                      жидкость поднимается по палочкам.
                    </p>
                  </details>
                ),
              },
              {
                topic: "Библиотека ароматов",
                content: (
                  <details>
                    <summary>
                      <h2>
                        <small>Библиотека ароматов</small>Как сравнить сочетания
                        ароматов
                      </h2>
                    </summary>
                    <p>
                      Нанесите каждый аромат на отдельную бумажную полоску.
                      Сначала оцените их по одному, затем поднесите полоски
                      вместе. Чтобы понять, какой оттенок хочется усилить, одну
                      из полосок слегка отодвиньте. Запишите впечатления сразу и
                      после того, как верхние ноты ослабеют.
                    </p>
                    <p>
                      Для изделия учитывайте ограничения на всю композицию.
                      Складывать допустимые максимумы отдельных отдушек нельзя.
                      Проверьте безопасность смеси у поставщика и протестируйте
                      готовое изделие.
                    </p>
                  </details>
                ),
              },
              {
                topic: "Библиотека ароматов",
                content: (
                  <details>
                    <summary>
                      <h2>
                        <small>Библиотека ароматов</small>Ароматическое масло и
                        эфирное масло — в чём разница?
                      </h2>
                    </summary>
                    <p>
                      Эфирное масло получают из растительного сырья. Отдушка
                      может содержать целый набор ароматических веществ и
                      передавать запах кофе, выпечки или леса. Название
                      «ароматическое масло» само по себе не определяет состав
                      или допустимые способы применения.
                    </p>
                    <p>
                      В{" "}
                      <Link href="/candlescience">каталоге CandleScience</Link>{" "}
                      выберите аромат и откройте его документы. Допустимые
                      концентрации для свечей, мыла и парфюмерии могут
                      различаться.
                    </p>
                  </details>
                ),
              },
            ]}
          />
        </div>
      </main>
    </PublicStore>
  );
}
