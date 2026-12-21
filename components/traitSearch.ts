import { normalize, terms } from "@/lib/oil";
import { searchForms } from "./layoutSearch";
import { closeWord } from "./similar";
import { purposes } from "./Bases";

const labels = new Set(
  [terms.family, terms.facet, purposes].flatMap(group => Object.values(group).map(normalize)),
);

const vocabulary = new Set([...labels].flatMap(label => label.split(" ")));

function traitWord(word: string) {
  const forms = searchForms(word);
  const exact = forms.find(form => vocabulary.has(form));
  if (exact) return exact;
  for (const form of forms) {
    if (!/^[а-яa-z]{4,32}$/.test(form)) continue;
    const near = [...vocabulary].filter(candidate => closeWord(form, candidate));
    if (near.length === 1) return near[0];
  }
  return word;
}

function traitPhrase(part: string) {
  return normalize(part).split(" ").map(traitWord).join(" ");
}

// Highlight complete labels even when the rest of the query is free text.
export function traitHighlights(...queries: string[]) {
  const parts = queries.flatMap(query => query.split(","))
    .map(traitPhrase).filter(Boolean).map(part => " " + part + " ");
  return (label: string) => {
    if (!parts.length) return false;
    const phrase = " " + normalize(label) + " ";
    return parts.some(part => part.includes(phrase));
  };
}

export function traitSearch(query: string) {
  const values = query.split(",").map(query.includes(",") ? traitPhrase : normalize).filter(Boolean);
  if (!values.length || !values.every(value => labels.has(value))) return;
  return {
    matches(family: string[], facet: string[], purpose: string[]) {
      const found = new Set([
        ...family.map(id => terms.family[id]),
        ...facet.map(id => terms.facet[id]),
        ...purpose.map(id => purposes[id]),
      ].filter(Boolean).map(normalize));
      return values.every(value => found.has(value));
    },
  };
}
