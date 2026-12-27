import type { Product } from "@/lib/catalog";
import { productPurposes } from "./Bases";

export function cardData(p: Product) {
  return {
    product: p.product_id, name: p.name, cover: p.cover, alt: p.alt || p.name,
    material: p.sections.includes("bases-additives"),
    purpose: productPurposes(p.product_id), family: p.family ?? [], facet: p.facet ?? [],
    rows: p.variants.map(({variant_id, mg, ml, price, stock}) =>
      ({variant_id, mg, ml, price, stock})),
  };
}

export type Card = ReturnType<typeof cardData>;
