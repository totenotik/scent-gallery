import raw from "./terms.json";
import type { Product } from "./catalog";
export const terms: Record<keyof typeof raw, Record<string, string>> = raw;
export const levels = {
  top: "Верхние ноты",
  heart: "Средние ноты",
  base: "Базовые ноты",
};
export const categories = {
  family: "Семейства",
  facet: "Оттенки",
  season: "Сезон",
};
export const files = {
  SDS: "Паспорт безопасности",
  IFRA: "Сертификат IFRA",
  Allergen: "Декларация аллергенов",
};
export const applications = {
  Candle: "Свечи",
  "Wax Melt": "Ароматический воск",
  "Bar Soap": "Твёрдое мыло",
  "Liquid Soap": "Жидкое мыло",
  Lotion: "Лосьон",
  "Room Spray": "Спрей для дома",
  Perfume: "Парфюмерия",
  "Diffuser Base": "База для диффузоров CandleScience",
};
export const keys = <T extends object>(o: T) => Object.keys(o) as (keyof T)[];
export const labels = (
  p: Product,
  k: keyof typeof levels | keyof typeof categories,
) =>
  (p[k] || []).map(
    (id) => terms[k in levels ? "note" : (k as keyof typeof categories)][id],
  );
export function range(u: NonNullable<Product["uses"]>[number]) {
  const fmt = (x: number) => x.toLocaleString("ru-RU");
  return u.high === null
    ? "Не одобрено"
    : (u.low === null ? "до " : fmt(u.low) + "–") + fmt(u.high) + "%";
}
export const normalize = (s: string) =>
  s.toLowerCase().replaceAll("ё", "е").trim().replace(/\s+/g, " ");
export function matchesOil(p: Product, q: string, admin = false) {
  const needle = normalize(q);
  if (!needle) return true;
  const corpus = oilText(p, admin);
  return needle.split(" ").every(part => corpus.includes(part));
}

export function oilText(p: Product, admin = false) {
  return normalize(
    [
      p.name,
      p.description,
      p.keywords,
      p.sections.includes("cs")
        ? "CandleScience Candle Science Кэндлсайенс Кендлсайенс"
        : "",
      ...p.variants.map((v) => v.sku),
      ...[...keys(categories), ...keys(levels)].flatMap((k) => labels(p, k)),
      ...(admin
        ? [
            p.product_id,
            p.legacy,
            ...p.variants.flatMap((v) => [v.variant_id, v.legacy]),
          ]
        : []),
    ].join(" "),
  );
}

export function hasNote(p: Product, id: string) {
  return Object.hasOwn(terms.note, id) &&
    keys(levels).some(level => p[level]?.includes(id));
}
