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
