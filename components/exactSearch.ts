import { normalize } from "@/lib/oil";
import { searchForms } from "./layoutSearch";

const words = (value: string) => normalize(value).match(/[\p{L}\p{N}]+/gu) ?? [];

// Only fall back to descriptions, note fragments and typos if no title or SKU matches.
export function exactRows<T extends { name: string }>(
  rows: T[], query: string, skus: (row: T) => string[],
) {
  for (const form of searchForms(query)) {
    const key = normalize(form);
    if (!key) continue;
    const full = rows.filter(row => skus(row).some(s => normalize(s) === key)
      || normalize(row.name) === key
      || row.name.split(/\s+[\/–—]\s+/).some(part => normalize(part) === key));
    if (full.length) return full;
    const tokens = words(key);
    if (!tokens.length) continue;
    const match = rows.filter(row => {
      const title = new Set(words(row.name));
      return tokens.every(token => title.has(token));
    });
    if (match.length) return match;
  }
}
