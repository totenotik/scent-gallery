import { read } from "@/lib/store";
import { matchesOil } from "@/lib/oil";
import { pathOf, money } from "@/lib/catalog";
export function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q")?.trim().slice(0, 120);
  const items = q
    ? read()
        .products.filter((p) => p.visible && matchesOil(p, q))
        .slice(0, 6)
        .map((p) => ({
          name: p.name,
          path: pathOf(p),
          price: money(Math.min(...p.variants.map((v) => v.price))),
        }))
    : [];
  return Response.json(items, { headers: { "Cache-Control": "no-store" } });
}
