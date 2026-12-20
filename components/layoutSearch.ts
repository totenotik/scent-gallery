const keys: Record<string, string> = {};
for (const [en, ru] of [
  ["qwertyuiop[]", "йцукенгшщзхъ"],
  ["asdfghjkl;'", "фывапролджэ"],
  ["zxcvbnm,.", "ячсмитьбю"],
]) {
  for (let i = 0; i < en.length; i++) keys[en[i]] = ru[i];
}

const convert = (s: string) => Array.from(s, c => keys[c] ?? c).join("");
const similar: Record<string, string> = {
  a: "а",
  c: "с",
  e: "е",
  k: "к",
  m: "м",
  o: "о",
  p: "р",
  x: "х",
  y: "у",
};

// Try literal names and codes first, then a switched layout and a visually
// matching prefix followed by switched keys (for example mocrdf).
export function searchForms(input: string) {
  const raw = input.trim().toLowerCase().replaceAll("ё", "е");
  const converted = convert(raw);
  if (raw === converted) return [raw];
  const prefix = raw.replace(/^[acekmopxy]+/, (part) =>
    Array.from(part, (c) => similar[c]).join(""),
  );
  return [...new Set([raw, converted, convert(prefix)])];
}
