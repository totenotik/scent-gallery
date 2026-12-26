import type { Product } from "./catalog";

// Existing cards may have no editable origin fields yet. An explicit empty
// string clears the default, including after a change of supplier.
const defaults: Record<string, { country: string; brand?: string }> = {
  "75b62c5f-7d21-5ab2-a0e0-bac0dded8331": { country: "Япония", brand: "Kuraray" },
  "aecf5a6d-3c6f-5cbc-b634-c86ebcbdc468": { country: "Южная Корея" },
  "62ef2a3f-54ca-51c9-b045-dcc23355b70c": { country: "Индия" },
  "be0cd1ac-42aa-5547-acfb-2181cbc39d52": { country: "Франция" },
};

export function productOrigin(p: Product) {
  if (p.sections.includes("cs")) return { brand: "CandleScience", country: "США" };
  const initial = defaults[p.product_id];
  return {
    brand: p.brandName ?? initial?.brand ?? "",
    country: p.originCountry ?? initial?.country ?? "",
  };
}
