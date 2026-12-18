import Link from "next/link";
import { notFound } from "next/navigation";
import { listing, cover } from "@/components/Listing";
import { seo, money } from "@/lib/catalog";
async function get({ params }: PageProps<"/oils/[id]">) {
  const { id } = await params;
  return (
    (await listing(0)).products.find((x) => x.product_id === id) ?? notFound()
  );
}
export async function generateMetadata(props: PageProps<"/oils/[id]">) {
  return seo(await get(props));
}
export default async function Oil(props: PageProps<"/oils/[id]">) {
  const p = await get(props);
  return (
    <main className="oil mx-auto max-w-3xl p-8">
      <Link href="/">← SCENTORY</Link>
      <h1 className="text-3xl font-bold my-8">{p.name}</h1>
      {cover(p.cover)}
      <p className="whitespace-pre-line mb-6">{p.description}</p>
      {p.variants.map((v) => (
        <div key={v.variant_id} className="border-b py-4">
          {v.mg / 1000} г · {money(v.price)} ·{" "}
          {v.stock ? "В наличии" : "Нет в наличии"} · {v.sku}
        </div>
      ))}
    </main>
  );
}
