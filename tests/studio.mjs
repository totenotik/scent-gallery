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
const context = await browser.newContext({
  viewport: { width: 1366, height: 900 },
});
const p = await context.newPage();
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
  const merchant = await p.locator('script[type="application/ld+json"]').evaluateAll(
    nodes => nodes.map(n => JSON.parse(n.textContent)).find(x => x["@type"] === "Organization"),
  );
  const shipping = merchant.hasShippingService;
  const returns = merchant.hasMerchantReturnPolicy;
  assert.equal(shipping.shippingConditions.shippingDestination.addressCountry, "RU");
  assert.equal(returns.merchantReturnLink, "https://scentory.ru/helpreturn");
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
    await p.locator("details.previous").innerText(),
    /парфюмерные масла из США/,
  );
  await click("Закрыть");
  await click("Товары");
  await click("Разделы");
  await click("Добавить раздел");
  await p.getByLabel("Название раздела", {exact:true}).last().fill("Для свечей");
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
  await fill("Вес, г", "10");
  await fill("Цена, ₽", "165");
  assert.equal(await p.getByLabel("Остаток, шт.").first().getAttribute("placeholder"), "∞");
  await fill("Остаток, шт.", "12");
  await click("Добавить фасовку");
  await fill("Вес, г", "30", 1);
  await fill("Цена, ₽", "420", 1);
  await fill("Остаток, шт.", "0", 1);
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
  const availability = await p.locator('script[type="application/ld+json"]').evaluateAll(
    nodes => nodes.map(n => JSON.parse(n.textContent)).find(x => x["@type"] === "Product")
      .offers.map(o => o.availability),
  );
  assert.deepEqual(availability, ["https://schema.org/InStock", "https://schema.org/OutOfStock"]);
  await p.goto(url + "/candlescience");
  await p.getByText("Новое название").waitFor();
  const cover = p.locator(".cardPhoto img").first();
  await cover.hover();
  await p.waitForFunction(() => getComputedStyle(document.querySelector(".cardPhoto img")).transform.startsWith("matrix(1.075"));
  await p.emulateMedia({reducedMotion:"reduce"});
  assert.equal(await cover.evaluate(el => getComputedStyle(el).transform), "none");
  await p.emulateMedia({reducedMotion:"no-preference"});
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
  // Oil integration
  // A stale tab saving an unrelated new draft must preserve the import.
  const second = await p.context().newPage();
  await second.goto(url + "/admin");
  await second.getByRole("button", { name: "Товары", exact: true }).click();
  await second
    .getByRole("button", { name: "Добавить товар", exact: true })
    .click();
  await click("Добавить 16 черновиков CandleScience");
  await p.getByText("Масла добавлены в черновики").first().waitFor();
  await second.getByRole("button", { name: "Сохранить и закрыть" }).click();
  await second.locator("dialog").waitFor({ state: "hidden", timeout: 5000 });
  await second.close();
  const imported = (await data()).products;
  assert.equal(imported[0].name, "");
  const oils = imported.filter((x) => x.legacy);
  assert.equal(oils.length, 16);
  assert.equal(
    new Set(oils.flatMap((x) => x.variants.map((v) => v.variant_id))).size,
    80,
  );
  assert.equal(new Set(oils.flatMap((x) => Object.values(x.docs))).size, 48);
  assert.ok(oils.every(o => o.description.length > 300));
  const hearth = oils.find(o => o.name.includes("Christmas Hearth"));
  await p.goto(url + "/admin/preview/" + hearth.product_id);
  assert.match(await p.locator(".oilWarning").innerText(), /не одобряет/);
  await p.locator(".reed summary").click();
  assert.match(await p.locator(".reed").innerText(), /4,13%/);
  assert.doesNotMatch(await p.locator(".reed").innerText(), /до 25%/);
  const oak = oils.find((x) => x.name.includes("White Oak"));
  const previewPath = url + "/admin/preview/" + oak.product_id;
  assert.equal((await fetch(previewPath)).status, 404);
  assert.deepEqual(await (await fetch(url + "/api/search?q=White")).json(), []);
  await p.goto(previewPath);
  assert.equal(await p.locator(".reed p").first().isVisible(), false);
  await p.locator(".reed summary").click();
  await p.getByText(/не более 22,16%/).waitFor();
  const toggle = p.locator(".oilTraits summary");
  const tags = p.locator(".oilTraits .oilTags");
  assert.equal(await tags.isVisible(), false);
  await toggle.click();
  assert.ok(await tags.isVisible());
  await toggle.press("Enter");
  assert.equal(await tags.isVisible(), false);
  await p.getByText(/Для этой базы — до 22,1%/).waitFor();
  await p.locator(".reed summary").click();
  assert.equal(await p.locator(".pdf").count(), 3);
  async function checkOil() {
    assert.equal(await p.locator(".weights .unitPrice").count(), 0);
    assert.ok(await p.locator(".weightHeading h2, .unitPrice, .weights button[aria-pressed=false] strong, .weights button[aria-pressed=false] b, .packPrice strong, .packPrice span")
      .evaluateAll(nodes => nodes.every(el => getComputedStyle(el).color === "rgb(0, 0, 0)")));
    assert.ok(await p.locator(".weights").evaluate(el => {
      const buttons = [...el.querySelectorAll("button")];
      return (innerWidth < 390 || buttons.every(b => b.offsetTop === buttons[0].offsetTop))
        && buttons.every(b => b.offsetHeight >= 54 && b.offsetHeight <= 66 && b.scrollWidth <= b.clientWidth);
    }));
    for (const i of [1,4,0]) {
      const button = p.locator(".weights button").nth(i);
      await button.click();
      assert.equal(await button.getAttribute("aria-pressed"), "true");
      assert.equal(await button.evaluate(el => getComputedStyle(el).backgroundColor), "rgb(105, 70, 138)");
      assert.ok(await button.locator("strong, b").evaluateAll(nodes => nodes.every(el => getComputedStyle(el).color === "rgb(255, 255, 255)")));
      assert.equal(await p.locator(".weights button[aria-pressed=false]").first().evaluate(el => getComputedStyle(el).backgroundColor), "rgb(240, 240, 240)");
      assert.equal(await p.locator(".unitPrice").innerText(), ["17,5", "15", "", "", "11,67"][i]+" ₽ / г");
      assert.equal(await p.locator(".packPrice span").innerText(), "За "+oak.variants[i].mg/1000+" г");
    }
    assert.ok(await p.evaluate(() => {
      const box = selector => document.querySelector(selector).getBoundingClientRect();
      const docs = box(".oilDocuments");
      const uses = box(".oilUses");
      const reviews = box(".reviewTopics");
      const notes = box(".oilNotes");
      if (docs.top < Math.max(uses.bottom, reviews.bottom)) return false;
      return innerWidth <= 740
        ? uses.top >= notes.bottom && reviews.top >= uses.bottom
        : box(".oilDocs").top === notes.top && uses.top - notes.bottom === 20 &&
          docs.left === box(".oilDocs").left && docs.right === uses.right;
    }));
  }
  for (const width of [320, 390, 430, 740, 768, 1440]) {
    await p.setViewportSize({ width, height: 900 });
    await checkOil();
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await p.screenshot({ path: "out/oil" + width + ".png", fullPage: true });
  }
  await p.getByRole("link", {name:"Ваниль",exact:true}).click();
  await p.getByText("Нота «Ваниль» · 7 ×").waitFor();
  await p.getByText("Нота «Ваниль» · 7 ×").click();
  await p.getByPlaceholder("Название, артикул или ID").fill("white oak");
  await click("Редактировать");
  for (const t of [
    "Документы",
    "Пирамида нот",
    "Характеристики",
    "Концентрации",
    "SEO",
  ])
    await click(t);
  await fill("ALT обложки", "Белый дуб");
  await click("Основное");
  await p.getByRole("checkbox").check();
  await done();
  await p.goto(url);
  await p.locator(".searchMenu summary").click();
  const input = p.getByRole("searchbox", {name:"Поиск по каталогу", exact:true});
  await input.fill("Blue");
  await input.fill("дуб ваниль");
  await p.locator(".searchHit a").first().click();
  await p.waitForURL("**/oils/" + oak.product_id);
  await p.setViewportSize({width:390,height:900});
  await checkOil();
  await p.setViewportSize({width:1440,height:900});
  await checkOil();
  const schema = await p.locator('script[type="application/ld+json"]').evaluateAll(
    nodes => nodes.map(node => JSON.parse(node.textContent)),
  );
  const product = schema.find(x => x["@type"] === "Product");
  const crumbs = schema.find(x => x["@type"] === "BreadcrumbList");
  assert.equal(product.productID, oak.product_id);
  assert.equal(crumbs.itemListElement.at(-1).item, product.url);
  assert.equal(product.offers.length, oak.variants.length);
  for (const [i, variant] of oak.variants.entries()) {
    const offer = product.offers[i];
    assert.equal(offer["@type"], "Offer");
    assert.equal(offer.priceCurrency, "RUB");
    assert.equal(offer.availability, variant.stock === 0 ? "https://schema.org/OutOfStock" : "https://schema.org/InStock");
    assert.equal(offer.shippingDetails.hasShippingService["@id"], shipping["@id"]);
    assert.equal(offer.hasMerchantReturnPolicy["@id"], returns["@id"]);
    assert.equal(Number(offer.price), variant.price / 100);
    assert.equal(new URL(offer.url).searchParams.get("variant"), variant.variant_id);
  }
  await p.getByRole("link", {name:"Ваниль",exact:true}).click();
  await p.getByText("Найдено 1", {exact:true}).waitFor();
  assert.equal(await p.locator(".grid h2").count(), 1);
  for (const q of ["white oak", oak.variants[1].sku, "пачули", "дуб ваниль"]) {
    const hits = await (
      await fetch(url + "/api/search?q=" + encodeURIComponent(q))
    ).json();
    assert.ok(hits.some((x) => x.name === oak.name));
  }
  await p.goto(url + "/admin");
  await click("Товары");
  const box = p.getByPlaceholder("Название, артикул или ID");
  for (const oil of oils) {
    await box.fill(oil.product_id);
    if (oil.product_id !== oak.product_id) {
      await click("Черновик");
      await p
        .getByRole("button", { name: "На витрине", exact: true })
        .waitFor();
    }
    const en = oil.name.split(" / ")[1].split(" – ")[0];
    const found = await (
      await fetch(url + "/api/search?q=" + encodeURIComponent(en))
    ).json();
    assert.ok(
      found.some((x) => x.path === "/oils/" + oil.product_id),
      en,
    );
  }
  await p.goto(url + "/?note=n022");
  await p.reload();
  await p.getByText("Найдено 7", {exact:true}).waitFor();
  assert.equal(await p.locator(".grid h2").count(), 7);
  await p.goto(url + "/candlescience");
  const tiles = p.locator(".listingCard");
  const spruce = tiles.filter({hasText:"Blue Spruce"});
  const other = tiles.filter({hasText:"White Oak"});
  await spruce.locator(".packOptions button").nth(1).click();
  assert.equal(await other.locator("[aria-pressed=true]").innerText(), "10 г");
  assert.equal(await spruce.locator(".cardTotal strong").innerText(), "420 ₽");
  for (const width of [1440,1080,768,430,390,320]) {
    await p.setViewportSize({width,height:900});
    for (const mode of ["Крупные карточки","Компактные карточки","Список"]) {
      await click(mode);
      assert.equal(await p.locator(".catalogArea .grid").evaluate(el =>
        getComputedStyle(el).gridTemplateColumns.split(" ").length), mode==="Список" ? 1 : mode==="Компактные карточки" ? (width>1150 ? 3 : width>620 ? 2 : 1) : width >=1080 ? 4 : 2, mode+width);
      assert.equal(await spruce.locator(".traitTabs").isVisible(), mode==="Компактные карточки");
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
        [...document.querySelectorAll(".listingCard, .packOptions button")].every(el=>el.scrollWidth<=el.clientWidth+1)), mode+width);
      assert.equal(await spruce.locator("[aria-pressed=true]").innerText(), "30 г");
    }
  }
  await click("Компактные карточки");
  const pine = spruce.getByText("Хвойный",{exact:true});
  await pine.click();
  await p.waitForURL(/family=coniferous/);
  assert.equal(await pine.getAttribute("aria-pressed"), "true");
  await pine.click();
  await spruce.getByRole("button",{name:"Все характеристики"}).click();
  const fir = spruce.getByText("Еловый",{exact:true});
  await fir.click();
  await p.waitForURL(/facet=spruce/);
  await fir.click();
  await spruce.locator("h2").click();
  await p.waitForURL("**/oils/*?variant=*");
  await p.reload();
  await p.getByText("За 30 г",{exact:true}).waitFor();
  await p.locator(".oil nav").getByText("Каталог",{exact:true}).click();
  await p.locator(".crumbs [aria-current]").waitFor();
  await p.setViewportSize({width:1440,height:900});
  await click("Список");
  await p.getByLabel("Поиск · Оттенки").fill("Еловый");
  await p.locator("input[name=facet][value=spruce]").check();
  await p.waitForURL(/facet=spruce/);
  await p.waitForURL(/view=list/);
  await p.locator('[data-view="list"] .listingCard').first().waitFor();
  await p.goto(url + "/candlescience?family=coniferous&facet=spruce");
  await p.getByText(/Голубая Ель \/ Blue Spruce/).waitFor();
  await p.goto(url + "/admin");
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
