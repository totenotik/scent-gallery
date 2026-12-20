import { BreadcrumbSchema } from "@/components/ProductSchema";
import Storefront, { type Query } from "@/components/Storefront";
import { listing } from "@/components/Listing";
import { seo } from "@/lib/catalog";
export async function generateMetadata() {
  return seo((await listing(1)).page);
}
export default function Page({ searchParams }: { searchParams: Query }) {
  return <>
    <BreadcrumbSchema links={[["Главная", "/"], ["Каталог", "/?catalog=1"], ["CandleScience", "/candlescience"]]} />
    <Storefront query={searchParams} brand={true} />
  </>;
}
