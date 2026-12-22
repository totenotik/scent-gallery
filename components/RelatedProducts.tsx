import Link from "next/link";
import { Droplet } from "lucide-react";
import { money, pathOf, type Product } from "@/lib/catalog";
import { catalog } from "@/lib/store";
import { bases, basesSection } from "./Bases";
import { cover, listing } from "./Listing";
import { PairSlider } from "./PairSlider";
import { packLabel } from "./packLabel";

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
  return (
    <PairSlider related footer={selected.includes("bases") && items.some(p => p.sections.includes(baseId)) && (
      <Link className="allBases" href="/bases">Основы и добавки →</Link>
    )} key={product.product_id}>
      {items.map((p, index) => {
        const pack = p.variants.find(v => v.stock !== 0)!;
        return (
          <article key={p.product_id} itemProp="itemListElement" itemScope itemType="https://schema.org/ListItem">
            <meta itemProp="position" content={String(index + 1)} />
            <Link href={pathOf(p)} itemProp="url" prefetch={false}>
              {cover(p.cover) || <Droplet aria-hidden />}
              <div>
                <h3 itemProp="name">{p.name}</h3>
                <span>{money(pack.price)} · {packLabel(pack)}</span>
              </div>
            </Link>
          </article>
        );
      })}
    </PairSlider>
  );
}
