import { catalog } from "@/app/storefrontCatalog";
import { groupedHit, searchHit, searchProducts } from "@/components/searchHit";
import { winterId, withSeasons } from "@/components/ScentSeasons";

export function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const q = params.get("q")?.trim().slice(0, 120) || "";
  const full = params.get("full") === "1";
  const { products, sections } = catalog();
  const matches =
    q || full
      ? searchProducts(
          products.filter((p) => p.visible),
          q,
        )
      : [];
  const winter = winterId(sections);
  if (full && params.has("offset")) {
    const group = params.get("group") || "all";
    const offset = Number(params.get("offset"));
    if (!Number.isSafeInteger(offset) || offset < 0) return new Response(null,{status:400});
    const rows = matches.filter(p => group === "all" || (group === "oils"
      ? !p.sections.includes("bases-additives")
      : p.sections.includes(group) || withSeasons(p,winter).season?.includes(group)));
    return Response.json({items:rows.slice(offset,offset+16).map(searchHit),total:rows.length},
      {headers:{"Cache-Control":"no-store"}});
  }
  const items = full
    ? matches.map((p) => groupedHit(p, winter))
    : matches.slice(0, 6).map(searchHit);
  return Response.json(items, { headers: { "Cache-Control": "no-store" } });
}
