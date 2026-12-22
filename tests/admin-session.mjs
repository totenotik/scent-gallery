import assert from "node:assert/strict";
import { randomUUID, scryptSync } from "node:crypto";
import { writeFileSync, existsSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import postgres from "postgres";

// Only run against a disposable local account database and a dedicated studio directory.
const env = process.env;
if (
  env.SC_TEST_DB !== "1" ||
  env.DATABASE_URL ||
  !env.PGHOST?.startsWith("/") ||
  env.PGDATABASE !== "authcheck" ||
  !env.SCENT_STUDIO_DIR ||
  !/^\d{4,5}$/.test(env.TEST_PORT || "")
)
  throw Error("Expected an isolated authcheck fixture");
const file = join(env.SCENT_STUDIO_DIR, "account-admin.id");
if (existsSync(file))
  throw Error("Refusing to replace an existing administrator");
const db = postgres({ max: 1 });
const browser = await chromium.launch({ executablePath: "/usr/bin/chromium" });
const root = "http://localhost:" + env.TEST_PORT;
const password = randomUUID();
const salt = randomUUID();
const hash =
  salt +
  ":" +
  scryptSync(password, salt, 64, {
    N: 32768,
    r: 8,
    p: 3,
    maxmem: 64 * 1024 * 1024,
  }).toString("hex");
const id = randomUUID(),
  other = randomUUID();
const email = (value) => value + "@example.test";
async function login(account, width) {
  const page = await browser.newPage({ viewport: { width, height: 844 } });
  page.setDefaultTimeout(10000);
  await page.route("**/*", (route) =>
    route
      .request()
      .url()
      .startsWith(root + "/")
      ? route.continue()
      : route.abort(),
  );
  await page.goto(root + "/account");
  await page.locator("input[name=email]").first().fill(email(account));
  await page.locator("input[name=password]").first().fill(password);
  await page
    .locator("form:has(input[name=password]) button[type=submit]")
    .first()
    .click();
  await page.locator(".acbody").waitFor();
  const status = async () =>
    await (await page.request.get(root + "/api/profile?menu=1")).json();
  return { page, status };
}
let assigned = false;
try {
  await db`insert into shop.customers(id,email,password_hash) values(${id},${email(id)},${hash}),(${other},${email(other)},${hash})`;
  writeFileSync(file, id, { flag: "wx", mode: 0o600 });
  assigned = true;
  const { page, status } = await login(id, 1440);
  assert.deepEqual(await status(), { client: true, staff: true });
  const cookies = await page.context().cookies();
  const staff = cookies.find((c) => c.name === "sc_staff");
  const client = cookies.find((c) => c.name === "sc_customer");
  assert.ok(staff.httpOnly && staff.sameSite === "Strict");
  assert.ok(Math.abs(staff.expires - client.expires) < 2);
  const [session] =
    await db`select expires from shop.sessions where customer=${id}`;
  assert.equal(Number(staff.value.split(".")[0]), session.expires.getTime());
  assert.ok(session.expires.getTime() > Date.now() + 13 * 86400000);
  const user = await login(other, 390);
  assert.deepEqual(await user.status(), { client: true, staff: false });
  await user.page.context().addCookies([staff]);
  assert.deepEqual(await user.status(), { client: true, staff: false });
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(root + "/account?tab=profile");
    await page
      .locator(".roleChoice")
      .getByText("Администратор", { exact: true })
      .waitFor();
  }
  await page.context().clearCookies({ name: "sc_staff" });
  assert.deepEqual(await status(), { client: true, staff: false });
  await page.context().addCookies([staff]);
  assert.deepEqual(await status(), { client: true, staff: true });
  unlinkSync(file);
  assigned = false;
  assert.deepEqual(await status(), { client: true, staff: false });
  await page.locator(".side .exit").first().click();
  await page.waitForURL(root + "/account");
  await page.context().addCookies(cookies);
  assert.deepEqual(await status(), { client: false, staff: false });
  console.log("Admin session OK");
} finally {
  if (assigned) unlinkSync(file);
  await browser.close();
  await db`delete from shop.sessions where customer in (${id},${other})`;
  await db`delete from shop.customers where id in (${id},${other})`;
  await db.end();
}
