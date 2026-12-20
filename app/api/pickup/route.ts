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
const loading = new Map<string, Promise<Point[]>>();
let windowStart = 0,
  requests = 0;
const text = (x: unknown) => (typeof x === "string" ? x.slice(0, 500) : "");
type City = { city: string; code: number; region: string };
const suggestions = new Map<string, { until: number; data: Promise<City[]> }>();
let tokenCache: { until: number; value: string } | undefined;
let authenticating: Promise<string> | undefined;
function client() {
  const root =
    process.env.CDEK_MODE === "live"
      ? "https://api.cdek.ru/v2"
      : "https://api.edu.cdek.ru/v2";
  const signal = AbortSignal.timeout(14000);
  async function call(path: string, options: RequestInit) {
    const response = await fetch(root + path, {
      ...options,
      signal,
      redirect: "error",
      cache: "no-store",
    });
    if (response.status === 401) tokenCache = undefined;
    if (!response.ok) throw Error();
    return response.json();
  }
  async function authenticate() {
    const token = await call("/oauth/token", {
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
async function cities(query: string) {
  const get = client();
  const params = new URLSearchParams({ country_codes: "RU", size: "100" });
  params.set("city", query);
  const result = new Map<number, City>();
  function add(rows: Record<string, unknown>[]) {
    for (const row of rows) {
      const city = text(row.city || row.name);
      const id = Number(row.code || row.city_code);
      if (
        (row.country_code && row.country_code !== "RU") ||
        !Number.isSafeInteger(id) ||
        id <= 0 ||
        !normalize(city).startsWith(normalize(query))
      )
        continue;
      result.set(id, {
        city,
        code: id,
        region:
          text(row.full_name) ||
          [row.region, row.sub_region].filter(Boolean).join(", "),
      });
    }
  }
  add(await get("/location/cities?" + params));
  if (!result.size)
    add(
      await get(
        "/location/suggest/cities?" +
          new URLSearchParams({ name: query, country_code: "RU" }),
      ),
    );
  return [...result.values()].sort(
    (a, b) =>
      a.city.length - b.city.length || a.city.localeCompare(b.city, "ru"),
  );
}
function lookup(query: string) {
  const hit = suggestions.get(query);
  if (hit && hit.until > Date.now()) return hit.data;
  if (++hints > 120) throw Error();
  if (suggestions.size >= 256)
    suggestions.delete(suggestions.keys().next().value!);
  const data = cities(query).catch((e) => {
    suggestions.delete(query);
    throw e;
  });
  suggestions.set(query, { until: Date.now() + 600000, data });
  return data;
}
let hints = 0;
async function load(city: string, selected: number) {
  // CDEK city 44 is Moscow, distinct from villages with the same name.
  const capital = city === "москва" && (!selected || selected === 44);
  const choices = capital
    ? []
    : (await lookup(city)).filter(
        (x) =>
          normalize(x.city) === normalize(city) &&
          (!selected || x.code === selected),
      );
  const code = capital
    ? 44
    : choices.length === 1
      ? choices[0].code
      : undefined;
  if (!code) return [];
  const get = client();
  const result = new Map<string, Point>();
  for (let page = 0; page < 20; page++) {
    const rows = await get(
      "/deliverypoints?" +
        new URLSearchParams({
          city_code: String(code),
          type: "PVZ",
          is_handout: "true",
          page: String(page),
          size: "500",
        }),
    );
    if (!Array.isArray(rows)) throw Error();
    const before = result.size;
    for (const row of rows) {
      const loc = row.location;
      if (
        row.type !== "PVZ" ||
        row.is_handout === false ||
        Number(loc?.city_code) !== code ||
        !text(row.code) ||
        !text(loc.address) ||
        row.code.length > 80 ||
        row.code.length + loc.address.length > 248 ||
        !Number.isFinite(loc.latitude) ||
        !Number.isFinite(loc.longitude)
      )
        continue;
      result.set(row.code, {
        code: text(row.code),
        address: text(loc.address).trim(),
        lat: loc.latitude,
        lon: loc.longitude,
        hours: text(row.work_time),
        directions: text(row.address_comment),
        phones: Array.isArray(row.phones)
          ? row.phones
              .map((p: { number: string }) => text(p.number))
              .filter(Boolean)
          : [],
      });
    }
    if (rows.length < 500) return [...result.values()];
    if (before === result.size && before > 0) return [...result.values()];
  }
  throw Error();
}
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const suggest = params.has("q");
  const city = params
    .get(suggest ? "q" : "city")
    ?.trim()
    .toLowerCase();
  const selected = Number(params.get("code"));
  if (!Number.isSafeInteger(selected) || selected < 0)
    return Response.json({ points: [] }, { status: 400 });
  if (!city || !/^\p{L}[\p{L} .-]{1,79}$/u.test(city))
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
    if (Date.now() - windowStart > 60000) {
      windowStart = Date.now();
      requests = hints = 0;
    }
    if (suggest)
      return Response.json(
        { cities: (await lookup(city)).slice(0, 10) },
        { headers: { "Cache-Control": "public, max-age=300" } },
      );
    const key = selected ? city + "#" + selected : city;
    const sql = db();
    const mode = env.CDEK_MODE!;
    const [hit] = await sql<
      { points: Point[]; fresh: boolean }[]
    >`select points, checked>now()-interval '12 hours' as fresh from shop.pickup_cache where mode=${mode} and city=${key} and checked>now()-interval '24 hours'`;
    let points = hit?.points;
    if (!hit?.fresh) {
      let task = loading.get(key);
      if (!task) {
        if (loading.size >= 5 || ++requests > 24)
          return Response.json({ points: [] }, { status: 429 });
        task = load(city, selected)
          .then(async (result) => {
            if (!result.length) return result;
            await sql`insert into shop.pickup_cache(mode,city,checked,points) values(${mode},${key},now(),${sql.json(result)})
            on conflict(mode,city) do update set checked=now(),points=excluded.points`;
            return result;
          })
          .finally(() => loading.delete(key));
        loading.set(key, task);
      }
      points = await task.catch((e) => {
        if (hit) return hit.points;
        throw e;
      });
    }
    return Response.json(
      {
        points,
        ...(!points.length && !selected
          ? { cities: (await lookup(city)).slice(0, 10) }
          : {}),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json({ points: [] }, { status: 503 });
  }
}
