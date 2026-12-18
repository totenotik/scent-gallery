import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { dir, owner, read } from "@/lib/store";
export async function GET(_: Request, { params }: RouteContext<"/media/[id]">) {
  const { id } = await params;
  if (!/^[a-f0-9-]{36}$/.test(id)) return new Response(null, { status: 404 });
  const data = read();
  if (
    !Object.values(data.banners).includes(id) &&
    !data.pages.some((p) => p.cover === id) &&
    !data.products.some((p) => p.visible && p.cover === id) &&
    !(await owner())
  )
    return new Response(null, { status: 404 });
  try {
    return new Response(
      new Uint8Array(await readFile(join(dir, id + ".webp"))),
      {
        headers: {
          "Content-Type": "image/webp",
          "Cache-Control": "private, no-store",
        },
      },
    );
  } catch {
    return new Response(null, { status: 404 });
  }
}
