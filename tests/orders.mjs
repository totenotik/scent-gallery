import assert from "node:assert/strict";
import { chromium } from "playwright";
import { randomUUID } from "node:crypto";
import { startStudio } from "../scripts/run-studio.mjs";
import { mkdirSync, writeFileSync, mkdtempSync, readFileSync } from "node:fs";
if (
  process.env.DATABASE_URL ||
  !process.env.PGHOST?.startsWith("/") ||
  process.env.SC_TEST_DB !== "1"
)
  throw Error("Use a disposable local PostgreSQL socket and SC_TEST_DB=1");
mkdirSync("out", { recursive: true });
const dir = mkdtempSync("out/test-order-");
const product = JSON.parse(readFileSync("lib/cs16.json", "utf8"))[0];
const pages = ["/", "/candlescience"].map((path) => ({
  path,
  name: "Catalog",
  title: "",
  summary: "",
  description: "",
  cover: "",
  keywords: "",
}));
writeFileSync(
  dir + "/catalog.json",
  JSON.stringify({
    revision: 0,
    sections: [{ id: "cs", name: "CandleScience" }],
    pages,
    products: [{ ...product, visible: true, sections: ["cs"], cover: "" }],
  }),
);
Object.assign(process.env, {
  NODE_OPTIONS:
    "--import=" + new URL("./pickup-fixture.mjs", import.meta.url).href,
  CDEK_ENABLED: "true",
  CDEK_MODE: "test",
  CDEK_CLIENT_ID: "fixture",
  CDEK_CLIENT_SECRET: "fixture",
});
const password = randomUUID(),
  server = startStudio(3195, dir, password);
const browser = await chromium.launch({ executablePath: "/usr/bin/chromium" });
const p = await browser.newPage({ viewport: { width: 390, height: 850 } });
await p.route("https://tile.openstreetmap.org/**", r => r.fulfill({contentType:"image/svg+xml", body:'<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"/>'}));
await p.route("https://yandex.ru/**", (r) =>
  r.fulfill({ contentType: "text/html", body: "fixture" }),
);
const root = "http://127.0.0.1:3195",
  mail = randomUUID() + "@example.org";
const sleep = (ms) => p.waitForTimeout(ms);
const go = async (path) => {
  await p.goto(root + path);
  await sleep(300);
};
const fill = async (name, value) =>
  p.locator('input[name="' + name + '"]:visible').fill(value);
const click = async (name) =>
  p.getByRole("button", { name, exact: true }).click();
