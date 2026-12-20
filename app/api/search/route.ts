import { read } from "@/lib/store";
import { groupedHit, searchHit, searchProducts } from "@/components/searchHit";
import { winterId } from "@/components/ScentSeasons";

export function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const q = params.get("q")?.trim().slice(0, 120) || "";
  const full = params.get("full") === "1";
  const { products, sections } = read();
  const matches =
    q || full
      ? searchProducts(
          products.filter((p) => p.visible),
          q,
        )
      : [];
  const winter = winterId(sections);
  const items = full
    ? matches.map((p) => groupedHit(p, winter))
    : matches.slice(0, 6).map(searchHit);
  return Response.json(items, { headers: { "Cache-Control": "no-store" } });
}
