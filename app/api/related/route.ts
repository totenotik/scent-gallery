import { catalog } from "@/app/storefrontCatalog";
import { relatedPage } from "@/components/relatedPage";

export function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const offset = Number(query.get("offset"));
  if (!Number.isSafeInteger(offset) || offset < 0) return new Response(null,{status:400});
  const data = relatedPage(catalog(),query.get("product") ?? "",offset);
  return data ? Response.json(data,{headers:{"Cache-Control":"no-store"}}) : new Response(null,{status:404});
}
