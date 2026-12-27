import type { Catalog } from "@/lib/catalog";
import { bases, basesSection } from "./Bases";
import { winterId, withSeasons } from "./ScentSeasons";
import { cardData } from "./cardData";

export function relatedPage(db:Catalog, productId:string, offset=0) {
  const product = db.products.find(p=>p.visible && p.product_id===productId);
  if (!product) return null;
  const baseId = basesSection(db.sections)?.id ?? bases.id;
  const category = product.sections.includes(baseId) ? "bases" : "oils";
  const selected = db.related?.[category] ?? (category === "oils" ? ["bases"] : []);
  if (!selected.length) return null;
  const winter = winterId(db.sections);
  const items = db.products.filter(p => p.visible && p.product_id !== productId &&
    p.variants.some(v => v.stock !== 0) && selected.some(key =>
      key === "bases" ? p.sections.includes(baseId) :
      key === "oils" ? !p.sections.includes(baseId) :
      p.sections.some(id => key === "section:" + id) ||
      withSeasons(p,winter).season?.some(id => key === "season:" + id)
    ));
  return {items:items.slice(offset,offset+6).map(cardData),total:items.length,revision:db.revision};
}
