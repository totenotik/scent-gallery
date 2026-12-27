import { GuideFooter } from "./GuideFooter";
import Link from "next/link";
import type { ReactNode } from "react";
import { PublicStore } from "@/components/PublicStore";
import { BreadcrumbSchema, JsonLd } from "@/components/ProductSchema";
import { canonicalStorefront } from "@/app/storefront-host";
import type { Material } from "../materials";
import "../hub.css";
import "./reading.css";

const host = "https://scentory.ru";
export function articleMetadata({
  path,
  title,
  description,
  h1,
  cover,
  coverAlt,
}: Material) {
  const url = host + path;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      url,
      title: h1,
      description,
      type: "article" as const,
      images: [{ url: host + cover, alt: coverAlt }],
    },
  };
}
export async function Reading({
  item,
  searchParams,
  children,
}: {
  item: Material;
  searchParams: PageProps<"/guide">["searchParams"];
  children: ReactNode;
}) {
  const { path, h1, crumb, description, cover } = item;
  await canonicalStorefront(path, searchParams);
  return (
    <PublicStore active="guide">
      <main className="shop">
        <nav className="crumbs articleCrumbs" aria-label="Хлебные крошки">
          <Link href="/">Главная</Link>
          <Link href="/guide">Гид по ароматам</Link>
          <span aria-current="page">{crumb}</span>
        </nav>
        <article className="deliveryInfo guideArticle sg">
          <BreadcrumbSchema
            links={[
              ["Главная", "/"],
              ["Гид по ароматам", "/guide"],
              [h1, path],
            ]}
          />
          <JsonLd
            value={{
              "@type": "Article",
              headline: h1,
              description,
              mainEntityOfPage: host + path,
              image: host + cover,
              inLanguage: "ru-RU",
              author: {
                "@type": "Organization",
                name: "SCENTORY",
                url: host + "/",
              },
            }}
          />
          <h1>{h1}</h1>
          {children}
        </article>
        <GuideFooter path={path} />
      </main>
    </PublicStore>
  );
}

type Answer = string | { href: string; label: string };
export function Questions({ items }: { items: [string, Answer[]][] }) {
  return (
    <>
      <JsonLd
        value={{
          "@type": "FAQPage",
          mainEntity: items.map(([name, answer]) => ({
            "@type": "Question",
            name,
            acceptedAnswer: {
              "@type": "Answer",
              text: answer
                .map((part) => (typeof part === "string" ? part : part.label))
                .join(""),
            },
          })),
        }}
      />
      {items.map(([question, answer]) => (
        <details key={question}>
          <summary>{question}</summary>
          <p>
            {answer.map((part, i) =>
              typeof part === "string" ? (
                part
              ) : (
                <Link prefetch={false} key={i} href={part.href}>
                  {part.label}
                </Link>
              ),
            )}
          </p>
        </details>
      ))}
    </>
  );
}
