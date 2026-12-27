import Image from "next/image";
import Link from "next/link";
import { type Product, type Faq, pathOf } from "@/lib/catalog";
import { catalog } from "@/app/storefrontCatalog";
import { cover } from "./Listing";
import { JsonLd } from "./ProductSchema";
import { QuestionList } from "./Question";
import guide from "@/app/bases/guide.json";
import "./guides.css";

function linkedText() {
  const db = catalog();
  const paths = new Set([
    "/guide",
    ...db.pages.map(pathOf),
    ...db.products.filter((p) => p.visible).map(pathOf),
  ]);
  // Only link to published catalog routes. Render all other input as text.
  return function answer(text: string) {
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
  };
}

export function BasesGuide({ faq, children }: { faq?: Faq; children: React.ReactNode }) {
  const format = linkedText();
  return (
    <>
      <section className="homeGuide basesGuide">
        <h2>{guide.heading}</h2>
        <Image
          className="basesDiffuser"
          fetchPriority="low"
          src="/bases-diffuser.webp"
          width={672}
          height={840}
          unoptimized
          alt="Стеклянный диффузор с пятью деревянными палочками"
        />
        <div>
          {guide.paragraphs.map((text) => (
            <p key={text}>{format(text).map((part) => part.node)}</p>
          ))}
        </div>
      </section>
      {children}
      <Questions faq={faq} schema={false} />
    </>
  );
}

export function Questions({ faq, schema = true }: { faq?: Faq; schema?: boolean }) {
  const rows = faq?.items.filter((item) => item.visible);
  if (!faq || !rows?.length) return null;
  const answer = linkedText();
  const pairs = rows.map((row) => ({
    question: row.question,
    parts: answer(row.answer),
  }));
  return (
    <>
      {schema && <JsonLd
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
      />}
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
const stepIcons = [
  <path key="sprig" d="M5 26C11 20 17 14 22 6M10 21C4 21 3 16 3 12c6 1 9 4 7 9ZM14 17c0 5 5 7 11 4-3-5-7-6-11-4ZM15 14c-5-2-5-7-3-10 4 2 6 6 3 10ZM18 11C18 6 22 3 28 3c-1 6-5 9-10 8Z" />,
  <path key="pipette" d="m18 7 3-3a4 4 0 0 1 5.7 5.7l-3 3M17 6l8 8-2.5 2.5-8-8L17 6ZM16 10 6 20l-1 5 5-1 10-10M10 16h8M23 20c-1 2-3.5 4-3.5 6a3.5 3.5 0 0 0 7 0c0-2-2.5-4-3.5-6Z" />,
  <path key="candle" d="M16 12c-5-2-2-6 1-10 0 4 6 7-1 10Zm0 0v5M7 16q9-4 18 0v11q-9 4-18 0Zm0 0q9 4 18 0M10 21v4M8 9 6 7m18 2 2-2" />,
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
          {steps.map(([title, body], index) => (
            <li key={title}>
              <span className="guideStep" aria-hidden="true">
                <svg width="30" height="30" viewBox="0 0 32 32" fill="none" stroke="currentColor"
                  strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">{stepIcons[index]}</svg>
              </span>
              <h3>{title}</h3>
              <p>{body}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
