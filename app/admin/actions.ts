"use server";
import { isDeepStrictEqual } from "node:util";
import seed from "@/lib/cs16.json";
import { read } from "@/lib/store";
import { slots } from "@/lib/banners";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { schema, type Catalog } from "@/lib/catalog";
import { dir, enabled, same, secret, sign, commit } from "@/lib/store";
import { owner } from "@/app/access";
let failures = 0,
  resetAt = 0;
export async function login(form: FormData) {
  if (Date.now() > resetAt) {
    failures = 0;
    resetAt = Date.now() + 60000;
  }
  if (failures >= 15) redirect("/admin?error=1");
  failures++;
  if (!enabled() || !same(String(form.get("password")), secret()))
    redirect("/admin?error=1");
  failures = 0;
  const exp = String(Date.now() + 8 * 3600000);
  (await cookies()).set("scent_owner", exp + "." + sign(exp), {
    httpOnly: true,
    secure: process.env.SCENT_STUDIO_SECURE === "1",
    sameSite: "strict",
    path: "/",
    maxAge: 28800,
  });
  redirect("/admin");
}
export async function logout() {
  const jar = await cookies();
  jar.delete("scent_owner");
  jar.delete("sc_staff");
  redirect("/admin");
}
export async function save(
  data: Catalog,
  photo?: File,
  target?: string,
  baseline?: Catalog["products"][number],
  removed: string[] = [],
) {
  if (!(await owner())) return { error: "Войдите в кабинет заново" };
  const result = schema.safeParse(data);
  if (!result.success)
    return {
      error: result.error.issues.some(issue => issue.path.includes("faq"))
        ? "Заполните заголовок FAQ, вопросы и ответы. В ответе допускается до 5000 символов."
        : "Проверьте поля карточки. Ссылки должны начинаться с https://, а диапазоны — идти от меньшего к большему (до 100%).",
    };
  const next = result.data;
  const removal = target && removed.length ? { product: target, ids: removed } : undefined;
  try {
    if (photo) {
      const rec = [...next.pages, ...next.products].find(
        (x) => ("path" in x ? x.path : x.product_id) === target,
      );
      if (!rec || photo.size > 750000)
        return { error: "Проверьте размер фото" };
      const image = sharp(Buffer.from(await photo.arrayBuffer()), {
        limitInputPixels: 16000000,
      });
      if (!["webp", "jpeg", "png"].includes((await image.metadata()).format))
        return { error: "Требуется JPG, PNG или WebP" };
      rec.cover = randomUUID();
      await mkdir(dir, { recursive: true, mode: 0o700 });
      await writeFile(
        join(dir, rec.cover + ".webp"),
        await image
          .resize({
            width: 1200,
            height: 1200,
            fit: "inside",
            withoutEnlargement: true,
          })
          .webp()
          .toBuffer(),
        { mode: 0o600 },
      );
    }
    const current = read();
    if (current.revision !== next.revision) {
      const changed = next.products.find((x) => x.product_id === target);
      const existing = current.products.find((x) => x.product_id === target);
      if (!changed || !isDeepStrictEqual(existing, baseline))
        return {
          error:
            "Эта запись изменилась в другой вкладке. Ваши поля сохранены в форме. Сверьте обе версии перед повтором.",
        };
      if (existing)
        current.products = current.products.map((x) =>
          x === existing ? changed : x,
        );
      else current.products.unshift(changed);
      return { error: commit(current, removal), data: current };
    }
    return { error: commit(next, removal), data: next };
  } catch {
    return {
      error: "Не удалось сохранить. Проверьте фото и доступ к хранилищу.",
    };
  }
}

export async function banner(form: FormData) {
  if (!(await owner())) redirect("/admin");
  const d = read(),
    key = String(form.get("slot")) as keyof typeof slots;
  if (
    (String(key) !== "bundle" && !Object.hasOwn(slots, key)) ||
    String(d.revision) !== form.get("revision")
  )
    redirect("/admin/banners?status=error");
  let ok = false;
  try {
    const uploads = new Map<keyof typeof slots, FormDataEntryValue | null>();
    if (String(key) === "bundle") {
      const names = {
        header: "SCENTORY —",
        hero: "Ванильный натюрморт",
        winter: "Зимняя коллекция",
        hit: "Популярные ароматы",
        logo: "Логотип CandleScience",
        brand: "Триптих этикеток",
      };
      for (const k of Object.keys(names) as (keyof typeof slots)[]) {
        const files = form
          .getAll("image")
          .filter(
            (f) => f instanceof File && f.name.normalize().startsWith(names[k]),
          );
        if (files.length !== 1) throw Error();
        uploads.set(k, files[0]);
      }
    } else uploads.set(key, form.get("image"));
    for (const [key, file] of uploads) {
      let id: string | undefined;
      if (form.get("remove") !== "yes") {
        if (!(file instanceof File) || !file.size || file.size > 8000000)
          throw Error();
        const img = sharp(Buffer.from(await file.arrayBuffer()), {
          limitInputPixels: 24000000,
        });
        const meta = await img.metadata();
        if (!["webp", "jpeg", "png"].includes(meta.format)) throw Error();
        id = randomUUID();
        await mkdir(dir, { recursive: true, mode: 0o700 });
        await writeFile(
          join(dir, id + ".webp"),
          await img
            .rotate()
            .resize({
              width: 2560,
              height: 1800,
              fit: "inside",
              withoutEnlargement: true,
            })
            .webp({ quality: 93 })
            .toBuffer(),
          { mode: 0o600 },
        );
      }
      if (key === "hero" || key === "brand")
        d.pages[key === "hero" ? 0 : 1].cover = id || "";
      else d.banners[key] = id;
      if (
        id &&
        (key === "winter" || key === "hit") &&
        !d.sections.some((s) => s.id === key)
      )
        d.sections.push({
          id: key,
          name: key === "hit" ? "Популярные ароматы" : "Зимняя коллекция",
        });
    }
    ok = !commit(d);
  } catch {}
  redirect("/admin/banners?status=" + (ok ? "ok" : "error"));
}

export async function importOils() {
  if (!(await owner())) return { error: "Войдите заново" };
  const db = read();
  const fresh = seed.filter(
    (p) =>
      !db.products.some(
        (x) => x.product_id === p.product_id || x.legacy === p.legacy,
      ),
  );
  if (!fresh.length) return { error: "Все 16 масел уже добавлены", data: db };
  const next = schema.parse({ ...db, products: [...db.products, ...fresh] });
  return { error: commit(next), data: next };
}
