import { cookies } from "next/headers";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cache } from "react";
import { customer } from "@/lib/orders";
import { dir, enabled, owner as studioOwner, same, sign } from "@/lib/store";

// Provisioned from the server console. Registration or a matching email grants nothing.
export function adminId() {
  try {
    const id = readFileSync(join(dir, "account-admin.id"), "utf8").trim();
    return enabled() && /^[a-f0-9-]{36}$/.test(id) ? id : undefined;
  } catch {
    return undefined;
  }
}

export function staffProof(id: string, token: string, expires: string) {
  return sign("account-admin:" + id + ":" + token + ":" + expires);
}

export const accountAdmin = cache(async () => {
  const jar = await cookies();
  const token = jar.get("sc_customer")?.value;
  const [exp, mac] = jar.get("sc_staff")?.value.split(".") ?? [];
  if (!token || !mac || !(Number(exp) > Date.now())) return;
  const id = adminId();
  if (!id || !same(mac, staffProof(id, token, exp))) return;
  const user = await customer();
  if (user?.id === id) return user;
});

export async function owner() {
  return await studioOwner() || !!(await accountAdmin());
}
