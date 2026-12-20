import type { Catalog } from "@/lib/catalog";

export const bases = {
  id: "bases-additives",
  name: "Основы и добавки",
  path: "/bases",
};

export function basesSection(sections: Catalog["sections"]) {
  return sections.find(s => s.id === bases.id) ??
    sections.find(s => s.name.trim().toLowerCase() === bases.name.toLowerCase());
}

export function withBases(data: Catalog) {
  if (basesSection(data.sections)) return data;
  return { ...data, sections: [...data.sections, {id: bases.id, name: bases.name}] };
}

export const purposes: Record<string, string> = {
  diffuser: "База для диффузоров",
  solvent: "Растворитель",
  carrier: "Носитель",
  fixative: "Фиксатор",
  enhancer: "Усилитель",
};

// Stable product IDs keep assignments intact when products are renamed.
const byProduct: Record<string, string[]> = {
  "75b62c5f-7d21-5ab2-a0e0-bac0dded8331": ["diffuser", "carrier"],
  "0186ecd9-ace4-5c98-bb88-fc4ea76097d4": ["diffuser", "solvent"],
  "aecf5a6d-3c6f-5cbc-b634-c86ebcbdc468": ["solvent", "carrier"],
  "62ef2a3f-54ca-51c9-b045-dcc23355b70c": ["solvent", "fixative"],
  "be0cd1ac-42aa-5547-acfb-2181cbc39d52": ["enhancer"],
};

export function productPurposes(id: string) {
  return byProduct[id] ?? [];
}
