import { seo, type Product } from "@/lib/catalog";
import { packLabel } from "./packLabel";
import { bases } from "./Bases";

const site = "https://scentory.ru";

export function BreadcrumbSchema({ links }: { links: [string, string][] }) {
  return (
    <JsonLd
      value={{
        "@type": "BreadcrumbList",
        itemListElement: links.map(([name, path], index) => ({
          "@type": "ListItem",
          position: index + 1,
          name,
          item: new URL(path, site).href,
        })),
      }}
    />
  );
}

function JsonLd({ value }: { value: Record<string, unknown> }) {
  const json = JSON.stringify({
    "@context": "https://schema.org",
    ...value,
  }).replace(/</g, "\\u003c");
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: json }}
    />
  );
}

export function ProductSchema({ product: p }: { product: Product }) {
  const meta = seo(p);
  const url = meta.alternates.canonical;
  const cs = p.sections.includes("cs");
  const links: [string, string][] = [
    ["Главная", "/"],
    ["Каталог", "/?catalog=1"],
  ];
  if (cs) links.push(["CandleScience", "/candlescience"]);
  else if (p.sections.includes(bases.id)) links.push([bases.name, bases.path]);
  links.push([p.name, url]);
  return (
    <>
      <BreadcrumbSchema links={links} />
      <JsonLd
        value={{
          "@type": "Product",
          "@id": url + "#product",
          url,
          name: p.name,
          productID: p.product_id,
          description: meta.description || undefined,
          image: p.cover ? [site + "/media/" + p.cover] : undefined,
          brand: cs ? { "@type": "Brand", name: "CandleScience" } : undefined,
          offers: p.variants.map((v) => ({
            "@type": "Offer",
            sku: v.sku,
            name: p.name + " · " + packLabel(v),
            url: url + "?variant=" + v.variant_id,
            priceCurrency: "RUB",
            price: (v.price / 100).toFixed(2),
            availability:
              v.stock == null
                ? undefined
                : "https://schema.org/" + (v.stock ? "InStock" : "OutOfStock"),
            seller: { "@type": "Organization", name: "SCENTORY" },
          })),
        }}
      />
    </>
  );
}
