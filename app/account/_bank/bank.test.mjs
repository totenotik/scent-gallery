import { test } from "node:test";
import assert from "node:assert/strict";
import { syncBuiltinESMExports } from "node:module";
import { EventEmitter } from "node:events";
import https from "node:https";
import { issue, link, reconcile } from "./bank.mjs";

test("Only bank URLs are offered to buyers", () => {
  assert.equal(link("https://merch.securepaytb.ru.example.org/"), null);
  assert.equal(link("http://merch.securepaytb.ru/"), null);
  assert.equal(
    link("https://merch.securepaytb.ru/order/"),
    "https://merch.securepaytb.ru/order/",
  );
});
test("A stale version cannot request a second payment", async () => {
  assert.equal(
    await issue(
      async () => [],
      {},
      "order",
      1,
      59500,
      () => "",
    ),
    "conflict",
  );
});
test("Check merchant, reference, amount and final status before marking paid", async (t) => {
  const config = { merchantId: "123456789012345", token: "test" };
  const order = {
    id: "test",
    tochka: {
      operation: "op",
      merchant: config.merchantId,
      state: "open",
      amount: 1494500,
      paymentLinkId: "SC-1-1",
    },
  };
  const data = {
    operationId: "op",
    merchantId: config.merchantId,
    amount: 14945,
    paymentLinkId: "SC-1-1",
    status: "APPROVED",
  };
  let response;
  let updates = 0;
  const sql = async () => {
    updates++;
  };
  t.mock.method(https, "request", (_url, _options, receive) => {
    const req = new EventEmitter();
    req.end = () => {
      const res = new EventEmitter();
      res.statusCode = 200;
      res.setEncoding = () => {};
      receive(res);
      res.emit("data", JSON.stringify({ Data: { Operation: [response] } }));
      res.emit("end");
    };
    return req;
  });
  syncBuiltinESMExports();
  try {
    for (const change of [
      { merchantId: "different" },
      { amount: 14350 },
      { operationId: "wrong" },
      { paymentLinkId: "SC-2-1" },
    ]) {
      response = { ...data, ...change };
      await assert.rejects(reconcile(sql, config, order), /mismatch/);
    }
    response = { ...data, status: "AUTHORIZED" };
    await reconcile(sql, config, order);
    assert.equal(updates, 0);
    response = data;
    await reconcile(sql, config, order);
    assert.equal(updates, 1);
  } finally {
    t.mock.restoreAll();
    syncBuiltinESMExports();
  }
});
