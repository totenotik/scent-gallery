import { canonicalStorefront } from "@/app/storefront-host";
import { BreadcrumbSchema } from "@/components/ProductSchema";
import Storefront from "@/components/Storefront";
import { listing } from "@/components/Listing";
import { seo } from "@/lib/catalog";
export async function generateMetadata() {
  return seo((await listing(1)).page);
}
export default async function Page({ searchParams }: PageProps<"/candlescience">) {
  await canonicalStorefront("/candlescience", searchParams);
  return <>
    <BreadcrumbSchema links={[["Главная", "/"], ["Каталог", "/?catalog=1"], ["CandleScience", "/candlescience"]]} />
    <Storefront query={searchParams} brand={true} />
  </>;
}
