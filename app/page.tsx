import { canonicalStorefront } from "@/app/storefront-host";
import Storefront from "@/components/Storefront";
import { listing } from "@/components/Listing";
import { catalogSeo } from "@/components/catalogSeo";
export async function generateMetadata({ searchParams }: PageProps<"/">) {
  return catalogSeo((await listing(0)).page, await searchParams);
}
export default async function Page({ searchParams }: PageProps<"/">) {
  await canonicalStorefront("/", searchParams);
  return <Storefront query={searchParams} brand={false} />;
}
