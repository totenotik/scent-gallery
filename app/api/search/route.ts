import { read } from "@/lib/store";
import { searchHit, searchProducts } from "@/components/searchHit";
export function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q")?.trim().slice(0, 120);
  const items = q
    ? searchProducts(read().products.filter((p) => p.visible), q)
        .slice(0, 6)
        .map(searchHit)
    : [];
  return Response.json(items, { headers: { "Cache-Control": "no-store" } });
}
