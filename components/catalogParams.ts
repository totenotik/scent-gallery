import { terms, keys } from "@/lib/oil";
import { purposes } from "./Bases";
import { tags } from "./CollectionLabels";

export type Params = Record<string, string | string[] | undefined>;
export type Source = "home" | "brand" | "bases";
export const pageSize = 16;
export const pageNumber = (value: Params[string]) =>
  typeof value === "string" && /^[1-9]\d{0,6}$/.test(value) ? Number(value) : 1;

export const titles = {
  category: "Категории",
  purpose: "Назначение",
  group: "Подборки",
  brand: "Бренды",
  family: "Семейства",
  facet: "Оттенки",
  note: "Ноты",
};
export type Field = keyof typeof titles;
export type Row = Record<Field, string[]>;
export const fields = keys(titles);
const brands: Record<string, string> = { cs: "CandleScience" };
export const category: Record<string,string> = { oils: "Ароматические масла", bases: "Основы и добавки" };
export const names = { ...terms, category, purpose: purposes, group: tags, brand: brands };
export function parse(params: Record<string, string | string[] | undefined>) {
  return Object.fromEntries(
    fields.map((k) => [
      k,
      [...new Set([params[k] ?? [], k === "group" ? params.season ?? [] : []].flat().filter(Boolean))],
    ]),
  ) as Row;
}

export function catalogQuery(source:Source, filters:Row, sort:string, quick:string, q:string) {
  const query = new URLSearchParams({source});
  if (q) query.set("q",q);
  if (sort) query.set("sort",sort);
  if (quick) query.set("quick",quick);
  for (const k of fields) for(const id of filters[k]) query.append(k,id);
  return query.toString();
}
