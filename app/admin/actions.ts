"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { schema, type Catalog } from "@/lib/catalog";
import { dir, enabled, owner, same, secret, sign, commit } from "@/lib/store";
export async function login(form: FormData) {
  if (!enabled() || !same(String(form.get("password")), secret()))
    redirect("/admin?error=1");
  const exp = String(Date.now() + 8 * 3600000);
  (await cookies()).set("scent_owner", exp + "." + sign(exp), {
    httpOnly: true,
    sameSite: "strict",
    path: "/",
    maxAge: 28800,
  });
  redirect("/admin");
}
export async function logout() {
  (await cookies()).delete("scent_owner");
  redirect("/admin");
}
export async function save(data: Catalog, photo?: File, target?: string) {
  if (!(await owner())) return { error: "Войдите в кабинет заново" };
  const result = schema.safeParse(data);
  if (!result.success)
    return { error: "Проверьте название, раздел, артикул, вес и цену" };
  const next = result.data;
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
    return { error: commit(next), data: next };
  } catch {
    return {
      error: "Не удалось сохранить. Проверьте фото и доступ к хранилищу.",
    };
  }
}