p.setDefaultTimeout(10000);
p.on("pageerror", (e) => console.log("ERROR", e.message));
try {
  await sleep(800);
  const robots = await fetch(root + "/robots.txt");
  assert.equal(robots.status, 200);
  assert.match(await robots.text(), /Sitemap: https:\/\/scentory\.ru\/sitemap\.xml/);
  for (const path of ["/paydelivery", "/helpreturn", "/privacy"]) {
    const page = await fetch(root + path, { redirect: "error" });
    assert.equal(page.status, 200);
    assert.match(await page.text(), /<meta name="robots" content="noindex, follow"/);
  }
  const verification = await fetch(root + "/yandex_86e189d20a39bd7d.html", { redirect: "error" });
  assert.equal(verification.status, 200);
  assert.match(verification.headers.get("content-type"), /text\/html/);
  assert.match(await verification.text(), /Verification: 86e189d20a39bd7d/);
  const file = dir + "/catalog.json";
  const fixture = JSON.parse(readFileSync(file, "utf8"));
  for (const visible of [true, false, true]) {
    fixture.products[0].visible = visible;
    writeFileSync(file, JSON.stringify(fixture));
    const sitemap = await fetch(root + "/sitemap.xml");
    assert.equal(sitemap.status, 200);
    assert.match(sitemap.headers.get("content-type"), /xml/);
    const entries = Array.from((await sitemap.text()).matchAll(/<loc>(.*?)<\/loc>/g), m => m[1]);
    const paths = ["/", "/candlescience", "/bases"];
    if (visible) paths.push("/oils/" + product.product_id);
    assert.deepEqual(entries.sort(), paths.map(path => "https://scentory.ru" + path).sort());
  }
  await go("/");
  await p.locator("a.mobileText[href='/account']").click();
  await p.locator("dialog.auth[open]").waitFor();
  await p.keyboard.press("Escape");
  await p.locator("dialog.auth").waitFor({ state: "hidden" });
  await go("/account?mode=register");
  await fill("email", mail);
  await fill("password", password);
  await p.locator("[name=privacy]").check();
  await click("Создать аккаунт");
  await p.waitForURL(/tab=profile/);
  const popup = p.locator(".accountPopup[open]");
  const mobileAccount = p.locator(".stickyNav .basketTools a.mobileText");
  await mobileAccount.click();
  await popup.waitFor();
  assert.equal(await popup.locator("nav a").count(), 5);
  assert.equal(await popup.locator(".roleChoice").count(), 0);
  await p.keyboard.press("Escape");
  await popup.waitFor({ state: "detached" });
  await click("Изменить данные профиля");
  await p.waitForURL(/edit=1/);
  await p.locator("#profile-delivery-city").waitFor();
  for (const [key, val] of Object.entries({
    name: "Тестовый Клиент",
    phone: "+79000000000",
    city: "Пермь",
    address: "Пункт тест 1",
  }))
    await fill(key, val);
  await click("Сохранить");
  await p.waitForURL(/saved=1/);
  await click("Изменить данные профиля");
  await p.waitForURL(/edit=1/);
  await p.locator("#profile-delivery-city").waitFor();
  await p.setViewportSize({ width: 1440, height: 900 });
  const left = await p.locator(".profileContacts").boundingBox();
  const right = await p.locator(".profileDelivery").boundingBox();
  assert.ok(
    right.x >= left.x + left.width + 16 && Math.abs(left.y - right.y) < 2,
  );
  await p.setViewportSize({ width: 390, height: 850 });
  await p.locator("#profile-delivery-city").fill("Мос");
  await p.locator('[aria-label="Города СДЭК"] button').first().click();
  await p.locator(".profileDelivery .scCanvas.leaflet-container").waitFor();
  await p.getByRole("button",{name:"Яндекс Карты",exact:true}).click();
  const map = p.locator(".profileDelivery iframe.pickupMap");
  await map.waitFor();
  assert.match(await map.getAttribute("src"), /pt=/);
  await p.getByRole("button",{name:"OpenStreetMap",exact:true}).click();
  await p.locator("#profile-delivery-point").fill("Тест");
  for (const [label, field] of [["Очистить пункт выдачи","point"],["Очистить город","city"]]) {
    const clear = p.getByRole("button",{name:label,exact:true});
    await clear.hover();
    assert.equal(await clear.evaluate(el => getComputedStyle(el).cursor), "pointer");
    await clear.click();
    assert.equal(await p.locator("#profile-delivery-"+field).inputValue(), "");
  }
  await go("/");
  await p.locator(".catalogMenu>summary").click();
  await p.locator(".mobileCatalog").first().waitFor();
  await p.keyboard.press("Escape");
  await p.locator(".searchMenu summary").click();
  await p.locator(".searchMenu input").fill("Ель");
  await p.waitForFunction(()=>document.querySelectorAll(".searchHit").length===1);
  assert.match(await p.locator(".searchHit").innerText(),/Blue Spruce/);
  await p.locator(".suggest a").first().click();
  await p.locator(".weights").waitFor();
  await p.locator(".weights button").last().click();
  for (const width of [390, 320, 360, 430, 700, 1440]) {
    await p.setViewportSize({ width, height: 820 });
    await sleep(220);
    const crumb = p.locator(".oil nav");
    assert.equal(await crumb.locator(".currentOil").isVisible(), width > 740);
    if (width <= 740)
      assert.ok(
        await crumb.evaluate(
          (e) => e.scrollWidth <= e.clientWidth && e.clientHeight <= 32,
        ),
      );
    const [scroll, ...bottom] = await p.evaluate(() => [
      document.documentElement.scrollWidth,
      ...[
        ".packPrice",
        ".packBasket",
        ".packActions .favorite",
        '.packActions [title="Поделиться"]',
      ].map((s) =>
        Math.round(document.querySelector(s).getBoundingClientRect().bottom),
      ),
    ]);
    assert.ok(scroll <= width);
    assert.ok(Math.max(...bottom) - Math.min(...bottom) < 6);
    await p
      .locator(".packPanel")
      .screenshot({ path: "out/panel23-" + width + ".png" });
    await p.screenshot({ path: "out/product23-" + width + ".png" });
  }
  await p.setViewportSize({ width: 390, height: 830 });
  await p.locator(".weights button").last().click();
  await p.locator(".packBasket").click();
  await p.locator(".basketIcon").click();
  await p.locator(".shipping [name=email][readonly]").waitFor();
  const empty = p.getByRole("button",{name:"Очистить корзину"});
  await empty.click();
  await p.getByText("Удаление через 3 с",{exact:true}).waitFor();
  await p.getByRole("button",{name:/Отменить/}).click();
  await sleep(3150);
  assert.equal(await p.locator(".storeBasket[open] .shopLine").count(),1);
  await empty.click();
  const began = Date.now();
  await p.getByText("Корзина пока пуста").waitFor();
  assert.ok(Date.now()-began>=2800);
  await p.keyboard.press("Escape");
  await p.locator(".packBasket").click();
  await p.locator(".basketIcon").click();
  await p.locator(".shipping [name=email][readonly]").waitFor();
  const share = p.getByRole("button",{name:"Поделиться корзиной"});
  assert.equal(await share.innerText(),"");
  await share.hover();
  await p.locator(".iconHint:popover-open").filter({hasText:"Поделиться корзиной"}).waitFor();
  await p.waitForFunction(()=>document.querySelector('.shipping [name=city]')?.value==="Пермь");
  for (const [field, expected] of Object.entries({
    name:"Тестовый Клиент", phone:"+7 (900) 000-00-00", email:mail, city:"Пермь", address:"Пункт тест 1",
  })) assert.equal(await p.locator(".shipping [name="+field+"]").inputValue(), expected);
  await p.locator("[name=consent]").check();
  await click("Оформить заказ");
  await p.getByText(/Заявка №.*принята/).waitFor();
  await go("/account?tab=orders");
  const order = await p.locator(".orderLink").first().getAttribute("href");
  const id = order.split("id=")[1];
  const guest = await browser.newPage();
  await guest.route("https://tile.openstreetmap.org/**", r => r.fulfill({contentType:"image/svg+xml", body:'<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"/>'}));
  await guest.route("https://yandex.ru/**", (r) =>
    r.fulfill({ contentType: "text/html", body: "fixture" }),
  );
  await guest.goto(root + "/admin/users");
  assert.ok(guest.url().endsWith("/admin"));
  await guest.goto(root + "/admin/orders?id=" + id);
  assert.ok(guest.url().endsWith("/admin"));
  await guest.goto(root + order);
  assert.equal(await guest.locator(".orderCard").count(), 0);
  await guest.goto(root + "/account?mode=register");
  await guest.locator("[name=email]").fill(randomUUID() + "@example.org");
  await guest.locator("[name=password]").fill(randomUUID());
  await guest.locator("[name=privacy]").check();
  await guest.locator('.auth button[type="submit"]').click();
  await guest.waitForURL(/tab=profile/);
  await guest.goto(root + order);
  await guest.getByText("Заказ не найден").waitFor();
  await guest.locator(".exit").click();
  await guest.waitForURL(root + "/account");
  await guest.goto(root + "/?catalog=1");
  const card = guest.locator(".listingCard").first();
  await card.locator(".packOptions button").last().click();
  await card.locator(".coverBasket").click();
  await guest.locator(".basketIcon").click();
  for (const [field, value] of Object.entries({
    email: mail,
    name: "Гость Магазина",
    city: "Пермь",

    phone: "+79000000000",
  }))
    await guest.locator('.shipping [name="' + field + '"]').fill(value);
  await guest.setViewportSize({ width: 390, height: 830 });
  const city = guest.locator('.shipping [name="city"]');
  for (const field of ["name", "phone", "email", "city"]) {
    const input = guest.locator('.shipping [name="' + field + '"]');
    const original = await input.inputValue();
    await input.fill("");
    assert.equal(await input.evaluate((el) => el.checkValidity()), false);
    await input.fill(original);
  }
  await guest.getByText("Ввести адрес вручную", { exact: true }).click();
  const manual = guest.locator(".shipping [name=address]");
  for (const value of ["", "   ", "...", "Ленина, 10"]) {
    await manual.fill(value);
    assert.equal(
      await manual.evaluate((el) => el.checkValidity()),
      value === "Ленина, 10",
    );
  }
  await city.fill("М");
  await guest.locator('[aria-label="Города СДЭК"] button').first().waitFor();
  await city.press("Escape");
  assert.equal(await guest.locator(".pvzResults").count(), 0);
  await city.fill("Мос");
  await guest.locator('[aria-label="Города СДЭК"] button').first().click();
  await guest.locator("#delivery-point").click();
  const offices = guest.locator(".pvzResults button");
  assert.equal(await offices.count(), 501);
  await offices.last().click();
  await guest.getByText(/MSK500 · Москва/).waitFor();
  await guest.locator(".scCanvas.leaflet-container").waitFor();
  const pickupActions = guest.locator(".pickupLinks button");
  assert.deepEqual(await pickupActions.allTextContents(), ["Изменить", "Яндекс Карты"]);
  assert.equal(await pickupActions.evaluateAll(buttons => buttons[0].offsetTop === buttons[1].offsetTop), true);
  await guest.getByRole("button",{name:"Яндекс Карты",exact:true}).click();
  await guest.locator("iframe.pickupMap").waitFor();
  assert.equal(await guest.locator(".pickupLinks a").count(),0);
  await guest.getByRole("button",{name:"OpenStreetMap",exact:true}).click();
  await guest.locator(".scCanvas.leaflet-container").waitFor();
  assert.equal(await guest.locator(".shipping [name=pointCode]").inputValue(),"MSK500");
  await city.fill("Пермь");
  assert.equal(
    await guest.locator(".shipping [name=pointCode]").inputValue(),
    "",
  );
  assert.equal(await guest.locator(".shipping [name=address]").count(), 0);
  await guest.locator(".shipping [type=search]").waitFor();
  await guest.locator("#delivery-point").click();
  const results = guest.locator(".pvzResults button");
  await results.first().waitFor({ timeout: 5000 });
  assert.equal(await results.count(), 3);
  await guest
    .locator(".shipping fieldset:has(#delivery-city)")
    .screenshot({ path: "out/pickup23.png" });
  await results.nth(1).click();
  await guest.locator(".checkOrder").click();
  await guest.getByText(/СДЭК не подтвердил/).waitFor({timeout:5000});
  await guest.locator(".pickupLinks").getByRole("button", {name:"Изменить", exact:true}).click();
  await guest.locator(".shipping [type=search]").fill("ленина 10");
  assert.equal(await results.count(), 1);
  await results.first().click();
  assert.equal(
    await guest.locator(".shipping [name=address]").inputValue(),
    "TEST1, Ленина, 10",
  );
  const acknowledgement = guest.locator("[name=consent]");
  assert.ok(await acknowledgement.isChecked());
  await acknowledgement.uncheck();
  assert.equal(await acknowledgement.evaluate(el => el.checkValidity()), false);
  await acknowledgement.check();
  assert.equal(await guest.locator(".checkOrder").evaluate(el=>getComputedStyle(el).backgroundColor), "rgb(105, 70, 138)");
  await guest
    .locator(".shipping [name=address]")
    .evaluate((el) => (el.value = "TEST1, другой адрес"));
  await guest.locator(".checkOrder").click();
  await guest.getByText(/Обновите список ПВЗ/).waitFor({ timeout: 4000 });
  await guest.locator(".pickupLinks").getByRole("button", {name:"Изменить", exact:true}).click();
  await results.first().click();
  await guest.locator(".checkOrder").click();
  await guest.getByText(/Заявка №.*принята/).waitFor();
  await go("/account?tab=orders");
  assert.equal(await p.locator(".orderCard").count(), 1);
  await go("/admin");
  await fill("password", password);
  await click("Войти");
  await p.locator('[href="/admin/orders"]').waitFor();
  await go("/admin/orders");
  await p.locator(".orderLink").first().click();
  await click("Создать трек");
  await click("Проверить трек");
  await p.getByText(/SCENTORY-.*Трек получен/).waitFor();
  assert.equal(await p.locator("input[name=tracking]").inputValue(),"123456789");
  assert.equal(await p.locator("input[name=paid]").isChecked(),false);
  assert.equal(await p.locator(".shipmentAction").count(),0);
  await go("/admin/orders?id=" + id);
  assert.ok(
    await p
      .getByRole("button", { name: "Выставить ссылку на оплату" })
      .isDisabled(),
  );
  await p.locator("[name=status]").selectOption("shipped");
  await p.getByRole("spinbutton", {name:"Доставка, ₽", exact:true}).fill("300");
  await fill("tracking", "TEST123");
  await p.locator("[name=paid]").check();
  await click("Сохранить");
  await p.waitForURL(/saved=1/);
  await go("/admin/users?q=" + encodeURIComponent(mail));
  await p.setViewportSize({ width: 1440, height: 850 });
  await p.locator(".staffHeader .profileLink").click();
  await popup.waitFor();
  assert.equal(await popup.locator(".roleChoice a").count(), 2);
  assert.equal(await popup.locator("nav a").count(), 3);
  await popup.getByTitle("Закрыть").click();
  await p.setViewportSize({ width: 390, height: 830 });
  assert.equal(await p.locator("th").count(), 6);
  assert.equal(await p.locator("tbody tr").count(), 1);
  assert.ok((await p.locator("tbody").innerText()).includes("Покупатель"));
  await p.locator(".roleChoice").getByText("Клиент", {exact:true}).click();
  await p.locator(".preview").waitFor();
  await p.locator(".roleChoice").getByText("Администратор", {exact:true}).click();
  await p.locator(".lookup").waitFor();
  await go("/admin/users?q=" + encodeURIComponent(mail));
  await p.locator("tbody a").click();
  await p.locator(".preview").waitFor();
  await go("/admin/orders?id=" + id);
  await p.locator(".inspect").click();
  await p.locator(".preview").waitFor();
  const preview = p.url();
  await guest.goto(preview);
  assert.ok(guest.url().endsWith("/admin"));
  await p.locator(".staffHeader .profileLink").click();
  await popup.getByText("Профиль", { exact: true }).click();
  await popup.waitFor({ state: "detached" });
  assert.ok(await p.locator("[name=name]").isDisabled());
  assert.equal(await p.locator(".profileGrid button").count(), 0);
  assert.equal(
    await p.locator(".profileValue").last().innerText(),
    "Пункт тест 1",
  );
  for (const width of [320, 390, 1024, 1440]) {
    await p.setViewportSize({ width, height: 850 });
    const contact = await p.locator(".profileContacts").boundingBox();
    const delivery = await p.locator(".profileDelivery").boundingBox();
    if (width >= 1024) assert.ok(Math.abs(contact.y - delivery.y) < 2);
    else assert.ok(delivery.y >= contact.y + contact.height + 12);
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  await p.setViewportSize({ width: 390, height: 830 });
  assert.equal(await p.locator(".exit").count(), 0);
  await p.getByText("Моя полка", { exact: true }).first().click();
  await p.locator(".shelf>div").first().waitFor();
  await p.locator("nav").getByText("Заказы", { exact: true }).click();
  await p.locator(".viewSwitch").getByText("Список").click();
  await p.locator(".orderList").waitFor();
  await p.locator(".acfilter select").selectOption("shipped");
  await p.waitForURL(/status=shipped/);
  await p.locator(".orderList summary").first().click();
  await p.locator(".orderList .acline").first().waitFor();
  await p.locator(".preview").waitFor();
  await p.locator(".orderLink").first().click();
  await p.locator(".preview").waitFor();
  assert.equal(await p.locator("[name=paid]").count(), 0);
  await p.locator(".preview a").click();
  await fill("email", mail);
  await click("Открыть для просмотра");
  await p.locator(".preview").waitFor();
  await go(order);
  await p.getByText("СДЭК · TEST123").waitFor();
  await p.screenshot({ path: "out/account23.png", fullPage: true });
  await p.setViewportSize({ width: 1366, height: 490 });
  await sleep(220);
  for (const distance of [0, 250, 450]) {
    const offsets = await p.evaluate((y) => {
      window.scrollTo({ top: y, behavior: "instant" });
      return [
        window.scrollY,
        ...[".cab .side", ".cab .acbody"].map(
          (s) => document.querySelector(s).getBoundingClientRect().top,
        ),
      ];
    }, distance);
    assert.equal(offsets[0], distance);
    assert.ok(Math.abs(offsets[1] - offsets[2]) < 1);
    console.log("SCROLL", offsets);
  }
  await go("/account?tab=shelf");
  assert.equal(await p.locator(".shelf>div").count(), 1);
  await p.locator(".exit").click();
  await p.waitForURL(root + "/account");
  await fill("email", mail);
  await fill("password", password);
  await click("Войти");
  await p.locator(".orderCard").first().waitFor();
  console.log("ORDERS OK");
} catch (e) {
  console.log(p.url(), (await p.locator("body").innerText()).slice(-400));
  throw e;
} finally {
  await browser.close();
  server.kill();
}
