import { owner } from "@/lib/store";
import { customer } from "@/lib/orders";
export async function GET(request: Request) {
  const profile = await customer();
  const data = new URL(request.url).searchParams.has("menu")
    ? { client: !!profile, staff: await owner() }
    : profile ?? null;
  return Response.json(data, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
