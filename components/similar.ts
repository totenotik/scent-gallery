import { normalize } from "@/lib/oil";
import { searchForms } from "./layoutSearch";

// One missing, extra, replaced or transposed letter. Never correct SKUs or numbers.
export function closeWord(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1 || b.length < 4) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length !== b.length)
    return (
      a.slice(i + Number(a.length > b.length)) ===
      b.slice(i + Number(a.length < b.length))
    );
  return (
    a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i + 1] &&
      a[i + 1] === b[i] &&
      a.slice(i + 2) === b.slice(i + 2))
  );
}

export function similarQuery(value: string) {
  const tokens = normalize(value).split(" ").map(searchForms);
  return (text: string) => {
    const words = text.split(/[^а-яa-z]+/);
    return tokens.every((forms) =>
      forms.some(
        (word) =>
          text.includes(word) ||
          (/^[а-яa-z]{4,32}$/.test(word) &&
            words.some((w) => closeWord(word, w))),
      ),
    );
  };
}
