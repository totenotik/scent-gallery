import Link from "next/link";
import { pathOf, type Product } from "@/lib/catalog";
import { cover, listing } from "./Listing";
import { PairSlider } from "./PairSlider";

// Permanent product IDs from the original SCENTORY catalogue.
const blue_spruce = "ba00fbaf-1207-54c7-a0e3-d62c491f2b6a";
const christmas_hearth = "bda460b3-6ca4-5be0-a928-d667deaea426";
const cashmere_plum = "28a9fa31-bd3d-5b9b-a1a9-1a86e9bf9dda";
const strudel_spice = "9285c9e4-cbe3-5e7a-9afc-7d10b819de3d";
const black_cherry_merlot = "59a221d9-aae8-555d-8272-a00033163153";
const black_raspberry_vanilla = "07675497-4f14-5d26-8ead-5eac91e2ebe3";
const brandied_pear = "b8cf997a-0cfc-5ead-8094-cec06fe385d7";
const sel_de_mer = "28176d77-49f7-5f95-badd-a291f74a41fe";

// Direct, directional matches from CandleScience’s “Blends well with”.
const pairs: Record<string, string[]> = {
  [blue_spruce]: [christmas_hearth],
  [christmas_hearth]: [blue_spruce],
  [cashmere_plum]: [black_cherry_merlot],
  [strudel_spice]: [brandied_pear, black_raspberry_vanilla],
  [black_cherry_merlot]: [cashmere_plum],
  [black_raspberry_vanilla]: [strudel_spice],
  [brandied_pear]: [strudel_spice],
  [sel_de_mer]: [cashmere_plum],
};

// Describe notes to compare, without claiming a tested blend or dosage.
const blendNotes: Record<string,string> = {
  [blue_spruce]: "Хвоя и мята для прохладного лесного акцента.",
  [christmas_hearth]: "Корица и имбирь добавят хвое пряное тепло.",
  [cashmere_plum]: "Слива и ваниль смягчат композицию.",
  [black_cherry_merlot]: "Черешня подчеркнёт фруктовый характер сливы.",
  [brandied_pear]: "Груша поддержит фруктовые ноты выпечки.",
  [black_raspberry_vanilla]: "Малина и ваниль добавят ягодную сладость.",
  [strudel_spice]: "Тёплые ноты выпечки и пряностей для фруктовой композиции.",
};

export async function OilPairs({ product }: { product: Product }) {
  const group = pairs[product.product_id];
  if (!group || !product.sections.includes("cs")) return null;
  const { products } = await listing(0);
  const matches = group.flatMap(id => {
    const item = products.find(p => p.product_id === id);
    if (!item?.cover || !item.sections.includes("cs") || !item.variants.some(v => v.stock !== 0)) return [];
    return [item];
  });
  if (!matches.length) return null;
  return (
    <PairSlider key={product.product_id}>
      {matches.map((item, index) => (
        <article key={item.product_id} itemProp="itemListElement" itemScope itemType="https://schema.org/ListItem">
          <meta itemProp="position" content={String(index + 1)} />
          <Link href={pathOf(item)} itemProp="url" prefetch={false}>
            <span className="pairCover">{cover(item.cover)}</span>
            <div><h3 itemProp="name">{item.name.split(" / ")[0]}</h3>
              <small>{blendNotes[item.product_id]}</small>
            </div>
          </Link>
        </article>
      ))}
    </PairSlider>
  );
}
