import postgres from "postgres";
import { pathToFileURL } from "node:url";
const pack = { weight: 1000, length: 18, width: 17, height: 16 };
const normalize = (s) =>
  s
    .toLowerCase()
    .replace(/^(?:г\.?\s*)?пермь,?\s*/, "")
    .replace(/(?:^|\s)(?:ул(?:ица)?|д(?:ом)?)\.?\s*/g, " ")
    .replace(/[\s,.]/g, "");
export function cheapest(rows) {
  return rows
    .filter(
      (r) =>
        r.delivery_mode === 4 &&
        Number.isInteger(r.tariff_code) &&
        r.tariff_code > 0 &&
        Number.isFinite(r.delivery_sum) &&
        r.delivery_sum > 0 &&
        (!r.currency || r.currency === "RUB"),
    )
    .sort(
      (a, b) => a.delivery_sum - b.delivery_sum || a.period_max - b.period_max,
    )[0];
}
/** @param {{id:string, version:number, action:"create"|"refresh"} | null} [single] */
export async function sync(sql, env, request, single = null) {
  const mode = env.CDEK_MODE;
  if (
    env.CDEK_ENABLED !== "true" ||
    !["live", "test"].includes(mode) ||
    !env.CDEK_CLIENT_ID ||
    !env.CDEK_CLIENT_SECRET
  )
    return;
  const from = env.CDEK_AUTO_FROM;
  const create =
    env.CDEK_CREATE_ENABLED === "true" &&
    /(Z|[+-]\d\d:\d\d)$/.test(from) &&
    Number.isFinite(Date.parse(from));
  // An owner action can only read or create one shipment, never drain the queue.
  const pending =
    await sql`select s.*,o.pickup from shop.shipments s join shop.orders o on o.id=s.order_id where ${single ? sql`s.order_id=${single.id}` : sql`true`} and s.mode=${mode} and s.state='pending' and o.tracking='' order by s.updated limit 30`;
  const permission = single
    ? sql`o.id=${single.id} and o.version=${single.version}`
    : sql`o.paid and o.delivery is not null
 and not exists(select 1 from jsonb_array_elements(o.items) item where (item->>'ml')::numeric>0)
 and coalesce((select sum((item->>'mg')::numeric * (item->>'qty')::numeric) from jsonb_array_elements(o.items) item),0)<=1000000
 and exists(select 1 from shop.payment_events e where e.order_id=o.id and not e.revoked and e.currency='RUB' and e.amount=o.subtotal+o.delivery and e.confirmed_at>=o.created and e.confirmed_at<=now() and e.confirmed_at>=${create ? new Date(from) : new Date()})`;
  const eligible = sql`${permission} and o.status in ('new','confirmed','packing') and o.tracking='' and o.pickup->>'mode'=${mode}
 and coalesce(o.pickup->>'code','')<>''
 and not exists(select 1 from shop.shipments s where s.order_id=o.id)`;
  const orders = (single ? single.action === "create" : create)
    ? await sql`select * from shop.orders o where ${eligible} order by o.created limit 30`
    : [];
  if (!orders.length && !pending.length) return;
  const root =
    mode === "live" ? "https://api.cdek.ru/v2" : "https://api.edu.cdek.ru/v2";
  let token;
  async function call(path, body) {
    const res = await request(root + path, {
      method: body ? "POST" : "GET",
      signal: AbortSignal.timeout(14000),
      redirect: "error",
      cache: "no-store",
      headers: token
        ? {
            Authorization: "Bearer " + token,
            "Content-Type": "application/json",
          }
        : {},
      body: token ? JSON.stringify(body) : body,
    });
    if (!res.ok) throw Error("CDEK " + res.status);
    return res.json();
  }
  token = (
    await call(
      "/oauth/token",
      new URLSearchParams({
        grant_type: "client_credentials",
        client_id: env.CDEK_CLIENT_ID,
        client_secret: env.CDEK_CLIENT_SECRET,
      }),
    )
  ).access_token;
  if (!token) throw Error("OAuth");
  for (const s of pending) {
    try {
      const result = await call("/orders/" + s.carrier_uuid);
      const r = result.entity;
      if (
        result.requests?.some((x) => x.state === "INVALID") ||
        r?.uuid !== s.carrier_uuid ||
        r?.number !== s.merchant_number ||
        r?.delivery_point !== s.pickup.code
      )
        throw Error();
      if (!/^\d+$/.test(r.cdek_number)) {
        await sql`update shop.shipments set updated=now() where order_id=${s.order_id}`;
        continue;
      }
      await sql.begin(async (t) => {
        const updated =
          await t`update shop.orders set tracking=${String(r.cdek_number)},version=version+1 where id=${s.order_id} and tracking='' and status!='cancelled'`;
        if (updated.count)
          await t`update shop.shipments set state='registered',updated=now() where order_id=${s.order_id}`;
      });
    } catch {
      await sql`update shop.shipments set updated=now() where order_id=${s.order_id}`;
      console.error("Проверьте статус", s.merchant_number);
    }
  }
  if (!orders.length) return;
  const cities = await call(
    "/location/cities?country_codes=RU&city=" + encodeURIComponent("Пермь"),
  );
  const perm = cities.filter(
    (c) => c.country_code === "RU" && c.city === "Пермь",
  );
  if (perm.length !== 1 || !Number.isInteger(perm[0].code))
    throw Error("Origin city");
  const city = perm[0].code;
  const points = await call(
    "/deliverypoints?city_code=" +
      city +
      "&type=PVZ&is_reception=true&size=500",
  );
  const origin = points.filter(
    (p) =>
      p.type === "PVZ" &&
      p.is_reception === true &&
      p.location.city_code === city &&
      normalize(p.location.address) === "солдатова29/2" &&
      (!env.CDEK_SHIPMENT_POINT || env.CDEK_SHIPMENT_POINT === p.code),
  );
  if (origin.length !== 1 || !origin[0].code) throw Error("Check origin PVZ");
  for (const o of orders) {
    const number = o.im_number || "SCENTORY-" + o.number;
    let claimed = false;
    try {
      const rows = await call(
        "/deliverypoints?code=" + encodeURIComponent(o.pickup.code),
      );
      const targets = rows.filter(
        (p) =>
          p.code === o.pickup.code &&
          p.type === "PVZ" &&
          p.is_handout === true &&
          p.location.city.toLowerCase() === o.city.toLowerCase() &&
          p.code + ", " + p.location.address.trim() === o.address,
      );
      if (
        targets.length !== 1 ||
        !Number.isInteger(targets[0].location.city_code)
      )
        throw Error();
      const quote = await call("/calculator/tarifflist", {
        type: 1,
        currency: 1,
        from_location: { code: city },
        to_location: { code: targets[0].location.city_code },
        packages: [pack],
      });
      const best = cheapest(quote.tariff_codes);
      if (!best) throw Error();
      const payload = {
        type: 1,
        number,
        tariff_code: best.tariff_code,
        shipment_point: origin[0].code,
        delivery_point: o.pickup.code,
        recipient: { name: o.name, email: o.email, phones: [{ number: "+" + o.phone }] },
        delivery_recipient_cost: { value: 0 },
        packages: [
          {
            ...pack,
            number: "1",
            items: [
              {
                name: "Ароматические компоненты",
                ware_key: "100",
                amount: 1,
                cost: 100,
                weight: pack.weight,
                payment: { value: 0 },
              },
            ],
          },
        ],
      };
      // Persist the gate before POST, including when a timeout leaves the outcome unknown.
      const lock =
        await sql`insert into shop.shipments(order_id,mode,merchant_number,tariff,price,state)
 select o.id,${mode},${number},${best.tariff_code},${Math.round(best.delivery_sum * 100)},'posting' from shop.orders o where o.id=${o.id} and o.version=${o.version} and ${eligible} on conflict do nothing returning order_id`;
      if (!lock.length) continue;
      claimed = true;
      const response = await call("/orders", payload);
      if (
        !response.entity?.uuid ||
        response.requests?.some((x) => x.state === "INVALID")
      )
        throw Error();
      await sql`update shop.shipments set carrier_uuid=${response.entity.uuid},state='pending',updated=now() where order_id=${o.id}`;
    } catch {
      if (claimed)
        await sql`update shop.shipments set state='review',updated=now() where order_id=${o.id} and state='posting'`;
      console.error("Требуется сверка", number);
    }
  }
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const sql = postgres(process.env.DATABASE_URL, { max: 2 });
  try {
    await sync(sql, process.env, fetch);
  } catch {
    console.error("Проверьте подключение СДЭК, БД и пункт отправления");
    process.exitCode = 1;
  } finally {
    await sql.end();
  }
}
