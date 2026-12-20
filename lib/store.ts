import {
  existsSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  renameSync,
} from "node:fs";
import { randomUUID, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import { join } from "node:path";
import { type Catalog, initial, schema, seo, pathOf } from "./catalog";
export const dir = process.env.SCENT_STUDIO_DIR || ".studio";
const file = join(dir, "catalog.json");
export const read = () =>
  existsSync(file)
    ? schema.parse(JSON.parse(readFileSync(file, "utf8")))
    : structuredClone(initial);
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
export function commit(next: Catalog) {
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
  for (const old of current.products) {
    const p = next.products.find((x) => x.product_id === old.product_id);
    if (
      !p ||
      old.variants.some(
        (v) =>
          !p.variants.some(
            (x) => x.variant_id === v.variant_id && (!(v.mg || v.ml) || (x.mg === v.mg && (x.ml ?? 0) === (v.ml ?? 0))),
          ),
      )
    )
      return "Сохранённые ID и веса менять нельзя";
  }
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
