import { canonicalStorefront } from "@/app/storefront-host";
import Link from "next/link";
import { PublicStore } from "@/components/PublicStore";
import Image from "next/image";
import diffuser from "./_reading/previews/diffuser.avif";
import { Topics } from "./Topics";
import { articlePath, articleTitle } from "./article";
import "./hub.css";
import { BreadcrumbSchema } from "@/components/ProductSchema";
import { materials } from "./materials";
import { Motion } from "./_reading/Motion";
import { Cover } from "./_reading/Cover";

const title = "Гид по ароматам";
export const metadata = {
  title: "Как выбрать отдушку для свечей и диффузоров | SCENTORY",
  description:
    "Сравните хвойные и пряные отдушки CandleScience. Рассчитайте массу отдушки для свечи и узнайте, как проверить смесь на пробном образце.",
  alternates: { canonical: "https://scentory.ru/guide" },
};

export default async function Guide({ searchParams }: PageProps<"/guide">) {
  await canonicalStorefront("/guide", searchParams);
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
                <Link
                  className="guideCover"
                  href={articlePath}
                  prefetch={false}
                  aria-label={articleTitle}
                >
                  <Motion>
                    <picture>
                      <source type="image/avif" srcSet={diffuser.src} />
                      <Image
                        src="/bases-diffuser.webp"
                        loading="eager"
                        fetchPriority="high"
                        unoptimized
                        width={672}
                        height={840}
                        alt="Диффузор с деревянными палочками"
                      />
                    </picture>
                    <svg
                      viewBox="0 0 300 375"
                      preserveAspectRatio="xMidYMid slice"
                      aria-hidden="true"
                      fill="#fff5df"
                    >
                      <path
                        className="line"
                        d="M124 72C118 46 159 56 184 40S216 20 224 6"
                        fill="none"
                        stroke="#fff5df"
                        pathLength="1"
                      />
                      <circle className="rise" cx="141" cy="83" r="1.5" />
                      <circle className="rise" cx="167" cy="68" r="1" style={{ animationDelay: "0.35s" }} />
                      <circle className="rise" cx="189" cy="62" r="1.3" style={{ animationDelay: "0.7s" }} />
                    </svg>
                  </Motion>
                </Link>
                <div>
                  <small>Основы и добавки</small>
                  <h2>{articleTitle}</h2>
                  <p>
                    Почему одна смесь быстрее поднимается по палочкам, а другая
                    быстрее испаряется? Разберём, как сравнить две основы с
                    одной отдушкой.
                  </p>
                  <div className="guideActions">
                    <Link className="guideRead" href={articlePath} prefetch={false}>
                      Читать статью →
                    </Link>
                    <Link href="/bases#compare">Сравнить основы</Link>
                  </div>
                </div>
              </section>
            }
            entries={Object.values(materials).map((item, index) => ({
              topic: item.category,
              content: (
                <>
                  <h2>
                    <small>{item.category}</small>
                    {item.h1}
                  </h2>
                  <div className="guideTeaser">
                    <Link
                      className="guideCover"
                      href={item.path}
                      prefetch={false}
                      aria-label={item.h1}
                    >
                      <Cover item={item} firstRow={index < 2} />
                    </Link>
                    <div>
                      <p>{item.summary}</p>
                      <Link
                        prefetch={false}
                        href={item.path}
                        className="guideRead"
                        aria-label={`Читать статью «${item.h1}»`}
                      >
                        Читать статью →
                      </Link>
                    </div>
                  </div>
                </>
              ),
            }))}
          />
        </div>
      </main>
    </PublicStore>
  );
}
