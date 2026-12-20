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
