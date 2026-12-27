import { seo, type PageData } from "@/lib/catalog";
import { fields, pageNumber, type Params } from "./catalogParams";

export function catalogSeo(page:PageData, params:Params) {
  const meta = seo(page);
  const number = pageNumber(params.page);
  const filtered = [...fields, "season", "sort", "q", "quick", "collections"].some(key => params[key]);
  if (number === 1 || filtered) return meta;
  return {
    ...meta, title: meta.title + " — страница " + number,
    alternates: {canonical: meta.alternates.canonical + "?page=" + number},
  };
}
