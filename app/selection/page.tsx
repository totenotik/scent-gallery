import { canonicalStorefront } from "@/app/storefront-host";
import { packLabel } from "@/components/packLabel";
import Link from "next/link";
import { listing, cover } from "@/components/Listing";
import { PublicStore } from "@/components/PublicStore";

export const metadata = { title: "Список ароматов | SCENTORY", robots: { index: false, follow: false } };

export default async function Selection({ searchParams }: PageProps<"/selection">) {
  await canonicalStorefront("/selection", searchParams);
  const {items} = await searchParams;
  const ids = new Map<string,number>();
  if(typeof items==="string") for(const item of items.split(",")){
    const row=/^([a-f0-9-]{36})~([1-9]\d{0,3})$/i.exec(item);
    if(row) ids.set(row[1],Number(row[2]));
  }
  const {products}=await listing(0);
  const rows=products.flatMap(p=>p.variants.filter(v=>ids.has(v.variant_id)).map(v=>({p,v,n:ids.get(v.variant_id)!})));
  return <PublicStore><main className="deliveryInfo sharedList">
    <h1>Список ароматов</h1>
    {!rows.length && <p>В этом списке нет доступных товаров.</p>}
    {rows.map(({p,v,n})=><Link key={v.variant_id} href={"/oils/"+p.product_id+"?variant="+v.variant_id}>
      {cover(p.cover)}<span>{p.name}<br/>{packLabel(v)} · {n} шт.</span>
      <strong>{(v.price*n/100).toLocaleString("ru-RU")} ₽</strong>
    </Link>)}
  </main></PublicStore>
}
