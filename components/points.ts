export type Rules = {
  products: string[];
  sections: string[];
  variants: string[];
  old: Record<string, number>;
};
export type Reward = {
  spent: number;
  earned: number;
  version: string;
  fingerprint: string;
};
export type Entry = { price: number; qty: number; rate: number };
export function termsFor(
  r: Rules,
  p: { product_id: string; sections: string[] },
  v: { variant_id: string; price: number },
) {
  const old = r.old[v.variant_id] || 0;
  const promo = old > v.price;
  const low =
    promo ||
    r.products.includes(p.product_id) ||
    r.variants.includes(v.variant_id) ||
    p.sections.some((s) => r.sections.includes(s));
  return { rate: low ? 100 : 200, old: promo ? old : 0 };
}
export function maximum(sum: number, balance: number) {
  return Math.max(
    0,
    Math.min(
      balance,
      Math.floor((sum * 3) / 1000),
      Math.floor((sum - 120000) / 100),
    ),
  );
}
export function calculate(lines: Entry[], spent: number) {
  const costs = lines.map((x) => BigInt(x.price) * BigInt(x.qty));
  const sum = costs.reduce((a, b) => a + b, BigInt(0)),
    cut = BigInt(spent) * BigInt(100);
  if (!sum || cut > sum) return lines.map(() => ({ earn: 0, discount: 0 }));
  const denom = sum * BigInt(1000000);
  let cumulative = BigInt(0),
    allocated = BigInt(0);
  return lines.map(({ rate }, i) => {
    cumulative += costs[i];
    const share = (cumulative * cut + sum / BigInt(2)) / sum;
    const discount = Number(share - allocated);
    allocated = share;
    return {
      earn: Number(
        (costs[i] * (sum - cut) * BigInt(rate) + denom - BigInt(1)) / denom,
      ),
      discount,
    };
  });
}
