"use server";
import { client as pickupClient } from "../api/pickup/client";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { db, digest, customer, stages, type Line } from "@/lib/orders";
import { read } from "@/lib/store";
import { owner, adminId, staffProof } from "@/app/access";

const email = z.email().max(254).toLowerCase();
const profile = z.object({
  name: z
    .string()
    .trim()
    .min(3)
    .max(150)
    .regex(/^\p{L}[\p{L}'’-]*(?:\s+\p{L}[\p{L}'’-]*)+$/u),
  phone: z
    .string()
    .max(24)
    .regex(/^\+?[\d ()-]+$/)
    .transform((x) => x.replace(/\D/g, "").replace(/^8/, "7"))
    .pipe(z.string().regex(/^7\d{10}$/)),
  city: z.string().trim().min(2).max(80).regex(/\p{L}/u),
  address: z
    .string()
    .trim()
    .min(3)
    .max(250)
    .regex(/[\p{L}\d]/u),
});
const sessionSeconds = 14 * 24 * 60 * 60;
const attempts = new Map<string, number>();
let expires = 0,
  total = 0;
function allow(key: string) {
  if (Date.now() > expires) {
    attempts.clear();
    total = 0;
    expires = Date.now() + 60000;
  }
  if (++total > 100) return false;
  const n = attempts.get(key) || 0;
  attempts.set(key, n + 1);
  return n < 10;
}
function hash(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(
      password,
      salt,
      64,
      { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
      (error, key) => (error ? reject(error) : resolve(key)),
    ),
  );
}
export async function authenticate(form: FormData) {
  const data = z
    .object({
      email,
      password: z.string().min(10).max(128),
      mode: z.enum(["register", "login"]),
    })
    .safeParse(Object.fromEntries(form));
  if (
    !data.success ||
    (data.data.mode === "register" && form.get("privacy") !== "on")
  )
    redirect("/account?error=fields");
  const { email: mail, password, mode } = data.data;
  if (!allow(mail)) redirect("/account?error=limit");
  const sql = db();
  let id: string;
  if (mode === "register") {
    const salt = randomBytes(16).toString("hex");
    const encoded = salt + ":" + (await hash(password, salt)).toString("hex");
    const [created] =
      await sql`insert into shop.customers(email,password_hash) values(${mail},${encoded}) on conflict do nothing returning id`;
    if (!created) redirect("/account?error=exists");
    id = created.id;
  } else {
    const [row] =
      await sql`select id,password_hash from shop.customers where email=${mail}`;
    const [salt, key] = (row?.password_hash || "missing:").split(":");
    const check = await hash(password, salt);
    if (!row || !timingSafeEqual(check, Buffer.from(key, "hex")))
      redirect("/account?error=credentials");
    id = row.id;
  }
  const token = randomBytes(32).toString("hex");
  await sql`delete from shop.sessions where expires<=now()`;
  // The signed admin proof must expire with this specific customer session.
  const [session] = await sql<{ expires: Date }[]>`
    insert into shop.sessions(token,customer,expires)
    values(${digest(token)},${id},now()+${sessionSeconds}::int * interval '1 second')
    returning expires`;
  const jar = await cookies();
  jar.delete("scent_owner");
  jar.delete("sc_staff");
  jar.set("sc_customer", token, {
    httpOnly: true,
    secure: process.env.SCENT_STUDIO_SECURE === "1",
    sameSite: "lax",
    path: "/",
    maxAge: sessionSeconds,
  });
  if (mode === "login" && id === adminId()) {
    const exp = String(session.expires.getTime());
    jar.set("sc_staff", exp + "." + staffProof(id, token, exp), {
      httpOnly: true,
      secure: process.env.SCENT_STUDIO_SECURE === "1",
      sameSite: "strict",
      path: "/",
      maxAge: sessionSeconds,
    });
    redirect("/admin/orders");
  }
  redirect(mode === "register" ? "/account?tab=profile" : "/account");
}
export async function signOut() {
  const jar = await cookies(),
    token = jar.get("sc_customer")?.value;
  if (token) await db()`delete from shop.sessions where token=${digest(token)}`;
  jar.delete("sc_customer");
  jar.delete("sc_staff");
  jar.delete("scent_owner");
  redirect("/account");
}
export async function saveProfile(form: FormData) {
  const user = await customer();
  if (!user) redirect("/account");
  const result = profile.safeParse(Object.fromEntries(form));
  if (!result.success) redirect("/account?tab=profile&error=fields");
  const { name, phone, city, address } = result.data;
  await db()`update shop.customers set name=${name},phone=${phone},city=${city},address=${address} where id=${user.id}`;
  redirect("/account?tab=profile&saved=1");
}
import { calculate,maximum,termsFor } from "@/components/points";
import { policy } from "./_points/data";
const request = profile.extend({
  guestMail:z.enum(["yes","no"]).optional(),
  spent:z.int().nonnegative().max(1000000000).default(0),
  rule:z.string().optional(),
  email,
  consent: z.literal("on"),
  cityCode: z.number().int().nonnegative().default(0),
  pointCode: z.string().max(80).default(""),
  signedIn: z.boolean(),
  id: z.uuid(),
  lines: z
    .array(
      z.object({
        id: z.uuid(),
        product:z.uuid().optional(),
        rate:z.int().optional(),
        qty: z.int().min(1).max(9999),
        price: z.int().positive(),
      }),
    )
    .min(1)
    .max(200),
});
export async function placeOrder(input: unknown) {
  const result = request.safeParse(input);
  if (!result.success) {
    const field = String(result.error.issues[0]?.path[0]);
    const messages = new Map([
      ["name", "Укажите фамилию и имя получателя."],
      ["phone", "Проверьте номер телефона."],
      ["email", "Проверьте электронную почту."],
      ["city", "Укажите город доставки."],
      ["address", "Выберите ПВЗ или укажите адрес вручную."],
    ]);
    return {
      error:
        messages.get(field) || "Проверьте контакты, адрес и состав заказа.",
    };
  }
  const { id, lines, name, phone, city, address, email: mail } = result.data;
  if (!allow("order:" + mail))
    return { error: "Слишком много попыток. Попробуйте через минуту." };
  const user = await customer();
  if (result.data.signedIn !== !!user || (user && user.email !== mail))
    return { error: "Обновите страницу для проверки аккаунта." };
  const {spent}=result.data;
  const fingerprint=digest(JSON.stringify(result.data));
  const sql=db();
  async function replay(){
    const [existing]=await sql`select number,reward->>'fingerprint' as signature,customer from shop.orders where id=${id}`;
    if(existing)return existing.signature===fingerprint && existing.customer===(user?.id??null)
      ? {number:String(existing.number),account:!!user} : {error:"Заявка уже изменена. Проверьте заказы."};
  }
  const prior=await replay();
  if(prior)return prior;
  if(spent && !user)return {error:"Для списания войдите в кабинет."};
  const rules=await policy();
  if(result.data.rule && rules.version!==result.data.rule)return {error:"Условия изменились. Обновите страницу и проверьте корзину."};
  const products = read().products.filter((p) => p.visible);
  const items: (Line & {rate:number;old:number;stock:number|null})[] = [];
  let subtotal = 0;
  const grouped=new Map<string,(typeof lines)[number]>();
  for (const line of lines){
    const same=grouped.get(line.id);
    if(same&&(same.price!==line.price||same.product!==line.product||same.rate!==line.rate))return {error:"Противоречивые данные фасовки."};
    grouped.set(line.id,{...line,qty:line.qty+(same?.qty??0)});
  }
  for (const line of grouped.values()) {
    const p = products.find((x) =>
      x.variants.some((v) => v.variant_id === line.id),
    );
    const v = p?.variants.find((x) => x.variant_id === line.id);
    if (
      !p ||
      !v ||
      (line.product && line.product!==p.product_id) || line.qty>9999 ||
      (line.rate!==undefined && line.rate!==termsFor(rules.rules,p,v).rate) ||
      v.price !== line.price ||
      line.qty > (v.stock ?? 9999) ||
      items.some((x) => x.variant_id === line.id)
    )
      return {
        error:
          "Цена или наличие изменились. Обновите каталог и проверьте корзину.",
      };
    subtotal += v.price * line.qty;
    items.push({
      ...termsFor(rules.rules,p,v),stock:v.stock,
      product_id: p.product_id,
      variant_id: v.variant_id,
      name: p.name,
      sku: v.sku,
      cover: p.cover,
      mg: v.mg, ml: v.ml,
      price: v.price,
      qty: line.qty,
    });
  }
  if (subtotal < 120000 || !Number.isSafeInteger(subtotal))
    return { error: "Минимальная сумма заказа — 1 200 ₽." };
  if(spent>maximum(subtotal,spent))return {error:"Проверьте лимит списания."};
  const calculated=calculate(items,spent);
  const snapshot=items.map((item,i)=>({...item,...calculated[i],line_id:crypto.randomUUID()}));
  const reward={mail:!!user||result.data.guestMail!=="no",spent,earned:user?calculated.reduce((n,x)=>n+x.earn,0):0,version:rules.version,fingerprint};
  let pickup = null;
  if (result.data.pointCode) {
    const key =
      city.toLowerCase() +
      (result.data.cityCode ? "#" + result.data.cityCode : "");
    const [match] =
      await sql`select jsonb_build_object('code',p->>'code','lat',p->'lat','lon',p->'lon','checked',checked,'mode',mode) as data
      from shop.pickup_cache cross join lateral jsonb_array_elements(points) p
      where mode=${process.env.CDEK_MODE || ""} and city=${key} and checked>now()-interval '24 hours'
      and p->>'code'=${result.data.pointCode} and (p->>'code')||', '||(p->>'address')=${address} limit 1`;
    if (process.env.CDEK_ENABLED !== "true" || !match)
      return { error: "Обновите список ПВЗ и выберите пункт заново." };
    // The local directory can lag a closure or move. Never silently reroute an order.
    try {
      const { rows } = await pickupClient()(
        "/deliverypoints?code=" + encodeURIComponent(result.data.pointCode),
      );
      const valid = Array.isArray(rows) && rows.filter(p =>
        p?.code === result.data.pointCode && p.type === "PVZ" && p.is_handout === true &&
        Number(p.location?.city_code) === result.data.cityCode &&
        p.location?.city?.trim().toLowerCase() === city.toLowerCase() &&
        p.code + ", " + p.location?.address?.trim() === address,
      );
      if (!valid || valid.length !== 1)
        return { error: "СДЭК не подтвердил этот ПВЗ по указанному адресу. Выберите другой пункт." };
    } catch {
      return { error: "Не удалось проверить ПВЗ в СДЭК. Повторите попытку или введите адрес вручную для проверки менеджером." };
    }
    pickup = sql.json(match.data);
  }

  try {
    const [order]=await sql`insert into shop.orders(id,customer,email,name,phone,city,address,items,subtotal,pickup,reward)
    values(${id},${user?.id??null},${mail},${name},${phone},${city},${address},${sql.json(snapshot)},${subtotal-spent*100},${pickup},${sql.json(reward)})
    on conflict(id) do nothing returning number`;
    if(order)return {number:String(order.number),account:!!user};
    return (await replay())??{error:"Проверьте список заказов."};
  } catch(e){
    if(e instanceof Error && e.message==="reward_limit") return {error:"Баланс изменился. Откройте корзину заново и подтвердите списание."};
    if(e instanceof Error && e.message==="stock_changed")return {error:"Остаток изменился. Уменьшите количество."};
    throw e;
  }
}
export async function changeOrder(form: FormData) {
  if (!(await owner())) redirect("/admin");
  const valid = z
    .object({
      id: z.uuid(),
      version: z.coerce.number().int().nonnegative(),
      status: z.enum(stagesKeys()),
      tracking: z.string().trim().max(80),
      delivery: z.string().regex(/^(?:\d{1,7}(?:[.,]\d{1,2})?)?$/),
      paid: z.literal("on").optional(),
    })
    .safeParse(Object.fromEntries(form));
  if (!valid.success) redirect("/admin/orders?error=fields");
  const { id, version, status, tracking, delivery, paid } = valid.data;
  const cost = delivery
    ? Math.round(Number(delivery.replace(",", ".")) * 100)
    : null;
  const updated =
    await db()`update shop.orders set status=${status},tracking=${tracking},delivery=${cost},
    paid=case when exists(select from shop.invoices where purchase=orders.id) then paid when (to_jsonb(orders)->'tochka'->>'state')='paid' then paid else ${!!paid} end,
    version=version+1 where id=${id} and version=${version}
    and (not exists(select from shop.invoices where purchase=orders.id) or delivery=${cost})
    and (reward is null or ((status not in ('done','cancelled') or status=${status})
    and (${status}<>'done' or paid) and (${status}<>'cancelled' or not paid) and not ${!!paid}))
    and (coalesce(to_jsonb(orders)->'tochka'->>'state','expired')='expired'
      or (delivery=${cost} and not ${!!paid} and ((to_jsonb(orders)->'tochka'->>'state')='paid' or ${status} not in ('done','cancelled'))))`;
  redirect(
    "/admin/orders?id=" + id + (updated.count ? "&saved=1" : "&error=conflict"),
  );
}
function stagesKeys() {
  return Object.keys(stages) as (keyof typeof stages)[];
}

