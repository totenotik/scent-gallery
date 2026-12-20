import { db } from "@/lib/orders";
type Point = {
  code: string;
  address: string;
  lat: number;
  lon: number;
  hours: string;
  directions: string;
  phones: string[];
};

const text = (x: unknown) => (typeof x === "string" ? x.slice(0, 500) : "");
type City = { city: string; code: number; region: string };

let tokenCache: { until: number; value: string } | undefined;
let authenticating: Promise<string> | undefined;
function client() {
  const root =
    process.env.CDEK_MODE === "live"
      ? "https://api.cdek.ru/v2"
      : "https://api.edu.cdek.ru/v2";

  async function call(path: string, options: RequestInit) {
    const response = await fetch(root + path, {
      ...options,
      signal: AbortSignal.timeout(18000),
      redirect: "error",
      cache: "no-store",
    });
    if (response.status === 401) tokenCache = undefined;
    if (!response.ok) throw Error();
    return {
      rows: await response.json(),
      total: Number(response.headers.get("x-total-elements")),
    };
  }
  async function authenticate() {
    const { rows: token } = await call("/oauth/token", {
      method: "POST",
      body: new URLSearchParams({
        grant_type: "client_credentials",
        client_id: process.env.CDEK_CLIENT_ID!,
        client_secret: process.env.CDEK_CLIENT_SECRET!,
      }),
    });
    if (!token.access_token) throw Error();

    tokenCache = {
      until:
        Date.now() + Math.max(0, Number(token.expires_in || 300) - 60) * 1000,
      value: token.access_token,
    };
    return tokenCache.value;
  }
  return async (path: string) => {
    const bearer =
      tokenCache && tokenCache.until > Date.now()
        ? tokenCache.value
        : await (authenticating ??= authenticate().finally(() => {
            authenticating = undefined;
          }));
    return call(path, { headers: { Authorization: "Bearer " + bearer } });
  };
}
const normalize = (v: string) => v.trim().toLowerCase().replaceAll("ё", "е");
type Group = City & { points: Point[] };
let index: City[] = [];
let expires = 0;
let pending: Promise<City[]> | undefined;
const cacheName = "@RU-PVZ-v1";
const cityKey = (name: string, id: number) => name.toLowerCase() + "#" + id;
async function sync(mode: string) {
  const sql = db();
  const get = client();
  const groups = new Map<number, Group>();
  const seen = new Set<string>();
  const size = 500;
  let expected = 0;
  for (let page = 0; ; page++) {
    const { rows, total } = await get(
      "/deliverypoints?" +
        new URLSearchParams({
          country_code: "RU",
          type: "PVZ",
          is_handout: "true",
          page: String(page),
          size: String(size),
        }),
    );
    if (!Array.isArray(rows) || page >= 200) throw Error("Pickup pagination");
    if (!page) expected = total;
    const before = seen.size;
    for (const row of rows) {
      const loc = row.location;
      if (seen.has(row.code)) continue;
      seen.add(row.code);
      const code = Number(loc?.city_code);
      const city = text(loc?.city).trim();
      if (
        row.type !== "PVZ" ||
        row.is_handout === false ||
        !city ||
        !Number.isSafeInteger(code) ||
        code <= 0 ||
        (loc.country_code && loc.country_code !== "RU") ||
        !text(row.code) ||
        !text(loc.address) ||
        row.code.length > 80 ||
        row.code.length + loc.address.length > 248 ||
        city.length > 80
      )
        continue;
      let group = groups.get(code);
      if (!group) {
        group = {
          city,
          code,
          region: [loc.region, loc.sub_region].filter(Boolean).join(", "),
          points: [],
        };
        groups.set(code, group);
      }
      group.points.push({
        code: text(row.code),
        address: text(loc.address).trim(),
        lat: Number(loc.latitude) || 0,
        lon: Number(loc.longitude) || 0,
        hours: text(row.work_time),
        directions: text(row.address_comment),
        phones: Array.isArray(row.phones)
          ? row.phones
              .map((p: { number: string }) => text(p.number))
              .filter(Boolean)
          : [],
      });
    }

    if (expected ? seen.size >= expected : rows.length < size) break;
    if (before === seen.size) throw Error("Incomplete pickup directory");
  }
  if (!groups.size) throw Error("No pickup points");
  const cities: City[] = [];
  const data = [...groups.values()].map(({ points, ...city }) => {
    cities.push(city);
    return { city: cityKey(city.city, city.code), points };
  });
  // Publish the index and all city lists in one atomic statement.
  const payload = JSON.stringify([
    ...data,
    { city: cacheName, points: cities },
  ]);
  await sql`insert into shop.pickup_cache(mode,city,checked,points)
 select ${mode},city,now(),points from jsonb_to_recordset(${payload}::text::jsonb) as batch(city text,points jsonb)
 on conflict(mode,city) do update set checked=now(),points=excluded.points`;
  return cities;
}
let updating: Promise<void> | undefined;
async function refresh(mode: string) {
  const [saved] = await db()<
    { points: City[]; fresh: boolean }[]
  >`select points,checked>now()-interval '12 hours' as fresh from shop.pickup_cache where mode=${mode} and city=${cacheName} and checked>now()-interval '23 hours'`;
  if (saved) {
    // A cold process can serve the valid snapshot while refreshing all of Russia.
    if (!saved.fresh && !updating) {
      updating = sync(mode)
        .then(rows => { index = rows; })
        .catch(() => { /* Keep the last valid directory until the next check. */ })
        .finally(() => { updating = undefined; });
    }
    return saved.points;
  }
  return sync(mode);
}
async function directory(mode: string) {
  if (Date.now() >= expires && !pending) {
    pending = refresh(mode)
      .then((rows) => {
        index = rows;
        expires = Date.now() + 300000;
        return rows;
      })
      .catch(() => {
        expires = Date.now() + 30000;
        return index;
      })
      .finally(() => {
        pending = undefined;
      });
  }
  if (!index.length && pending) await pending;
  if (!index.length) throw Error("Directory unavailable");
  return index;
}
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const suggest = params.has("q");
  const directoryOnly = params.get("cities") === "ru";
  const city = directoryOnly
    ? "ru"
    : params
        .get(suggest ? "q" : "city")
        ?.trim()
        .toLowerCase();
  const selected = Number(params.get("code"));
  if (!Number.isSafeInteger(selected) || selected < 0)
    return Response.json({ points: [] }, { status: 400 });
  if (!city || !/^\p{L}[\p{L}\d .’'(),/-]{1,79}$/u.test(city))
    return Response.json({ points: [] }, { status: 400 });
  const env = process.env;
  if (
    env.CDEK_ENABLED !== "true" ||
    !["test", "live"].includes(env.CDEK_MODE || "") ||
    !env.CDEK_CLIENT_ID ||
    !env.CDEK_CLIENT_SECRET
  )
    return Response.json({ points: [] }, { status: 503 });
  try {
    const mode = env.CDEK_MODE!;
    const all = await directory(mode);
    if (directoryOnly)
      return Response.json(
        { cities: all, mapKey: env.YANDEX_MAPS_BROWSER_KEY || "" },
        { headers: { "Cache-Control": "public, max-age=600" } },
      );
    const q = normalize(city);
    const matches = all
      .filter((c) => normalize(c.city).startsWith(q))
      .sort(
        (a, b) =>
          a.city.length - b.city.length || a.city.localeCompare(b.city, "ru"),
      );
    const exact = matches.filter(
      (c) => normalize(c.city) === q && (!selected || c.code === selected),
    );
    if (suggest)
      return Response.json(
        { cities: matches },
        { headers: { "Cache-Control": "public, max-age=300" } },
      );
    const choice =
      exact.length === 1
        ? exact[0]
        : q === "москва"
          ? exact.find((c) => c.code === 44)
          : undefined;
    if (!choice)
      return Response.json({ points: [], cities: selected ? [] : matches });
    const [row] =
      await db()`select points from shop.pickup_cache where mode=${mode} and city=${cityKey(choice.city, choice.code)} and checked>now()-interval '24 hours'`;
    if (!row) throw Error();
    return Response.json(
      {
        points: row.points,
        city: choice.city,
        cityCode: choice.code,
        region: choice.region,
        mapKey: env.YANDEX_MAPS_BROWSER_KEY || "",
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json({ points: [] }, { status: 503 });
  }
}
