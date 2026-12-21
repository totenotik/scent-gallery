import {balance} from "@/app/account/_points/data";
import { owner } from "@/app/access";
import { customer, db } from "@/lib/orders";

export async function GET(request: Request) {
  const profile = await customer();
  const params = new URL(request.url).searchParams;
  const headers = { "Cache-Control": "private, no-store" };
  if (params.has("menu"))
    return Response.json({ client: !!profile, staff: await owner() }, { headers });
  if (profile && params.has("checkout") &&
    (!profile.name || !profile.phone || !profile.city || !profile.address)) {
    const [last] = await db()`select name,phone,city,address from shop.orders
      where customer=${profile.id} and status <> 'cancelled'
      order by created desc limit 1`;
    if (last) {
      profile.name ||= last.name;
      profile.phone ||= last.phone;
      // Never pair a saved address with a different city.
      if (!profile.city && !profile.address) profile.city = last.city;
      if (profile.city.trim().toLowerCase() === last.city.trim().toLowerCase())
        profile.address ||= last.address;
    }
  }
  if(profile && params.has("checkout"))return Response.json({...profile,balance:await balance(profile.id)},{headers});
  return Response.json(profile ?? null, { headers });
}
