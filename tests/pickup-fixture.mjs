let shipment, checks = 0;
// Loaded only by the isolated checkout test server.
const realFetch = globalThis.fetch;
globalThis.fetch = async (input, opts) => {
  const u = new URL(input.url || input);
  if (!u.hostname.endsWith("cdek.ru")) return realFetch(input, opts);
  if (u.hostname !== "api.edu.cdek.ru") throw Error("Live API prohibited");
  if (u.pathname === "/v2/oauth/token")
    return Response.json({ access_token: "fixture" });
  if (u.pathname === "/v2/location/cities")
    return Response.json([{country_code:"RU", city:"Пермь", code:123}]);
  if (u.pathname === "/v2/deliverypoints" && u.searchParams.has("is_reception"))
    return Response.json([{type:"PVZ", code:"ORIGIN", is_reception:true, location:{city_code:123,address:"Солдатова, 29/2"}}]);
  if (u.pathname === "/v2/deliverypoints" && u.searchParams.get("code")==="TEST1")
    return Response.json([{type:"PVZ", code:"TEST1", is_handout:true, location:{city_code:123,city:"Пермь",address:"Ленина, 10"}}]);
  if (u.pathname === "/v2/deliverypoints" && u.searchParams.get("code")==="TEST2")
    return Response.json([]);
  if (u.pathname === "/v2/calculator/tarifflist")
    return Response.json({tariff_codes:[{delivery_mode:4,tariff_code:136,delivery_sum:250}]});
  if (u.pathname === "/v2/orders" && !shipment) {
    const data=JSON.parse(opts.body);
    shipment={uuid:crypto.randomUUID(),delivery_point:data.delivery_point,number:data.number};
    return Response.json({entity:shipment});
  }
  if (shipment && u.pathname === "/v2/orders/"+shipment.uuid)
    return Response.json({entity:{...shipment,cdek_number:checks++ ? "123456789" : undefined}});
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
      latitude: 55+i*0.0001,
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
          latitude: 58+i*0.02,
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
