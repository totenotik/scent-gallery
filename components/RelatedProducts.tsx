import type { Product } from "@/lib/catalog";
import { catalog } from "@/app/storefrontCatalog";
import { relatedPage } from "./relatedPage";
import { RelatedSlider } from "./RelatedSlider";

export function RelatedProducts({product}: {product: Product}) {
  const initial = relatedPage(catalog(),product.product_id);
  if (!initial?.items.length) return null;
  return <RelatedSlider key={product.product_id} product={product.product_id} initial={initial} />;
}
