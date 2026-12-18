import Link from "next/link";
import { listing, cover, cards } from "@/components/Listing";
import { seo } from "@/lib/catalog";
export async function generateMetadata() {
  return seo((await listing(1)).page);
}
export default async function Brand() {
  const { page, products } = await listing(1);
  return (
    <main className="mx-auto max-w-6xl p-8">
      <Link href="/">← SCENTORY</Link>
      <h1 className="text-4xl font-bold my-8">{page.name}</h1>
      {cover(page.cover)}
      <p className="text-xl mb-10">{page.description}</p>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {products.length ? cards(products) : <p>Готовим каталог ароматов.</p>}
      </div>
    </main>
  );
}
