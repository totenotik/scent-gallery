// Loaded only by the isolated checkout test server.
const realFetch = globalThis.fetch;
globalThis.fetch = async (input, opts) => {
  const u = new URL(input.url || input);
  if (!u.hostname.endsWith("cdek.ru")) return realFetch(input, opts);
  if (u.hostname !== "api.edu.cdek.ru") throw Error("Live API prohibited");
  if (u.pathname === "/v2/oauth/token")
    return Response.json({ access_token: "fixture" });
  if (
    u.pathname !== "/v2/deliverypoints" ||
    u.searchParams.get("country_code") !== "RU"
  )
    throw Error("Expected Russian pickup directory");
  const size = Number(u.searchParams.get("size"));
  const start = Number(u.searchParams.get("page")) * size;
  const rows = Array.from({ length: 501 }, (_, i) => ({
    code: "MSK" + i,
    type: "PVZ",
    is_handout: true,
    location: {
      city: "Москва",
      city_code: 44,
      region: "Москва",
      latitude: 55,
      longitude: 37,
      address: "Тестовая, " + i,
    },
  }));
  rows.push(
    ...["Ленина, 10", "Сибирская, 15", "Пушкина, 4", "Мира, 20"].map(
      (address, i) => ({
        code: "TEST" + (i + 1),
        type: "PVZ",
        is_handout: i !== 3,
        location: {
          city: "Пермь",
          region: "Пермский край",
          city_code: 123,
          latitude: 58,
          longitude: 56,
          address,
        },
        work_time: "Пн–Вс 09:00–20:00",
      }),
    ),
  );
  return Response.json(rows.slice(start, start + size), {
    headers: { "x-total-elements": String(rows.length) },
  });
};
