import { readFile } from "node:fs/promises";
import { request } from "node:https";
import { join } from "node:path";

export async function credentials() {
  const file = join(process.env.SCENT_STUDIO_DIR || ".studio", ".tochka.json");
  const config = JSON.parse(await readFile(file, "utf8"));
  if (
    !/^\d{15}$/.test(config.merchantId) ||
    !/^\d{1,9}$/.test(config.customerCode) ||
    !config.ca ||
    !config.token
  )
    throw Error("Configuration");
  return config;
}

export async function bank(config, path, data = undefined) {
  return new Promise((resolve, reject) => {
    const req = request(
      "https://enter.tochka.com/uapi/acquiring/v1.0/" + path,
      {
        method: data ? "POST" : "GET",
        ca: config.ca,
        agent: false,
        headers: {
          Authorization: "Bearer " + config.token,
          "Content-Type": "application/json",
        },
        signal: AbortSignal.timeout(15000),
      },
      (res) => {
        let body = "";
        res.setEncoding("utf8");
        res.on("data", (chunk) => {
          body += chunk;
          if (body.length > 2000000) res.destroy(Error("Too large"));
        });
        res.on("error", reject);
        res.on("end", () => {
          if (res.statusCode < 200 || res.statusCode >= 300)
            return reject(Error("HTTP " + res.statusCode));
          try {
            resolve(JSON.parse(body).Data);
          } catch {
            reject(Error("Invalid response"));
          }
        });
      },
    );
    req.on("error", reject);
    req.end(data ? JSON.stringify({ Data: data }) : undefined);
  });
}

export function link(value) {
  if (typeof value !== "string" || !URL.canParse(value)) return null;
  const u = new URL(value);
  return ["https://merch.securepaytb.ru", "https://pay.tochka.com"].includes(
    u.origin,
  ) &&
    !u.username &&
    !u.password
    ? u.href
    : null;
}

// A committed reservation survives a timeout or crash after the bank accepts the request.
export async function issue(sql, config, id, version, delivery, label) {
  const [o] =
    await sql`update shop.orders set delivery=${delivery},version=version+1,
    tochka=jsonb_build_object('state','pending','merchant',${config.merchantId}::text)
    where id=${id} and version=${version} and not paid and status in ('new','confirmed','packing')
    and not exists(select from shop.invoices where purchase=orders.id) and (tochka is null or tochka->>'state'='expired') returning *`;
  if (!o) return "conflict";
  const amount = Number(o.subtotal) + delivery;
  const item = (name, price, quantity, paymentObject) => ({
    name,
    amount: price / 100,
    quantity,
    paymentObject,
    vatType: "none",
    paymentMethod: "full_payment",
  });
  // Split a discounted line only when a kopeck remainder cannot be divided evenly.
  const Items = o.items.flatMap((i) => {
    const net = i.price * i.qty - (i.discount || 0);
    const unit = Math.floor(net / i.qty),
      remainder = net % i.qty;
    const name = i.name.slice(0, 200) + " · " + label(i);
    return [
      item(name, unit, i.qty - remainder, "goods"),
      ...(remainder ? [item(name, unit + 1, remainder, "goods")] : []),
    ];
  });
  if (delivery) Items.push(item("Доставка СДЭК", delivery, 1, "service"));
  let state;
  try {
    if (
      !Number.isSafeInteger(amount) ||
      Items.reduce((n, i) => n + Math.round(i.amount * 100) * i.quantity, 0) !==
        amount
    )
      throw Error("Invalid total");
    const paymentLinkId = "SC-" + o.number + "-" + o.version;
    const data = await bank(config, "payments_with_receipt", {
      customerCode: config.customerCode,
      merchantId: config.merchantId,
      amount: amount / 100,
      paymentMode: ["card", "sbp"],
      ttl: 7200,
      paymentLinkId,
      purpose: "SCENTORY заказ №" + o.number,
      taxSystemCode: "usn_income",
      Client: { email: o.email },
      Items,
    });
    const url = link(data.paymentLink);
    if (
      !url ||
      !/^[a-f0-9-]{36}$/i.test(data.operationId) ||
      (data.merchantId && data.merchantId !== config.merchantId) ||
      (data.amount != null && Math.round(Number(data.amount) * 100) !== amount)
    )
      throw Error("Unexpected payment");
    state = {
      state: "open",
      merchant: config.merchantId,
      operation: data.operationId,
      url,
      amount,
      paymentLinkId,
    };
  } catch (e) {
    // Definitive validation/authentication failures are safe to retry.
    const rejected = /^HTTP (400|401|403|422)$/.test(e.message);
    await sql`update shop.orders set tochka=${rejected ? null : sql.json({ state: "review" })},version=version+1
      where id=${id} and tochka->>'state'='pending'`;
    return rejected ? "rejected" : "review";
  }
  await sql`update shop.orders set tochka=${sql.json(state)},version=version+1
    where id=${id} and tochka->>'state'='pending'`;
  return "";
}

export async function reconcile(sql, config, o) {
  const p = o.tochka;
  if (!["open", "paid", "partial"].includes(p?.state) || p.merchant !== config.merchantId)
    throw Error("Wrong merchant");
  const { Operation } = await bank(
    config,
    "payments/" + encodeURIComponent(p.operation),
  );
  const result = Operation?.[0];
  if (
    Operation?.length !== 1 ||
    result.operationId !== p.operation ||
    result.merchantId !== p.merchant ||
    Math.round(Number(result.amount) * 100) !== p.amount ||
    (result.paymentLinkId && result.paymentLinkId !== p.paymentLinkId) ||
    (result.currency && result.currency !== "RUB")
  )
    throw Error("Payment mismatch");
  if (p.state === "partial" && result.status !== "REFUNDED") {
    await sql`update shop.orders set checked_at=now() where id=${o.id} and tochka->>'state'='partial' and tochka->>'operation'=${p.operation}`;
    return;
  }
  if (p.state !== "open" || ["REFUNDED", "REFUNDED_PARTIALLY", "ON-REFUND"].includes(result.status)) {
    if (result.status === "APPROVED") {
      await sql`update shop.orders set checked_at=now() where id=${o.id} and paid and tochka->>'state'='paid' and tochka->>'operation'=${p.operation} and subtotal+delivery=${p.amount}`;
    } else if (
      ["REFUNDED", "REFUNDED_PARTIALLY", "ON-REFUND"].includes(result.status)
    ) {
      const full = result.status === "REFUNDED";
      await sql`update shop.orders set paid=false,version=version+1,checked_at=now(),
       status=case when ${full} then 'cancelled' else status end,
       tochka=jsonb_set(tochka,'{state}',to_jsonb(${full ? "refunded" : "partial"}::text))
       where id=${o.id} and tochka->>'state'=${p.state} and tochka->>'operation'=${p.operation} and subtotal+delivery=${p.amount}`;
    }
    return;
  }
  const paid = result.status === "APPROVED";
  if (!paid && result.status !== "EXPIRED") {
    await sql`update shop.orders set checked_at=now() where id=${o.id} and reward is not null and tochka->>'state'='open' and tochka->>'operation'=${p.operation}`;
    return;
  }
  await sql`update shop.orders set paid=${paid},checked_at=now(),version=version+1,
    tochka=jsonb_set(tochka,'{state}',to_jsonb(${paid ? "paid" : "expired"}::text))
    where id=${o.id} and tochka->>'operation'=${p.operation} and tochka->>'state'='open'
    and subtotal+delivery=${p.amount} and not paid and status not in ('cancelled','done')`;
}
