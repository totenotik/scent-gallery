import {
  existsSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  renameSync,
} from "node:fs";
import { createHash, randomUUID, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import { join } from "node:path";
import originals from "./faq-original-hashes.json";
import candleDefaults from "./faq-defaults.json";
import basesGuide from "./bases-guide.json";
import basesPage from "./bases-page.json";
import { type Catalog, initial, schema, seo, pathOf } from "./catalog";
const defaults = { ...candleDefaults, "/bases": basesGuide.faq };
export const dir = process.env.SCENT_STUDIO_DIR || ".studio";
const file = join(dir, "catalog.json");
// Apply catalog retirements on existing installations and older backups.
// The next atomic catalog save persists the same view. New IDs are unaffected.
const discontinued = new Set([
  "8c254882-4196-51c7-8548-1d0881d55e41", // SC-MMB-3000ML
  "d4a8a144-2f70-5707-9ff2-ad82ec156d04", // SC-MMB-20000ML
  "72871050-ada6-580c-8a84-43c47237e973", // SC-MMB-100000ML
  "108b1546-eaa8-5794-bce9-f87fa7d1b3e7", // SC-ISO-5000G
  "77e932a7-7bf1-5b42-ad42-fddbc8f37760", // SC-ISO-10000G
]);
export function read() {
  if (!existsSync(file)) return structuredClone(initial);
  const data = schema.parse(JSON.parse(readFileSync(file, "utf8")));
  // Upgrade only the original metadata, leaving editorial changes intact.
  const bases = data.pages[2];
  if (bases.title === "Основы для диффузоров и добавки для парфюмерии | SCENTORY") bases.title = basesPage.title;
  if (bases.summary === "Выберите основу для диффузора MMB Kuraray или DOWANOL DPM, растворители DPG и DEP, древесный компонент Iso E Super. Цены и фасовки с доставкой по России.") bases.summary = basesPage.summary;
  // An explicitly empty list means the editor removed all questions.
  for (const row of [...data.pages, ...data.products]) {
    const path = pathOf(row);
    if (!Object.hasOwn(defaults, path)) continue;
    const block = defaults[path as keyof typeof defaults];
    if (!row.faq) {
      row.faq = structuredClone(block);
    } else if (Object.hasOwn(originals, path)) {
      // Only revise the original unedited answer. Preserve visibility and order.
      const revised = block.items[0];
      const saved = row.faq.items.find(item => item.question === revised.question);
      if (saved && saved.answer !== revised.answer &&
          createHash("sha256").update(saved.answer).digest("hex") === originals[path as keyof typeof originals])
        saved.answer = revised.answer;
    }
  }
  const retired = new Set(data.retiredVariantIds);
  for (const product of data.products) {
    const active = product.variants.filter(v => !discontinued.has(v.variant_id));
    if (active.length === product.variants.length) continue;
    if (!active.length) {
      product.visible = false;
      continue;
    }
    for (const v of product.variants)
      if (discontinued.has(v.variant_id)) retired.add(v.variant_id);
    product.variants = active;
  }
  data.retiredVariantIds = [...retired];
  return data;
}
export const catalog = cache(read);
export const secret = () => process.env.SCENT_STUDIO_PASSWORD || "";
export const enabled = () => secret().length >= 20;
export function same(a: string, b: string) {
  const x = Buffer.from(a),
    y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
export const sign = (expires: string) =>
  createHmac("sha256", secret())
    .update("studio:" + expires)
    .digest("hex");
export async function owner() {
  const [exp, mac] =
    (await cookies()).get("scent_owner")?.value.split(".") || [];
  return enabled() && Number(exp) > Date.now() && same(mac || "", sign(exp));
}
export function commit(next: Catalog, removal?: { product: string; ids: string[] }) {
  const current = read();
  if (next.revision !== current.revision)
    return "Изменения в другой вкладке. Обновите страницу.";
  if (
    next.pages.some((p, i) => p.path !== initial.pages[i].path) ||
    !next.sections.some((s) => s.id === "cs")
  )
    return "Проверьте страницы и разделы";
  const unique = (values: string[]) => new Set(values).size === values.length;
  const vs = next.products.flatMap((p) => p.variants);
  if (
    !unique([
      ...next.products.map((p) => p.product_id),
      ...vs.map((v) => v.variant_id),
    ])
  )
    return "ID уже используется";
  if (!unique(vs.map((v) => v.sku.toUpperCase()).filter(Boolean)))
    return "Артикул должен быть уникальным";
  if (
    !unique(next.sections.map((s) => s.id)) ||
    !unique(next.sections.map((s) => s.name.toLowerCase()))
  )
    return "Раздел уже существует";
  // Only an explicit removal for this product may retire an existing ID.
  // Never reuse it, even for the same size: old links and orders must stay distinct.
  const retired = new Set(current.retiredVariantIds);
  const requested = new Set(removal?.ids);
  for (const old of current.products) {
    const p = next.products.find((x) => x.product_id === old.product_id);
    if (!p || !p.variants.length) return "Оставьте хотя бы одну фасовку";
    for (const v of old.variants) {
      const row = p.variants.find(x => x.variant_id === v.variant_id);
      if (!row && removal?.product === old.product_id && requested.delete(v.variant_id)) {
        retired.add(v.variant_id);
        continue;
      }
      if (!row || ((v.mg || v.ml) && (row.mg !== v.mg || (row.ml ?? 0) !== (v.ml ?? 0))))
        return "Сохранённые ID и веса менять нельзя";
    }
  }
  if (requested.size || vs.some(v => retired.has(v.variant_id)) ||
      next.products.some(p => retired.has(p.product_id)))
    return "Проверьте удаляемые фасовки и обновите карточку";
  next.retiredVariantIds = [...retired];
  for (const p of next.products) {
    if (
      p.visible &&
      (!p.name ||
        !p.sections.length ||
        p.variants.some((v) => (!v.mg && !v.ml) || !v.price || !v.sku))
    )
      return "Для витрины заполните название, раздел, фасовку, цену и артикул. Для черновика снимите отметку видимости.";
    if (!unique(p.variants.filter((v) => v.mg || v.ml).map((v) => v.ml ? "ml:" + v.ml : "mg:" + v.mg)))
      return "Укажите разные фасовки";
    if (p.sections.some((id) => !next.sections.some((s) => s.id === id)))
      return "Выберите раздел";
  }
  const before = new Map(
    [...current.pages, ...current.products].map((p) => [pathOf(p), p]),
  );
  for (const record of [...next.pages, ...next.products]) {
    const old = before.get(pathOf(record));
    record.previousSEO = old?.previousSEO;
    if (old && JSON.stringify(seo(old)) !== JSON.stringify(seo(record))) {
      const { title, description, keywords } = seo(old);
      record.previousSEO = {
        title,
        description,
        keywords,
        at: new Date().toISOString(),
      };
    }
  }
  next.revision++;
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const tmp = file + "." + randomUUID();
  writeFileSync(tmp, JSON.stringify(next), { mode: 0o600, flush: true });
  renameSync(tmp, file);
  return "";
}
