import { canonicalStorefront } from "@/app/storefront-host";
import { BreadcrumbSchema } from "@/components/ProductSchema";
import Storefront from "@/components/Storefront";
import { listing } from "@/components/Listing";
import { catalogSeo } from "@/components/catalogSeo";
export async function generateMetadata({ searchParams }: PageProps<"/candlescience">) {
  return catalogSeo((await listing(1)).page, await searchParams);
}
export default async function Page({ searchParams }: PageProps<"/candlescience">) {
  await canonicalStorefront("/candlescience", searchParams);
  return <>
    <BreadcrumbSchema links={[["Главная", "/"], ["Каталог", "/?catalog=1"], ["CandleScience", "/candlescience"]]} />
    <Storefront query={searchParams} brand={true} />
  </>;
}
