import type { Product, Catalog } from "@/lib/catalog";

// CandleScience Summer, Fall and Holiday collections. Spring is SCENTORY's editorial selection.
// Explicit seasons assigned in the editor take priority.
const suggestions: Record<string, Product["season"]> = {
  "ba00fbaf-1207-54c7-a0e3-d62c491f2b6a": ["autumn","winter"], // Blue Spruce
  "bda460b3-6ca4-5be0-a928-d667deaea426": ["winter"], // Christmas Hearth
  "28a9fa31-bd3d-5b9b-a1a9-1a86e9bf9dda": ["autumn","winter"], // Cashmere Plum
  "9285c9e4-cbe3-5e7a-9afc-7d10b819de3d": ["autumn","winter"], // Strudel and Spice
  "aee08493-8fbf-5304-835b-d9019ce38350": ["summer","autumn","winter"], // Amber and Driftwood
  "59a221d9-aae8-555d-8272-a00033163153": ["summer","autumn","winter"], // Black Cherry Merlot
  "9dc32a90-6410-5a4e-9018-7698fc9d47cd": ["summer","autumn"], // Black Currant Absinthe
  "07675497-4f14-5d26-8ead-5eac91e2ebe3": ["spring","summer"], // Black Raspberry Vanilla
  "b8cf997a-0cfc-5ead-8094-cec06fe385d7": ["autumn","winter"], // Brandied Pear
  "514eed2a-7c43-5549-b56f-48569dcaecf3": ["autumn"], // Caramel Popcorn
  "4e6dde8c-98db-5a52-b240-aa6cbf9c9739": ["autumn","winter"], // Coffee Shop
  "128a0361-0602-5dd5-bc66-6a2491b6f939": ["spring","summer","autumn"], // Oakmoss and Amber
  "2e127b86-bd09-5b1f-a487-612c5407d45c": ["spring","summer"], // Pink Sugar Crystals
  "28176d77-49f7-5f95-badd-a291f74a41fe": ["spring","summer"], // Sel de Mer
  "26c0853a-a9f5-544f-8e96-76ebdd4bf457": ["summer","autumn"], // Spiced Honey and Tonka
  "9bc96afc-b4b9-52b1-b565-78b198dca08b": ["autumn"], // White Oak and Vanilla
};

export function winterId(sections: Catalog["sections"]) {
  return sections.find(s => s.id === "winter" || s.name.trim().toLowerCase() === "зимняя коллекция")?.id;
}

export function withSeasons(p: Product, winter?: string): Product {
  // The original 16 records have season: []. An omitted field means no seasons.
  const values = p.season?.length === 0 ? suggestions[p.product_id] ?? [] : p.season ?? [];
  const season = winter && p.sections.includes(winter) && !values.includes("winter")
    ? [...values, "winter"] : values;
  return { ...p, season: season.length ? season : undefined };
}
