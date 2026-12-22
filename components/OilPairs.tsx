import Link from "next/link";
import { pathOf, type Product } from "@/lib/catalog";
import { cover, listing } from "./Listing";
import { PairSlider } from "./PairSlider";

// Permanent product IDs from the original SCENTORY catalogue.
const blue_spruce = "ba00fbaf-1207-54c7-a0e3-d62c491f2b6a";
const christmas_hearth = "bda460b3-6ca4-5be0-a928-d667deaea426";
const cashmere_plum = "28a9fa31-bd3d-5b9b-a1a9-1a86e9bf9dda";
const strudel_spice = "9285c9e4-cbe3-5e7a-9afc-7d10b819de3d";
const amber_and_driftwood = "aee08493-8fbf-5304-835b-d9019ce38350";
const black_cherry_merlot = "59a221d9-aae8-555d-8272-a00033163153";
const black_currant_absinthe = "9dc32a90-6410-5a4e-9018-7698fc9d47cd";
const black_raspberry_vanilla = "07675497-4f14-5d26-8ead-5eac91e2ebe3";
const brandied_pear = "b8cf997a-0cfc-5ead-8094-cec06fe385d7";
const caramel_popcorn = "514eed2a-7c43-5549-b56f-48569dcaecf3";
const coffee_shop = "4e6dde8c-98db-5a52-b240-aa6cbf9c9739";
const oakmoss_and_amber = "128a0361-0602-5dd5-bc66-6a2491b6f939";
const pink_sugar_crystals = "2e127b86-bd09-5b1f-a487-612c5407d45c";
const sel_de_mer = "28176d77-49f7-5f95-badd-a291f74a41fe";
const spiced_honey_and_tonka = "26c0853a-a9f5-544f-8e96-76ebdd4bf457";
const white_oak_and_vanilla = "9bc96afc-b4b9-52b1-b565-78b198dca08b";

// Producer matches from CandleScience “Blends well with”, then separate store suggestions.
const pairs: Record<string, { producer: string[]; store: string[] }> = {
  [blue_spruce]: { producer: [christmas_hearth], store: [oakmoss_and_amber, white_oak_and_vanilla, sel_de_mer] },
  [christmas_hearth]: { producer: [blue_spruce], store: [spiced_honey_and_tonka, white_oak_and_vanilla, strudel_spice] },
  [cashmere_plum]: { producer: [black_cherry_merlot], store: [sel_de_mer, white_oak_and_vanilla, spiced_honey_and_tonka] },
  [strudel_spice]: { producer: [brandied_pear, black_raspberry_vanilla], store: [caramel_popcorn, coffee_shop] },
  [amber_and_driftwood]: { producer: [], store: [sel_de_mer, oakmoss_and_amber, white_oak_and_vanilla, blue_spruce] },
  [black_cherry_merlot]: { producer: [cashmere_plum], store: [black_currant_absinthe, black_raspberry_vanilla, white_oak_and_vanilla] },
  [black_currant_absinthe]: { producer: [], store: [black_cherry_merlot, oakmoss_and_amber, cashmere_plum, black_raspberry_vanilla] },
  [black_raspberry_vanilla]: { producer: [strudel_spice], store: [pink_sugar_crystals, black_cherry_merlot, coffee_shop] },
  [brandied_pear]: { producer: [strudel_spice], store: [spiced_honey_and_tonka, white_oak_and_vanilla, caramel_popcorn] },
  [caramel_popcorn]: { producer: [], store: [coffee_shop, strudel_spice, white_oak_and_vanilla, brandied_pear] },
  [coffee_shop]: { producer: [], store: [caramel_popcorn, strudel_spice, white_oak_and_vanilla, spiced_honey_and_tonka] },
  [oakmoss_and_amber]: { producer: [], store: [blue_spruce, amber_and_driftwood, sel_de_mer, black_currant_absinthe] },
  [pink_sugar_crystals]: { producer: [], store: [black_raspberry_vanilla, cashmere_plum, brandied_pear, white_oak_and_vanilla] },
  [sel_de_mer]: { producer: [cashmere_plum], store: [amber_and_driftwood, oakmoss_and_amber, blue_spruce] },
  [spiced_honey_and_tonka]: { producer: [], store: [brandied_pear, white_oak_and_vanilla, christmas_hearth, coffee_shop] },
  [white_oak_and_vanilla]: { producer: [], store: [spiced_honey_and_tonka, amber_and_driftwood, coffee_shop, cashmere_plum] },
};

export async function OilPairs({ product }: { product: Product }) {
  const group = pairs[product.product_id];
  if (!group || !product.sections.includes("cs")) return null;
  const { products } = await listing(0);
  const matches = [...group.producer, ...group.store].flatMap(id => {
    const item = products.find(p => p.product_id === id);
    if (!item?.cover || !item.sections.includes("cs") || !item.variants.some(v => v.stock !== 0)) return [];
    return (
      <Link key={id} href={pathOf(item)} prefetch={false}>
        {cover(item.cover)}
        <strong>{item.name.split(" / ")[0]}</strong>
        <span>{group.producer.includes(id) ? "От производителя" : "Идея SCENTORY"}</span>
      </Link>
    );
  });
  return matches.length ? <PairSlider key={product.product_id}>{matches}</PairSlider> : null;
}
