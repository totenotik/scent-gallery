import { matchesOil } from "@/lib/oil";
import { searchForms } from "./layoutSearch";
import { money, pathOf, type Product } from "@/lib/catalog";

export function searchHit(p: Product) {
  const available = p.variants.filter(v => v.stock !== 0);
  const pack = (available.length ? available : p.variants)
    .reduce((a, b) => b.price < a.price ? b : a);
  return {
    name: p.name,
    path: pathOf(p),
    price: money(pack.price),
    id: pack.variant_id,
    weight: pack.mg ? String(pack.mg / 1000).replace(".", ",") + " г" : "",
  };
}

export function searchProducts(products: Product[], query: string) {
  if (!query) return products;
  for (const form of searchForms(query)) {
    const matches = products.filter(p => matchesOil(p, form));
    if (matches.length) return matches;
  }
  return [];
}
