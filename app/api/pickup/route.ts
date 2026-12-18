type Point = {
  code: string;
  address: string;
  lat: number;
  lon: number;
  hours: string;
  directions: string;
  phones: string[];
};
const cache = new Map<string, { time: number; points: Point[] }>();
const loading = new Map<string, Promise<Point[]>>();
let windowStart = 0,
  requests = 0;
const text = (x: unknown) => (typeof x === "string" ? x.slice(0, 500) : "");
async function load(city: string) {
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
    if (!response.ok) throw Error();
    return response.json();
  }
  const token = await call("/oauth/token", {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: process.env.CDEK_CLIENT_ID!,
      client_secret: process.env.CDEK_CLIENT_SECRET!,
    }),
  });
  if (!token.access_token) throw Error();
  const headers = { Authorization: "Bearer " + token.access_token };
  const cities = await call(
    "/location/cities?" +
      new URLSearchParams({ country_codes: "RU", city, size: "50" }),
    { headers },
  );
  const matches = cities.filter(
    (x: { country_code: string; city: string }) =>
      x.country_code === "RU" && x.city.toLowerCase() === city,
  );
  if (matches.length !== 1 || !Number.isSafeInteger(matches[0].code)) return [];
  const code = matches[0].code;
  const result = new Map<string, Point>();
  for (let page = 0; page < 20; page++) {
    const rows = await call(
      "/deliverypoints?" +
        new URLSearchParams({
          city_code: String(code),
          type: "PVZ",
          is_handout: "true",
          page: String(page),
          size: "500",
        }),
      { headers },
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
        !Number.isFinite(loc.latitude) ||
        !Number.isFinite(loc.longitude)
      )
        continue;
      result.set(row.code, {
        code: text(row.code),
        address: text(loc.address),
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
    if (before === result.size) throw Error();
  }
  throw Error();
}
export async function GET(req: Request) {
  const city = new URL(req.url).searchParams.get("city")?.trim().toLowerCase();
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
    const hit = cache.get(city);
    let points = hit?.points;
    if (!hit || Date.now() - hit.time > 43200000) {
      let task = loading.get(city);
      if (!task) {
        if (Date.now() - windowStart > 60000) {
          windowStart = Date.now();
          requests = 0;
        }
        if (loading.size >= 5 || ++requests > 24)
          return Response.json({ points: [] }, { status: 429 });
        task = load(city)
          .then((result) => {
            if (cache.size >= 80) cache.delete(cache.keys().next().value!);
            cache.set(city, { points: result, time: Date.now() });
            return result;
          })
          .finally(() => loading.delete(city));
        loading.set(city, task);
      }
      points = await task;
    }
    return Response.json(
      { points, mapKey: env.YANDEX_MAPS_BROWSER_KEY || "" },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json({ points: [] }, { status: 503 });
  }
}
