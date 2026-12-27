import { policy } from "@/app/account/_points/data";
import { termsFor } from "./points";
import type { Product } from "@/lib/catalog";

// Use the same price and reward rules for the product page and restored selections.
async function storefrontPolicy() {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      policy(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("Policy timeout")), 1200);
      }),
    ]);
  } catch {
    console.error("Ставки бонусной программы недоступны");
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function storePacks(products: Product[]) {
  const config = products.length ? await storefrontPolicy() : null;
  return products.filter(p => p.visible).map(p => ({
    name: p.name, product: p.product_id, cover: p.cover,
    material: p.sections.includes("bases-additives"),
    rule: config?.version ?? "",
    variants: p.variants.map(v => ({
      id: v.variant_id, price: v.price, stock: v.stock, mg: v.mg, ml: v.ml,
      ...(config ? termsFor(config.rules, p, v) : { rate: 0, old: 0 }),
    })),
  }));
}

export type PackGroup = Awaited<ReturnType<typeof storePacks>>[number];