export async function inspectCustomer(form: FormData) {
  if (!(await owner())) redirect("/admin");
  const parsed = email.safeParse(form.get("email"));
  if (!parsed.success) redirect("/admin/orders?error=fields");
  const [row] =
    await db()`select id from shop.customers where email=${parsed.data}`;
  redirect(
    row ? "/admin/orders?client=" + row.id : "/admin/orders?error=missing",
  );
}

// Manual registration is independent of payment and scoped to the displayed order.
export async function registerShipment(form: FormData) {
  if (!(await owner())) redirect("/admin");
  const parsed = z.object({
    id: z.uuid(),
    version: z.coerce.number().int().nonnegative(),
    action: z.enum(["create", "refresh"]),
  }).safeParse(Object.fromEntries(form));
  if (!parsed.success) redirect("/admin/orders?error=fields");
  const input = parsed.data;
  const sql = db();
  const url = "/admin/orders?id=" + input.id;
  let ok = false;
  try {
    const { sync } = await import("@/scripts/cdek.mjs");
    await sync(sql, process.env, fetch, input);
    const [shipment] = await sql`select state from shop.shipments where order_id=${input.id}`;
    if (input.action === "create" && shipment?.state === "pending") {
      await sync(sql, process.env, fetch, {...input, action: "refresh"});
    }
    ok = ["pending", "registered"].includes(shipment?.state);
  } catch {
    // Never expose carrier data or credentials in the redirect.
  }
  redirect(url + (ok ? "" : "&error=shipment"));
}
