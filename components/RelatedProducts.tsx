import Link from "next/link";
import { OilIcon } from "./OilIcon";
import { type Product } from "@/lib/catalog";
import { catalog } from "@/lib/store";
import { bases, basesSection } from "./Bases";
import { cards, listing } from "./Listing";
import { PairSlider } from "./PairSlider";

export async function RelatedProducts({ product }: { product: Product }) {
  const db = catalog();
  const baseId = basesSection(db.sections)?.id ?? bases.id;
  const category = product.sections.includes(baseId) ? "bases" : "oils";
  const selected = db.related?.[category] ?? (category === "oils" ? ["bases"] : []);
  if (!selected.length) return null;
  const { products } = await listing(0);
  const items = products.filter(p => p.product_id !== product.product_id &&
    p.variants.some(v => v.stock !== 0) && selected.some(key =>
      key === "bases" ? p.sections.includes(baseId) :
      key === "oils" ? !p.sections.includes(baseId) :
      p.sections.some(id => key === "section:" + id) ||
      p.season?.some(id => key === "season:" + id)
    ));
  if (!items.length) return null;
  const showBases = selected.includes("bases") && items.some(p => p.sections.includes(baseId));
  return (
    <PairSlider related key={product.product_id} subtitle={showBases && (
      <Link className="allBases" href={bases.path} prefetch={false}>
        <OilIcon name="flask" />Основы и добавки →
      </Link>
    )}>
      {cards(items, false, true)}
    </PairSlider>
  );
}
