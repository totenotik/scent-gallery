import { customer } from "@/lib/orders";
export async function GET() {
  const profile = await customer();
  return Response.json(profile ?? null, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
