import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { startStudio } from "../scripts/run-studio.mjs";

const data = (file) => JSON.parse(readFileSync(file, "utf8"));
const blocks = data("lib/faq-defaults.json");
const answers = Object.values(blocks).flatMap((b) =>
  b.items.map((i) => i.answer),
);
assert.equal(answers.length, 89);
assert.equal(new Set(answers).size, answers.length);
const products = data("lib/cs16.json").map((p) => ({
  ...p,
  visible: true,
  sections: ["cs"],
  cover: "",
}));
const pages = ["/", "/candlescience"].map((path) => ({
  path,
  name: "Catalog",
  title: "",
  summary: "",
  description: "",
  cover: "",
  keywords: "",
}));
mkdirSync("out", { recursive: true });
const dir = mkdtempSync("out/faq-");
const save = () =>
  writeFileSync(
    dir + "/catalog.json",
    JSON.stringify({
      revision: 1,
      banners: { header: "ba00fbaf-1207-54c7-a0e3-d62c491f2b6a" },
      sections: [{ id: "cs", name: "CandleScience" }],
      pages,
      products,
    }),
  );
save();
const url = "http://127.0.0.1:3188";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
});
const server = startStudio(3188, dir, "");
try {
  const page = await browser.newPage();
  for (let i = 0; i < 60; i++) {
    if (await fetch(url).catch(() => null)) break;
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  const schemas = async (type) =>
    page
      .locator('script[type="application/ld+json"]')
      .evaluateAll(
        (scripts, kind) =>
          scripts
            .map((s) => JSON.parse(s.textContent))
            .filter((s) => s["@type"] === kind),
        type,
      );
  async function html(path) {
    const res = await fetch(url + path);
    assert.equal(res.status, 200);
    await page.setContent(
      (await res.text()).replace(
        /<script(?![^>]*application\/ld\+json)\b[^>]*>[\s\S]*?<\/script>/gi,
        "",
      ),
    );
  }
  await html("/");
  assert.equal(await page.locator(".homeGuide h3").count(), 5);
  const [org] = await schemas("Organization");
  assert.equal(org.name, "SCENTORY");
  assert.match(org.logo, /^https:\/\/scentory\.ru\/media\//);
  assert.equal(
    org.telephone,
    (await page.locator(".footNumber").getAttribute("href")).slice(4),
  );
  assert.equal((await schemas("FAQPage")).length, 0);
  assert.equal((await schemas("WebSite"))[0].publisher["@id"], org["@id"]);
  const [list] = await schemas("ItemList");
  assert.equal(list.numberOfItems, list.itemListElement.length);
  await html("/guide");
  assert.equal(await page.locator("h1").count(), 1);
  assert.equal(await page.locator("main article h2").count(), 6);
  const article = "/guide/mmb-vs-dowanol-dpm";
  assert.equal(await page.locator(`main a[href="${article}"]`).count(), 1);
  await html(article);
  const [story] = await schemas("Article");
  assert.equal(story.headline, await page.locator("h1").textContent());
  assert.equal(story.mainEntityOfPage, "https://scentory.ru" + article);
  assert.equal((await schemas("BreadcrumbList"))[0].itemListElement.length, 3);
  assert.equal(await page.locator('a[href="/bases#compare"]').count(), 1);
  for (const [path, block] of Object.entries(blocks)) {
    await html(path);
    assert.equal(await page.locator("h1").count(), 1);
    assert.equal(await page.locator(".storeFaq h2").textContent(), block.title);
    const pairs = await page
      .locator(".storeFaq h3 button")
      .evaluateAll((nodes) =>
        nodes.map((b) => [
          b.firstChild.textContent,
          document.getElementById(b.getAttribute("aria-controls")).textContent,
        ]),
      );
    const faq = await schemas("FAQPage");
    assert.equal(faq.length, 1);
    assert.deepEqual(
      faq[0].mainEntity,
      pairs.map(([name, text]) => ({
        "@type": "Question",
        name,
        acceptedAnswer: { "@type": "Answer", text },
      })),
    );
    if (path.startsWith("/oils/")) {
      const [product] = await schemas("Product");
      assert.ok(product.offers.length);
      assert.ok(product.additionalProperty.length);
      assert.ok(
        product.offers.every((offer) => offer.seller["@id"] === org["@id"]),
      );
    }
    assert.equal(pairs.length, path === "/candlescience" ? 9 : 5);
    assert.deepEqual(
      pairs,
      block.items.map((i) => [
        i.question,
        i.answer.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1"),
      ]),
    );
  }
  const id = "ba00fbaf-1207-54c7-a0e3-d62c491f2b6a";
  products.find((p) => p.product_id === id).visible = false;
  save();
  await html("/");
  assert.ok(!JSON.stringify(await schemas("ItemList")).includes(id));
  assert.equal(await page.locator(".guidePair").count(), 0);
  await html("/candlescience");
  assert.equal(
    await page.locator('.storeFaq a[href="/oils/' + id + '"]').count(),
    0,
  );
  pages[1].faq = {
    title: "FAQ",
    items: [
      { question: "Скрытый", answer: "Черновик", visible: false },
      {
        question: "Правка",
        answer: "[Ссылка](/bases) </script>",
        visible: true,
      },
    ],
  };
  save();
  await html("/candlescience");
  const [edited] = await schemas("FAQPage");
  assert.equal(edited.mainEntity.length, 1);
  assert.equal(edited.mainEntity[0].acceptedAnswer.text, "Ссылка </script>");
  pages[1].faq = { title: "FAQ", items: [] };
  save();
  await html("/candlescience");
  assert.equal(await page.locator(".storeFaq").count(), 0);
  assert.equal((await schemas("FAQPage")).length, 0);
  console.log("FAQ OK");
} finally {
  server.kill();
  await browser.close();
}
