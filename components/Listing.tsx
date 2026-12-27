import { productPurposes } from "./Bases";
import { winterId, withSeasons } from "./ScentSeasons";
import { Droplet } from "lucide-react";
import { CardPhoto, CatalogCard, TraitTabs } from "./CatalogCards";


import { cache } from "react";
import { connection } from "next/server";
import { catalog } from "@/lib/store";
import { type Product, pathOf } from "@/lib/catalog";
export const listing = cache(async (index: 0 | 1) => {
  await connection();
  const db = catalog();
  const winter = winterId(db.sections);

  return {
    banners: db.banners,
    page: db.pages[index],
    products: db.products.filter(
      (p) => p.visible && (!index || p.sections.includes("cs")),
    ).map(p => withSeasons(p, winter)),
  };
});
export function cover(id: string, alt = "", kind: "detail" | "mini" = "mini") {
  if (!id) return null;
  const url = "/media/" + id;
  const detail = kind === "detail";
  const widths = [324, 360, 480, 540, 640, 720];
  const sources = widths.map(w => url + "?w=" + w + " " + w + "w");
  if (detail) {
    // Match .oilPhoto: one column up to 740px, then 2/5 of the inner grid.
    const sizes = "(max-width: 740px) min(320px, 100vw - 32px), (max-width: 1280px) 35.2vw, 452px";
    const srcSet = sources.join(", ");
    return (
      <>
      <link rel="preload" as="image" fetchPriority="high" media="(max-width: 940px)" imageSrcSet={srcSet} imageSizes={sizes} />
      <link rel="preload" as="image" fetchPriority="high" media="(min-width: 941px)" imageSrcSet={srcSet + ", " + url + " 960w"} imageSizes={sizes} />
      <picture style={{ display: "contents" }}>
        <source media="(max-width: 940px)" srcSet={srcSet} sizes={sizes} />
        <img width={640} height={640} alt={alt} loading="eager" fetchPriority="high"
          sizes={sizes} srcSet={srcSet + ", " + url + " 960w"} src={url + "?w=540"} />
      </picture>
      </>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="w-full max-w-md mx-auto object-cover rounded-xl mb-5" width={640} height={640} alt={alt} loading="lazy" decoding="async" src={url + "?w=144"} />;
}
export function cards(rows: Product[], prioritize = true, related = false) {
  return rows.map((p, index) => (
    <CatalogCard
      key={p.product_id}
      position={related ? index + 1 : undefined}
      material={p.sections.includes("bases-additives")}
      path={pathOf(p)}
      name={p.name}
      photo={p.cover ? <CardPhoto id={p.cover} alt={p.alt || p.name} first={prioritize && index < 4} /> : <Droplet aria-hidden />}
      rows={p.variants.map(({ variant_id, mg, ml, price, stock }) => ({
        variant_id,
        mg, ml,
        price,
        stock,
      }))}
    >
      <TraitTabs purpose={productPurposes(p.product_id)} family={p.family || []} facet={p.facet || []} />
    </CatalogCard>
  ));
}
