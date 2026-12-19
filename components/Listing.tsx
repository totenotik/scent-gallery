import { winterId, withSeasons } from "./ScentSeasons";
import { Droplet } from "lucide-react";
import { CatalogCard, TraitTabs } from "./CatalogCards";
import { labels } from "@/lib/oil";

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
export function cover(id: string, alt = "", kind: "detail" | "grid" | "mini" = "mini", first = false) {
  if (!id) return null;
  const url = "/media/" + id;
  const detail = kind === "detail";
  const mini = kind === "mini";
  const widths = detail ? [540, 720] : [360, 540, 720];
  const sources = widths.map(w => url + "?w=" + w + " " + w + "w");
  if (detail) sources.push(url + " 1200w");
  return (
    // Explicit sizes keep the same access checks on every /media request.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      width={640}
      height={640}
      className="w-full max-w-md mx-auto object-cover rounded-xl mb-5"
      alt={alt}
      decoding="async"
      loading={detail || first ? "eager" : "lazy"}
      fetchPriority={detail || first ? "high" : "auto"}
      sizes={mini ? undefined : detail ? "(max-width: 940px) 92vw, 36vw" :
        "(max-width: 700px) 46vw, (max-width: 940px) 30vw, (max-width: 1300px) 23vw, 21vw"}
      srcSet={mini ? undefined : sources.join(", ")}
      src={mini ? url + "?w=144" : detail ? url : url + "?w=360"}
    />
  );
}
export function cards(rows: Product[], prioritize = true) {
  return rows.map((p, index) => (
    <CatalogCard
      key={p.product_id}
      path={pathOf(p)}
      name={p.name}
      photo={cover(p.cover, p.alt || p.name, "grid", prioritize && index < 4) || <Droplet aria-hidden />}
      rows={p.variants.map(({ variant_id, mg, price, stock }) => ({
        variant_id,
        mg,
        price,
        stock,
      }))}
    >
      <TraitTabs family={labels(p, "family")} facet={labels(p, "facet")} />
    </CatalogCard>
  ));
}
