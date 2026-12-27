import { productPurposes } from "./Bases";
import { traitSearch } from "./traitSearch";
import { exactRows } from "./exactSearch";
import { packLabel } from "@/components/packLabel";
import { withSeasons } from "./ScentSeasons";
import { similarQuery } from "./similar";
import { matchesOil, oilText } from "@/lib/oil";
import { searchForms } from "./layoutSearch";
import { money, pathOf, type Product } from "@/lib/catalog";

export function searchHit(p: Product) {
  const available = p.variants.filter(v => v.stock !== 0);
  const pack = (available.length ? available : p.variants)
    .reduce((a, b) => b.price < a.price ? b : a);
  return {
    name: p.name,
    cover: p.cover || undefined,
    path: pathOf(p),
    price: money(pack.price),
    id: pack.variant_id,
    product: p.product_id, stock: pack.stock, mg: pack.mg, ml: pack.ml,
    cents: pack.price, material: p.sections.includes("bases-additives"),
    weight: packLabel(pack),
  };
}

export function searchProducts(products: Product[], query: string) {
  if (!query) return products;
  const traits = traitSearch(query);
  if (traits) return products.filter(p =>
    traits.matches(p.family ?? [], p.facet ?? [], productPurposes(p.product_id)));
  const exact = exactRows(products, query, p => p.variants.map(v => v.sku));
  if (exact) return exact;
  for (const form of searchForms(query)) {
    const matches = products.filter(p => matchesOil(p, form));
    if (matches.length) return matches;
  }
  const near = similarQuery(query);
  return products.filter(p => near(oilText(p)));
}

export function groupedHit(p: Product, winter?: string) {
  return {
    ...searchHit(p),
    groups: [...p.sections, ...(withSeasons(p, winter).season || [])],
  };
}
