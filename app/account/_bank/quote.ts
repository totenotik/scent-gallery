"use server";

import { owner } from "@/app/access";
import { db, type Order } from "@/lib/orders";
import { client } from "@/app/api/pickup/client";
import { cheapest } from "@/scripts/cdek.mjs";
import { z } from "zod";

export async function estimate(id: string) {
  if (!z.uuid().safeParse(id).success || !(await owner())) return null;
  if (process.env.CDEK_ENABLED !== "true" || process.env.CDEK_MODE !== "live")
    return null;
  try {
    const [order] = await db()<
      Order[]
    >`select pickup,city,address from shop.orders
      where id=${id} and not paid and delivery is null and status not in ('done','cancelled')`;
    const point = order?.pickup;
    if (!point?.code || point.mode !== "live") return null;
    const call = client();
    const [origin, dest] = await Promise.all(
      [process.env.CDEK_SHIPMENT_POINT || "PRM19", point.code].map((code) =>
        call("/deliverypoints?code=" + encodeURIComponent(code)),
      ),
    );
    const [a] = origin.rows,
      [b] = dest.rows;
    if (
      origin.rows.length !== 1 ||
      dest.rows.length !== 1 ||
      a.type !== "PVZ" ||
      !a.is_reception ||
      a.location.city !== "Пермь" ||
      b.code !== point.code ||
      b.type !== "PVZ" ||
      !b.is_handout ||
      b.location.city.toLowerCase() !== order.city.toLowerCase() ||
      b.code + ", " + b.location.address.trim() !== order.address
    )
      return null;
    const { rows } = await call("/calculator/tarifflist", {
      type: 1,
      currency: 1,
      from_location: { code: a.location.city_code },
      to_location: { code: b.location.city_code },
      packages: [{ weight: 1000, length: 18, width: 17, height: 16 }],
    });
    const best = cheapest(rows.tariff_codes);
    return best ? Math.round(best.delivery_sum * 100) : null;
  } catch {
    return null;
  }
}
