import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { sync } from "../scripts/cdek.mjs";
if (
  process.env.DATABASE_URL ||
  !process.env.PGHOST?.startsWith("/") ||
  process.env.SC_TEST_DB !== "1"
)
  throw Error("Disposable local database required");
const sql = postgres({ max: 1 });
const env = {
  CDEK_ENABLED: "true",
  CDEK_CREATE_ENABLED: "true",
  CDEK_MODE: "test",
  CDEK_AUTO_FROM: new Date(Date.now() - 60000).toISOString(),
  CDEK_CLIENT_ID: "test",
  CDEK_CLIENT_SECRET: "test",
};
let calls = 0,
  number,
  body,
  timeout = false;
let uuid;
async function mock(url, options) {
  const path = new URL(url).pathname.replace("/v2", "");
  if (path === "/oauth/token") return Response.json({ access_token: "test" });
  if (path === "/location/cities")
    return Response.json([{ country_code: "RU", city: "Пермь", code: 1 }]);
  if (path === "/deliverypoints")
    return Response.json([
      {
        type: "PVZ",
        is_reception: true,
        location: { city_code: 1, address: "ул. Солдатова, 29/2" },
        code: "ORIGIN",
      },
      {
        type: "PVZ",
        is_handout: true,
        location: { city: "Москва", city_code: 2, address: "Тест" },
        code: "DEST",
      },
    ]);
  if (path === "/calculator/tarifflist")
    return Response.json({
      tariff_codes: [780, 370, 1950, 90].map((delivery_sum, i) => ({
        tariff_code: i + 1,
        delivery_sum,
        delivery_mode: i === 3 ? 1 : 4,
      })),
    });
  if (path === "/orders") {
    uuid = randomUUID();
    calls++;
    body = JSON.parse(options.body);
    number = body.number;
    if (timeout) throw Error();
    return Response.json({ entity: { uuid } });
  }
  if (path === "/orders/" + uuid)
    return Response.json({
      entity: { uuid, number, delivery_point: "DEST", cdek_number: "1234567" },
    });
  throw Error(path);
}
try {
  await sql
    .begin(async (t) => {
      t.begin = (fn) => t.savepoint(fn);
      const manual = {...env, CDEK_CREATE_ENABLED:"false", CDEK_AUTO_FROM:""};
      for (const item of [{mg:0,ml:100,qty:1},{mg:600000,qty:2}, {mg:10000,qty:1}]) {
        const id = randomUUID(), n = calls;
        await t`insert into shop.orders(id,email,name,phone,city,address,items,subtotal,pickup) values(${id},'test@example.org','Тест Тест','79000000000','Москва','DEST, Тест',${t.json([item])},120000,'{"mode":"test","code":"DEST"}')`;
        const input = {id, version:0, action:"create"};
        await sync(t, manual, mock);
        await sync(t, manual, mock, {...input, version:1});
        await sync(t, manual, mock, {...input, action:"refresh"});
        assert.equal(calls,n);
        await sync(t, manual, mock, input);
        assert.equal(calls,n+1);
        assert.equal(body.delivery_point,"DEST");
        assert.deepEqual(body.recipient,{name:"Тест Тест",email:"test@example.org",phones:[{number:"+79000000000"}]});
        assert.equal(body.tariff_code,2);
        assert.equal(body.packages[0].weight,1000);
        await sync(t, manual, mock, {...input,action:"refresh"});
        await sync(t, manual, mock, input);
        assert.equal(calls,n+1);
        const [row]=await t`select paid,tracking from shop.orders where id=${id}`;
        assert.equal(row.paid,false);
        assert.equal(row.tracking,"1234567");
      }
      for (const fail of [false, true]) {
        timeout = fail;
        const id = randomUUID();
        await t`insert into shop.orders(id,email,name,phone,city,address,items,subtotal,delivery,paid,pickup) values(${id},'test@example.org','Тест Тест','79000000000','Москва','DEST, Тест','[]',120000,30000,true,'{"mode":"test","code":"DEST"}')`;
        const n = calls;
        const pay = (amount) =>
          t`insert into shop.payment_events(receipt,order_id,amount,currency,confirmed_at) values(${randomUUID()},${id},${amount},'RUB',now())`;
        await pay(1000);
        await sync(t, env, mock);
        assert.equal(calls, n);
        await pay(150000);
        for (const item of [{mg:0,ml:100,qty:1},{mg:600000,qty:2}]) {
          await t`update shop.orders set items=${t.json([item])} where id=${id}`;
          await sync(t, env, mock);
          assert.equal(calls, n);
        }
        await t`update shop.orders set items='[]' where id=${id}`;
        await sync(t, { ...env, CDEK_CREATE_ENABLED: "false" }, mock);
        assert.equal(calls, n);
        await sync(t, env, mock);
        await sync(t, env, mock);
        await sync(t, env, mock);
        assert.equal(calls, n + 1);
        assert.equal(body.tariff_code, 2);
        assert.equal(body.shipment_point, "ORIGIN");
        assert.equal(body.delivery_recipient_cost.value, 0);
        assert.deepEqual(body.packages, [
          {
            number: "1",
            length: 18,
            width: 17,
            height: 16,
            weight: 1000,
            items: [
              {
                name: "Ароматические компоненты",
                ware_key: "100",
                amount: 1,
                cost: 100,
                payment: { value: 0 },
                weight: 1000,
              },
            ],
          },
        ]);
        const [result] =
          await t`select tracking,state from shop.orders join shop.shipments on order_id=id where id=${id}`;
        assert.equal(result.state, fail ? "review" : "registered");
        assert.equal(result.tracking, fail ? "" : "1234567");
      }
      throw new Error("rollback-test");
    })
    .catch((e) => {
      if (e.message !== "rollback-test") throw e;
    });
  console.log("SHIPMENTS OK");
} finally {
  await sql.end();
}
