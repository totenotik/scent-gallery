import { normalize, terms } from "@/lib/oil";
import { purposes } from "./Bases";

const labels = new Set(
  [terms.family, terms.facet, purposes].flatMap(group => Object.values(group).map(normalize)),
);

export function traitSearch(query: string) {
  const values = query.split(",").map(normalize).filter(Boolean);
  if (!values.length || !values.every(value => labels.has(value))) return;
  const wanted = new Set(values);
  return {
    highlights: (label: string) => wanted.has(normalize(label)),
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
