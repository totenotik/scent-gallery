import { catalog } from "@/app/storefrontCatalog";
import { basesSection } from "@/components/Bases";
import { winterId, withSeasons } from "@/components/ScentSeasons";
import { searchProducts } from "@/components/searchHit";
import { catalogPage } from "@/components/catalogPage";
import { fields, type Params } from "@/components/catalogParams";

export function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const source = query.get("source");
  const materials = source === "bases";
  const {products,sections} = catalog();
  const base = basesSection(sections);
  const winter = winterId(sections);
  const visible = products.filter(p => p.visible && (materials ? base && p.sections.includes(base.id)
    : source !== "brand" || p.sections.includes("cs")));
  const matches = materials ? visible : searchProducts(visible.map(p=>withSeasons(p,winter)),
    query.get("q")?.trim().slice(0,120) ?? "");
  const params:Params = {sort:query.get("sort") ?? "",quick:query.get("quick") ?? ""};
  for (const field of fields) params[field] = query.getAll(field);
  const {data} = catalogPage(matches, params, materials);
  return Response.json(data,{headers:{"Cache-Control":"no-store"}});
}
