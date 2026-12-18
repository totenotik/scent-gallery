import assert from "node:assert/strict";
import { startStudio } from "../scripts/run-studio.mjs";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { mkdtemp, readFile, mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import sharp from "sharp";
const pwd = randomBytes(20).toString("hex");
await mkdir("out", { recursive: true });
const dir = await mkdtemp("out/check-");
const url = "http://127.0.0.1:3177";
let server;
async function start() {
  server = startStudio(3177, dir, pwd);
  for (let i = 0; i < 80; i++) {
    await new Promise((r) => setTimeout(r, 150));
    if (server.exitCode !== null) throw Error("server failed");
    if (await fetch(url).catch(() => null)) return;
  }
  throw Error("startup timeout");
}
async function stop() {
  if (server?.exitCode === null) {
    server.kill();
    await once(server, "exit");
  }
}
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
});
const p = await browser.newPage({ viewport: { width: 1366, height: 900 } });
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
p.setDefaultTimeout(5000);
const click = (s) =>
  p.getByRole("button", { name: s, exact: true }).first().click();
const fill = (s, v, i = 0) => p.getByLabel(s).nth(i).fill(v);
const done = async () => {
  await click("Сохранить и закрыть");
  await p.locator("dialog").waitFor({ state: "hidden" });
};
const shot = async (n) => {
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: "out/" + n + ".png" });
};
const data = async () =>
  JSON.parse(await readFile(dir + "/catalog.json", "utf8"));
try {
  await start();
  await p.goto(url);
  assert.equal(
    await p.title(),
    "Ароматические и парфюмерные масла из США — купить отдушки CandleScience | SCENTORY",
  );
  assert.equal(
    await p.locator("[rel=canonical]").getAttribute("href"),
    "https://scentory.ru/",
  );
  assert.match(
    await p.locator("meta[name=keywords]").getAttribute("content"),
    /парфюмерные отдушки, SCENTORY/,
  );
  assert.match(
    await p.locator("meta[name=description]").getAttribute("content"),
    /с доставкой по России/,
  );
  await p.goto(url + "/admin");
  assert.equal(
    await p.getByRole("heading", { name: /Страницы сайта/ }).count(),
    0,
  );
  await fill("Пароль", pwd);
  await click("Войти");
  await p.getByRole("heading", { name: /Страницы сайта/ }).waitFor();
  await shot("pages");
  await click("SEO");
  await shot("seo");
  await fill("SEO Title", "Тест SEO");
  await done();
  assert.ok(
    (
      await (
        await fetch(url, { headers: { "user-agent": "Googlebot" } })
      ).text()
    ).includes("<title>Тест SEO</title>"),
  );
  await click("SEO");
  await p.getByText(/До последней правки SEO/).click();
  assert.match(
    await p.locator("details").innerText(),
    /парфюмерные масла из США/,
  );
  await click("Закрыть");
  await click("Товары");
  await click("Разделы");
  await click("Добавить раздел");
  await fill("Название раздела", "Для свечей", 3);
  await done();
  await click("Добавить товар");
  await fill("Название", "Тестовое масло");
  await click("Для свечей");
  await p.locator("input[type=file]").setInputFiles({
    name: "test.png",
    mimeType: "image/png",
    buffer: await sharp({
      create: { width: 200, height: 200, channels: 3, background: "#dd9678" },
    })
      .png()
      .toBuffer(),
  });
  await click("Фасовки");
  await fill("Цена, ₽", "165");
  await fill("Остаток, шт.", "12");
  await click("Добавить фасовку");
  await fill("Вес, г", "30", 1);
  await fill("Цена, ₽", "420", 1);
  await shot("weights");
  await click("SEO");
  await fill("SEO Title", "Тестовая карточка");
  await done();
  const first = (await data()).products[0];
  const route = url + "/oils/" + first.product_id;
  assert.equal((await fetch(route)).status, 404);
  assert.equal((await fetch(url + "/media/" + first.cover)).status, 404);
  assert.equal(first.variants[1].mg, 30000);
  assert.notEqual(first.variants[1].variant_id, first.variants[0].variant_id);
  assert.equal(first.sections.length, 2);
  await click("Редактировать");
  await fill("Название", "Новое название");
  await p.getByRole("checkbox").check();
  await done();
  await stop();
  await start();
  const after = (await data()).products[0];
  assert.deepEqual(after, { ...first, name: "Новое название", visible: true });
  assert.equal((await fetch(url + "/media/" + first.cover)).status, 200);
  await p.goto(route);
  assert.equal(await p.title(), "Тестовая карточка");
  await p.goto(url + "/candlescience");
  await p.getByText("Новое название").waitFor();
  await p.goto(url + "/admin");
  await click("Товары");
  await p
    .getByPlaceholder("Название, артикул или ID")
    .fill(first.variants[0].variant_id);
  await p.getByText("Новое название").waitFor();
  await p.getByPlaceholder("Название, артикул или ID").fill("");
  await p.locator("h1").click();
  await shot("catalog");
  await click("Редактировать");
  await click("Фасовки");
  for (const width of [320, 390, 768, 1440]) {
    await p.setViewportSize({ width, height: 844 });
    assert.ok(
      await p.evaluate(() =>
        [
          document.documentElement,
          document.querySelector("dialog"),
          document.querySelector(".body"),
        ].every((e) => e.scrollWidth <= e.clientWidth + 1),
      ),
    );
    if (width === 390) await shot("mobile");
  }
  await click("Закрыть");
  await click("Дублировать");
  await done();
  const copy = (await data()).products[0];
  assert.notEqual(copy.product_id, first.product_id);
  assert.equal(copy.visible, false);
  assert.ok(
    copy.variants.every((x) =>
      first.variants.every((v) => v.variant_id !== x.variant_id),
    ),
  );
  await click("Выйти");
  await p.getByLabel("Пароль").waitFor();
  assert.deepEqual(errors, []);
  console.log("STUDIO OK");
} catch (e) {
  await shot("failure");
  throw e;
} finally {
  await browser.close();
  await stop();
}
