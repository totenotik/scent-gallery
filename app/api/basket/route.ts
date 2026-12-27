import { catalog } from "@/app/storefrontCatalog";
import { storePacks } from "@/components/storePacks";

// Only public data. Include sibling sizes so the drawer can switch packs locally.
export async function POST(request: Request) {
  if (Number(request.headers.get("content-length")) > 5000) return new Response(null, {status:413});
  const ids: unknown = await request.json().catch(() => null);
  if (!Array.isArray(ids) || !ids.length || ids.length > 100 ||
      ids.some(id => typeof id !== "string" || !/^[a-f0-9-]{36}$/i.test(id))) {
    return new Response(null, {status: 400});
  }
  const selected = new Set(ids);
  const items = catalog().products.filter(p =>
    p.visible && p.variants.some(v => selected.has(v.variant_id)));
  return Response.json(await storePacks(items), {headers: {"Cache-Control": "private, no-store"}});
}
