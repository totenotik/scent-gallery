"use server";

import { randomUUID } from "node:crypto";
import { mkdir, rename, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { customer } from "@/lib/orders";
import { dir } from "@/lib/store";

const folder = join(dir, "avatars");
const uri = (data: Buffer) => "data:image/webp;base64," + data.toString("base64");

export async function changePhoto(file: Blob | null) {
  const user = await customer();
  if (!user) throw Error("Требуется вход");
  const path = join(folder, user.id + ".webp");
  if (file === null) {
    await unlink(path).catch((error: NodeJS.ErrnoException) => {
      if (error.code !== "ENOENT") throw error;
    });
    return "";
  }
  if (!(file instanceof Blob) || !file.size || file.size > 700000) throw Error("Размер фото");
  const input = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 1024 * 1024 });
  const info = await input.metadata();
  if (!["jpeg", "png", "webp"].includes(info.format) || (info.pages || 1) > 1)
    throw Error("Формат фото");
  const data = await input.rotate().resize(256, 256).webp({quality: 84}).toBuffer();
  await mkdir(folder, {recursive: true, mode: 0o700});
  const temp = join(folder, randomUUID()+".tmp");
  try {
    await writeFile(temp, data, {mode: 0o600, flag:"wx"});
    await rename(temp, path);
  } finally {
    await unlink(temp).catch(() => {});
  }
  return uri(data);
}
