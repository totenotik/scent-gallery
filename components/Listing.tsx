import { withSeasons } from "./ScentSeasons";
import { Droplet } from "lucide-react";
import { CatalogCard, TraitTabs } from "./CatalogCards";
import { labels } from "@/lib/oil";
import Image from "next/image";
import { connection } from "next/server";
import { catalog } from "@/lib/store";
import { type Product, pathOf } from "@/lib/catalog";
export async function listing(index: 0 | 1) {
  await connection();
  const db = catalog();

  return {
    banners: db.banners,
    winterSection: db.sections.find(
      (s) => s.name.trim().toLowerCase() === "зимняя коллекция",
    )?.id,
    page: db.pages[index],
    products: db.products.filter(
      (p) => p.visible && (!index || p.sections.includes("cs")),
    ).map(withSeasons),
  };
}
export function cover(id: string, alt = "") {
  return id ? (
    <Image
      unoptimized
      width={640}
      height={640}
      className="w-full max-w-md mx-auto object-cover rounded-xl mb-5"
      alt={alt}
      src={"/media/" + id}
    />
  ) : null;
}
export function cards(rows: Product[]) {
  return rows.map((p) => (
    <CatalogCard
      key={p.product_id}
      path={pathOf(p)}
      name={p.name}
      photo={cover(p.cover, p.alt || p.name) || <Droplet aria-hidden />}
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
