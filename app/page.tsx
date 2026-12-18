import ProductCard from "../components/ProductCard";
import { listing, cards, cover } from "@/components/Listing";
import { seo } from "@/lib/catalog";
export async function generateMetadata() {
  return seo((await listing(0)).page);
}
export default async function Home() {
  const { page, products } = await listing(0);
  return (
    <main className="min-h-screen p-10 bg-gray-50">
      {cover(page.cover)}
      <h1 className="text-4xl font-bold text-center mb-10 text-black">
        {page.description || page.name}
      </h1>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl mx-auto">
        {cards(products)}
        {!products.length && (
          <>
            <ProductCard name="Total White" price={6300} />
            <ProductCard name="Вудсток" price={4500} />
            <ProductCard name="Гера" price={5200} />
          </>
        )}
      </div>
      <a className="block my-10 text-center underline" href="/candlescience">
        Ароматические масла CandleScience →
      </a>
    </main>
  );
}
