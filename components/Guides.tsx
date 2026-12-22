import Link from "next/link";
import { type Product, type Faq, pathOf } from "@/lib/catalog";
import { catalog } from "@/lib/store";
import { cover } from "./Listing";
import { JsonLd } from "./ProductSchema";
import { QuestionList } from "./Question";
import "./guides.css";

export function Questions({ faq }: { faq?: Faq }) {
  const rows = faq?.items.filter((item) => item.visible);
  if (!faq || !rows?.length) return null;
  const db = catalog();
  const paths = new Set([
    ...db.pages.map(pathOf),
    ...db.products.filter((p) => p.visible).map(pathOf),
  ]);
  // Only link to published catalog routes. Render all other input as text.
  function answer(text: string) {
    return text.split(/(\[[^\]\n]+\]\([^)\n]+\))/g).map((part, i) => {
      const match = /^\[([^\]\n]+)\]\(([^)\n]+)\)$/.exec(part);
      if (!match) return { text: part, node: part };
      const [, label, href] = match;
      const node = paths.has(href) ? (
        <Link key={i} href={href} prefetch={false}>
          {label}
        </Link>
      ) : (
        label
      );
      return { text: label, node };
    });
  }
  const pairs = rows.map((row) => ({
    question: row.question,
    parts: answer(row.answer),
  }));
  return (
    <>
      <JsonLd
        value={{
          "@type": "FAQPage",
          mainEntity: pairs.map(({ question, parts }) => ({
            "@type": "Question",
            name: question,
            acceptedAnswer: {
              "@type": "Answer",
              text: parts.map((part) => part.text).join(""),
            },
          })),
        }}
      />
      <QuestionList
        title={faq.title}
        rows={pairs.map(({ question, parts }) => ({
          question,
          answer: parts.map((part) => part.node),
        }))}
      />
    </>
  );
}

const oils = [
  {
    id: "ba00fbaf-1207-54c7-a0e3-d62c491f2b6a",
    name: "Голубая Ель",
    body: "Свежая хвоя с прохладной мятой и эвкалиптом. В основе аромата — кедр и амбра.",
  },
  {
    id: "28a9fa31-bd3d-5b9b-a1a9-1a86e9bf9dda",
    name: "Кашемировая Слива",
    body: "Сочная слива и черешня с лёгкой цитрусовой нотой. В основе — ваниль и мягкий мускус.",
  },
];
const steps = [
  [
    "Начните с любимой ноты",
    "Загляните в раздел «Пирамида нот» в карточке аромата. Если любите запах леса, ищите ель или кедр. Для сладкой свечи присмотритесь к ванили и черешне.",
  ],
  [
    "Проверьте, подходит ли отдушка для воска",
    "Откройте в карточке раздел «Рекомендуемые концентрации» и найдите строку «Свечи». Сверьте её с инструкцией к вашему воску.",
  ],
  [
    "Сделайте пробную свечу",
    "Начните с небольшой фасовки. После выдержки воска оцените аромат застывшей свечи, а затем зажгите её и сравните, как изменился запах.",
  ],
];

export function HomeGuide({ products }: { products: Product[] }) {
  const pair = oils.flatMap((oil) => {
    const product = products.find((p) => p.visible && p.product_id === oil.id);
    return product ? [{ ...oil, product }] : [];
  });
  return (
    <div className="homeGuide">
      {pair.length === 2 && (
        <section>
          <h2>Отдушки для свечей</h2>
          <p>
            Какой аромат вы хотите почувствовать, когда зажжёте свечу? Сравните
            две отдушки CandleScience с разным характером.
          </p>
          <div className="guidePair">
            {pair.map(({ product, name, body }) => (
              <Link
                key={product.product_id}
                href={pathOf(product)}
                prefetch={false}
              >
                {cover(product.cover, "")}
                <div>
                  <h3>{name}</h3>
                  <p>{body}</p>
                </div>
              </Link>
            ))}
          </div>
          <Link href="/candlescience" prefetch={false}>
            Все отдушки CandleScience →
          </Link>
        </section>
      )}
      <section>
        <h2>Как выбрать отдушку</h2>
        <ol>
          {steps.map(([title, body]) => (
            <li key={title}>
              <h3>{title}</h3>
              <p>{body}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
