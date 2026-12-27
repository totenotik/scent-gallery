import { headers } from "next/headers";
import { permanentRedirect } from "next/navigation";

type Query = Promise<Record<string, string | string[] | undefined>>;

// Only public pages opt in. Keep account sessions, callbacks and protected files
// on their original host. Never derive the destination origin from the request.
export async function canonicalStorefront(path: string, searchParams: Query) {
  const host = (await headers()).get("host") ?? "";
  if (!/^www\.scentory\.ru\.?(?::\d+)?$/i.test(host)) return;

  const target = new URL("https://scentory.ru");
  target.pathname = path;
  for (const [key, value] of Object.entries(await searchParams)) {
    if (value === undefined) continue;
    for (const item of Array.isArray(value) ? value : [value]) {
      target.searchParams.append(key, item);
    }
  }
  permanentRedirect(target.href);
}
