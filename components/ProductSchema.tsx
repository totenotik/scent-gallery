import {
  applications,
  categories,
  keys,
  labels,
  levels,
  range,
} from "@/lib/oil";
import { pathOf, seo, type Product } from "@/lib/catalog";
import { packLabel } from "./packLabel";
import { bases } from "./Bases";

const site = "https://scentory.ru";

const organization = {
  "@type": "Organization",
  "@id": site + "/#organization",
  name: "SCENTORY",
};
export const contacts = {
  telephone: "+79091019706",
  city: "Пермь",
  street: "ул. Солдатова, 26А",
};

export function CatalogSchema({
  products,
  name,
}: {
  products: Product[];
  name: string;
}) {
  if (!products.length) return null;
  return (
    <JsonLd
      value={{
        "@type": "ItemList",
        name,
        numberOfItems: products.length,
        itemListElement: products.map((p, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: p.name,
          url: site + pathOf(p),
        })),
      }}
    />
  );
}

export function WebsiteSchema() {
  return (
    <JsonLd
      value={{
        "@type": "WebSite",
        "@id": site + "/#website",
        url: site + "/",
        name: organization.name,
        inLanguage: "ru-RU",
        publisher: { "@id": organization["@id"] },
      }}
    />
  );
}

export function OrganizationSchema({ logo }: { logo?: string }) {
  return (
    <JsonLd
      value={{
        ...organization,
        url: site + "/",
        logo: logo ? site + "/media/" + logo : undefined,
        telephone: contacts.telephone,
        address: {
          "@type": "PostalAddress",
          addressCountry: "RU",
          addressLocality: contacts.city,
          streetAddress: contacts.street,
        },
      }}
    />
  );
}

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

export function JsonLd({ value }: { value: Record<string, unknown> }) {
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
  const properties = [
    ...keys(levels).map((key) => [levels[key], labels(p, key).join(", ")]),
    ...keys(categories).map((key) => [
      categories[key],
      labels(p, key).join(", "),
    ]),
    ...(p.uses ?? [])
      .filter((u) => u.kind !== "Diffuser Base")
      .map((u) => [applications[u.kind], range(u)]),
  ]
    .filter(([, value]) => value)
    .map(([name, value]) => ({ "@type": "PropertyValue", name, value }));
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
          additionalProperty: properties.length ? properties : undefined,
          manufacturer: cs
            ? { "@type": "Organization", name: "CandleScience" }
            : undefined,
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
            seller: organization,
          })),
        }}
      />
    </>
  );
}
