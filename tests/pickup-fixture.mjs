// Loaded only by the isolated checkout test server.
const realFetch = globalThis.fetch;
globalThis.fetch = async (input, opts) => {
  const u = new URL(input.url || input);
  if (!u.hostname.endsWith("cdek.ru")) return realFetch(input, opts);
  if (u.hostname !== "api.edu.cdek.ru") throw Error("Live API prohibited");
  switch (u.pathname) {
    case "/v2/oauth/token":
      return Response.json({ access_token: "fixture" });
    case "/v2/location/cities":
      return Response.json([{ country_code: "RU", city: "Пермь", code: 123 }]);
    case "/v2/deliverypoints":
      return Response.json(
        ["Ленина, 10", "Сибирская, 15", "Пушкина, 4", "Мира, 20"].map(
          (address, i) => ({
            code: "TEST" + (i + 1),
            type: "PVZ",
            is_handout: i !== 3,
            location: { city_code: 123, latitude: 58, longitude: 56, address },
            work_time: "Пн–Вс 09:00–20:00",
          }),
        ),
      );
    default:
      throw Error("Unexpected CDEK endpoint");
  }
};
