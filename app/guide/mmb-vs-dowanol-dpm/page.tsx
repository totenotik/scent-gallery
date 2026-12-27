import { GuideFooter } from "../_reading/GuideFooter";
import { canonicalStorefront } from "@/app/storefront-host";
import { TestTubes } from "lucide-react";
import { Factors } from "./Factors";
import Link from "next/link";
import { connection } from "next/server";
import { PublicStore } from "@/components/PublicStore";
import { BreadcrumbSchema, JsonLd } from "@/components/ProductSchema";
import { Material } from "@/app/bases/Materials";
import { articlePath, articleTitle } from "../article";
import "../hub.css";

const url = "https://scentory.ru" + articlePath;
const description =
  "Как сравнить MMB Kuraray и DOWANOL DPM с одной отдушкой, оценить работу палочек и измерить расход диффузора. Когда уместен DPG.";
export const metadata = {
  title: "ММБ или Дованол для диффузора — сравнение основ | SCENTORY",
  description,
  alternates: { canonical: url },
  openGraph: {
    type: "article",
    title: articleTitle,
    description,
    url,
    images: ["https://scentory.ru/bases-diffuser.webp"],
  },
};
export default async function Article({ searchParams }: PageProps<"/guide/mmb-vs-dowanol-dpm">) {
  await canonicalStorefront(articlePath, searchParams);
  await connection();
  return (
    <PublicStore active="guide">
      <main className="shop">
        <nav className="crumbs articleCrumbs" aria-label="Хлебные крошки">
          <Link href="/">Главная</Link>
          <Link href="/guide">Гид по ароматам</Link>
          <span aria-current="page">ММБ или Дованол</span>
        </nav>
        <article className="deliveryInfo guideArticle">
          <BreadcrumbSchema
            links={[
              ["Главная", "/"],
              ["Гид по ароматам", "/guide"],
              [articleTitle, articlePath],
            ]}
          />
          <JsonLd
            value={{
              "@context": "https://schema.org",
              "@type": "Article",
              headline: articleTitle,
              description,
              mainEntityOfPage: url,
              image: "https://scentory.ru/bases-diffuser.webp",
              inLanguage: "ru-RU",
              author: {
                "@type": "Organization",
                name: "SCENTORY",
                url: "https://scentory.ru/",
              },
            }}
          />
          <h1>{articleTitle}</h1>
          <p>
            Если в цветочной композиции легко потерять тонкую верхнюю ноту,
            начните с ММБ и оцените запах самой основы на отдельной бумажной
            полоске. Если жидкость с трудом поднимается по палочкам, поставьте
            рядом вторую пробу на Дованоле. Одна и та же отдушка может
            по-разному вести себя в этих двух основах.
          </p>
          <h2>Чем отличаются MMB, DOWANOL DPM и DPG</h2>
          <p>
            У <Material id="MMB">MMB Kuraray</Material> слабый собственный
            запах. У <Material id="DPM">DOWANOL DPM</Material> проверьте,
            различим ли в вашей композиции технический оттенок. Сравните чистые
            основы на разных полосках, затем повторите сравнение с отдушкой. Так
            легче понять, откуда появилась посторонняя нота.
          </p>
          <p>
            <Material id="DPG">Дипропиленгликоль (DPG)</Material> используют для
            разведения душистых веществ. Он значительно более вязкий. Если
            отдушка уже содержит DPG, учтите это при подборе основы. Добавив ещё
            растворителя, можно изменить подачу смеси по палочкам.
          </p>
          <h2>Почему летучесть и расход отличаются</h2>
          <Factors />
          <p>
            <Link href="/bases#compare">Сравнить свойства основ при 20 °C</Link>
          </p>
          <h2 id="test" className="methodTitle">
            <TestTubes aria-hidden="true" />
            Как провести сравнительный тест
          </h2>
          <ol>
            <li>
              Проверьте назначение отдушки для диффузоров с палочками, документы
              IFRA и рекомендации поставщиков. Выберите допустимую для обеих
              проб долю отдушки. Предел IFRA сам по себе не подтверждает
              растворимость.
            </li>
            <li>
              Подпишите два одинаковых флакона. В первом приготовьте смесь на
              MMB, во втором на DPM. Сохраните одинаковыми начальную массу
              смеси, отдушку и её долю. Проверьте прозрачность и отсутствие
              расслоения.
            </li>
            <li>
              Установите одинаковое количество новых палочек одной длины,
              толщины и материала. Взвесьте каждый флакон вместе с содержимым и
              палочками. Запишите массу, время и температуру.
            </li>
            <li>
              Выдержите обе пробы при одинаковом обдуве вдали от нагревателей.
              Не меняйте и не переворачивайте палочки, не доливайте жидкость.
              Повторите взвешивание через одинаковое число полных суток.
            </li>
          </ol>
          <div className="testNotes" role="note" aria-labelledby="notesHeading">
            <h3 id="notesHeading">Что записать в журнал</h3>
            <p>
              Для каждого интервала отметьте массу в начале и конце, состояние
              палочек, появление осадка и характер аромата на одном и том же
              расстоянии. Если две пробы стоят рядом, оценивайте запах каждой по
              отдельности, проветривая помещение между оценками.
            </p>
            <p>
              <Link href="/bases#consumption">
                Рассчитать средний расход в граммах за сутки
              </Link>
              . Повторите замер ещё раз. Расход может меняться по мере испарения
              компонентов, поэтому по первой неделе трудно предсказать дату,
              когда флакон опустеет.
            </p>
          </div>
          <h2 className="methodTitle">
            <svg
              aria-hidden="true"
              className="reedIcon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M11 10 5 3m7 7V1.5M13 10l6-7M9 10h6M10 10v2l-4 2v6a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-6l-4-2v-2" />
              <path d="M6 17c4-2 8 2 12 0" />
            </svg>
            Как доработать авторскую базу
          </h2>
          <p>
            Сохраните удачный образец для сравнения. В следующей пробе измените
            только один параметр, например число палочек. Если одновременно
            заменить основу и палочки, вы не узнаете, что именно повлияло на
            результат. Перед смешиванием разных основ получите подтверждение
            совместимости конкретных марок у поставщиков.
          </p>
          <p>
            <Link href="/bases">Перейти к основам и добавкам</Link>
          </p>
        </article>
        <GuideFooter path={articlePath} />
      </main>
    </PublicStore>
  );
}
