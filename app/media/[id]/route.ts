import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { dir, read } from "@/lib/store";
import { owner } from "@/app/access";

// Each upload has a fresh UUID. Always check visibility before reusing bytes.
const widths = new Set([96, 144, 216, 270, 324, 360, 432, 480, 540, 640, 720]);
const cache = new Map<string, Buffer>();
const pending = new Map<string, Promise<Buffer>>();
const budget = 16 * 1024 * 1024;
let bytes = 0;

async function resized(id: string, width: number, key: string) {
  const hit = cache.get(key);
  if (hit) {
    cache.delete(key);
    cache.set(key, hit);
    return hit;
  }
  const task = pending.get(key);
  if (task) return task;
  const job = sharp(join(dir, id + ".webp"))
    .resize({ width, withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();
  pending.set(key, job);
  try {
    const result = await job;
    cache.set(key, result);
    bytes += result.length;
    for (const [k, item] of cache) {
      if (bytes <= budget) break;
      cache.delete(k);
      bytes -= item.length;
    }
    return result;
  } finally {
    pending.delete(key);
  }
}

// Catalog writes are atomic renames. Check the current version on every
// request, but validate the JSON only once per revision for a page of images.
let revision = "";
let publicIds = new Set<string>();
async function isPublic(id: string) {
  const file = await stat(join(dir, "catalog.json"), { bigint: true }).catch(() => null);
  if (!file) return false;
  const version = [file.ino, file.ctimeNs, file.size].join(":");
  if (version !== revision) {
    const data = read();
    publicIds = new Set([
      ...Object.values(data.banners),
      ...data.pages.map(page => page.cover),
      ...data.products.filter(p => p.visible).map(p => p.cover),
    ].filter((value): value is string => !!value));
    revision = version;
  }
  return publicIds.has(id);
}

export async function GET(req: Request, { params }: RouteContext<"/media/[id]">) {
  const { id } = await params;
  if (!/^[a-f0-9-]{36}$/.test(id)) return new Response(null, { status: 404 });
  const published = await isPublic(id);
  if (!published && !(await owner())) return new Response(null, { status: 404 });

  const requested = Number(new URL(req.url).searchParams.get("w"));
  const width = widths.has(requested) ? requested : 0;
  const key = id + "-" + width;
  const headers = new Headers({
    "Content-Type": "image/webp",
    "Cache-Control": published ? "private, no-cache" : "private, no-store",
  });
  if (published) {
    const tag = '"v1-' + key + '"';
    headers.set("ETag", tag);
    if (req.headers.get("if-none-match") === tag)
      return new Response(null, { status: 304, headers });
  }
  try {
    const file = width && (published || width === 144)
      ? await resized(id, width, key)
      : await readFile(join(dir, id + ".webp"));
    return new Response(new Uint8Array(file), { headers });
  } catch {
    return new Response(null, { status: 404 });
  }
}
