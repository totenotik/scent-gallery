import { owner } from "@/app/access";
import { customer } from "@/lib/orders";
import { catalog } from "@/app/storefrontCatalog";

const headers = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, noarchive",
  "X-Content-Type-Options": "nosniff",
  "Content-Security-Policy": "frame-ancestors 'self'",
};
function status(code: number) {
  return new Response(null, { status: code, headers });
}

export async function GET(request: Request) {
  if (!(await customer()) && !(await owner())) return status(401);
  const params = new URL(request.url).searchParams;
  const kind = params.get("type");
  if (kind !== "IFRA" && kind !== "SDS" && kind !== "Allergen")
    return status(404);
  const product = catalog().products.find(
    (p) => p.visible && p.product_id === params.get("id"),
  );
  const file = product?.docs?.[kind];
  if (!file) return status(404);
  const url = new URL(file);
  if (
    url.origin !==
      "https://b066d43c-99a7-4068-b036-648b538d2e8d.selstorage.ru" ||
    !url.pathname.startsWith("/components/") ||
    !/\.pdf$/i.test(url.pathname) ||
    url.username ||
    url.password
  )
    return status(404);
  if (request.method === "HEAD") return status(200);
  try {
    const pdf = await fetch(url, {
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(30000),
    });
    if (pdf.status !== 200 || !pdf.body) return status(502);
    return new Response(pdf.body, {
      headers: {
        ...headers,
        "Content-Type": "application/pdf",
        "Content-Disposition": 'inline; filename="SCENTORY-' + kind + '.pdf"',
      },
    });
  } catch {
    return status(502);
  }
}
export const HEAD = GET;
