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
  async function html(path) {
    const res = await fetch(url + path);
    assert.equal(res.status, 200);
    await page.setContent(
      (await res.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ""),
    );
  }
  await html("/");
  assert.equal(await page.locator(".homeGuide h3").count(), 5);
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
  assert.equal(await page.locator(".guidePair").count(), 0);
  await html("/candlescience");
  assert.equal(
    await page.locator('.storeFaq a[href="/oils/' + id + '"]').count(),
    0,
  );
  pages[1].faq = { title: "FAQ", items: [] };
  save();
  await html("/candlescience");
  assert.equal(await page.locator(".storeFaq").count(), 0);
  console.log("FAQ OK");
} finally {
  server.kill();
  await browser.close();
}
