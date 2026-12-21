import { db } from "@/lib/orders";
import type { Rules } from "@/components/points";
export async function policy() {
  if (!process.env.PGHOST && !process.env.DATABASE_URL)
    return {
      version: "0",
      rules: { products: [], sections: [], variants: [], old: {} } as Rules,
    };
  const [p] = await db()<
    { version: string; rules: Rules }[]
  >`select version,rules from shop.reward_rules order by version desc limit 1`;
  return p;
}
export async function balance(id: string) {
  const [row] =
    await db()`select coalesce(sum(remaining),0) as active from shop.reward_lots
 where customer=${id} and starts<=now() and expires>now() and revoked is null`;
  return Number(row.active);
}
