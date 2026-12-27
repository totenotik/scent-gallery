import type { Product } from "@/lib/catalog";
import { normalize } from "@/lib/oil";
import { fields, names, pageNumber, pageSize, parse, type Params, type Field, type Row } from "./catalogParams";
import { cardData } from "./cardData";
import { productPurposes } from "./Bases";
import { traitSearch } from "./traitSearch";
import { similarQuery } from "./similar";
import { exactRows } from "./exactSearch";
import { searchForms } from "./layoutSearch";

function traits(p: Product, materials: boolean): Row {
  const purpose = productPurposes(p.product_id);
  if (materials) return {purpose, category:[], group:[], brand:[], family:[], facet:[], note:[]};
  return {
    purpose, category:[p.sections.includes("bases-additives") ? "bases" : "oils"],
    brand:p.sections.includes("cs") ? ["cs"] : [],
    family:p.family ?? [], facet:p.facet ?? [], group:[...p.sections,...(p.season ?? [])],
    note:[...new Set([...(p.top ?? []),...(p.heart ?? []),...(p.base ?? [])])],
  };
}

function search(rows: {p:Product; facet:Row}[], quick:string, materials:boolean) {
  if (!quick) return rows;
  const traits = traitSearch(quick);
  if (traits) return rows.filter(({facet:f}) => traits.matches(f.family,f.facet,f.purpose));
  const words = normalize(quick).split(" ").filter(Boolean).map(searchForms);
  if (!words.length) return rows;
  const direct = exactRows(rows.map(r=>r.p),quick,p=>p.variants.map(v=>v.sku));
  if (direct) {
    const set = new Set(direct);
    return rows.filter(({p})=>set.has(p));
  }
  const index = rows.map(({p,facet}) => normalize([
    p.name, materials ? p.keywords : "", ...p.variants.map(v=>v.sku),
    ...fields.flatMap(k => facet[k].map(id=>names[k][id])),
  ].join(" ")));
  const hits = rows.filter((_,i)=>words.every(forms=>forms.some(word=>index[i].includes(word))));
  if (hits.length) return hits;
  const near = similarQuery(quick);
  return rows.filter((_,i)=>near(index[i]));
}

const minPrice = (p:Product) => p.variants.reduce((min,v) =>
  v.stock === 0 ? min : Math.min(min,v.price), Infinity);

// Narrow public matches and compute disjunctive facet counts before slicing.
// Only the page DTO crosses the server/client boundary. Products stay on the server.
export function catalogPage(products:Product[], params:Params, materials=false) {
  const selected = parse(params);
  const {sort} = params;
  const quick = typeof params.quick === "string" ? params.quick.trim().slice(0,120) : "";
  const rows = products.map(p=>({p,facet:traits(p,materials)}));
  const matches = new Set(search(rows,quick,materials));
  const counts = Object.fromEntries(fields.map(k=>[k,new Map<string,number>()])) as Record<Field,Map<string,number>>;
  const visible = rows.filter(row=>{
    const missed = fields.filter(k=>selected[k].length && !selected[k].some(id=>row.facet[k].includes(id)));
    const hit = matches.has(row);
    for(const k of fields) {
      const include = Number(hit && (!missed.length || (missed.length===1 && missed[0]===k)));
      for(const id of new Set(row.facet[k])) counts[k].set(id,(counts[k].get(id) || 0)+include);
    }
    return hit && !missed.length;
  });
  if (sort) visible.sort(({p:a,facet:fa},{p:b,facet:fb})=>{
    if (sort==="family" || sort==="facet" || sort==="purpose") {
      const first=names[sort][fa[sort][0]], second=names[sort][fb[sort][0]];
      if (!first || !second) return Number(!!second)-Number(!!first);
      return first.localeCompare(second,"ru") || a.name.localeCompare(b.name,"ru");
    }
    if (sort==="az") return a.name.localeCompare(b.name,"ru");
    if (sort==="cheap" || sort==="expensive") {
      const first=minPrice(a), second=minPrice(b);
      if (!isFinite(first) || !isFinite(second)) return Number(!isFinite(first))-Number(!isFinite(second));
      return sort==="cheap" ? first-second : second-first;
    }
    return 0;
  });
  const page = pageNumber(params.page);
  const offset = (page-1)*pageSize;
  const productsOnPage = visible.slice(offset,offset+pageSize).map(row=>row.p);
  return {
    productsOnPage,
    data: {
      items: productsOnPage.map(cardData), total:visible.length, all:products.length, page,
      counts:Object.fromEntries(fields.map(k=>[k,Array.from(counts[k])])) as Record<Field,[string,number][]>,
    },
  };
}

export type PageData = ReturnType<typeof catalogPage>["data"];
