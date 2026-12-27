import { canonicalStorefront } from "@/app/storefront-host";
import Storefront from "@/components/Storefront";
import { listing } from "@/components/Listing";
import { seo } from "@/lib/catalog";
export async function generateMetadata() {
  return seo((await listing(0)).page);
}
export default async function Page({ searchParams }: PageProps<"/">) {
  await canonicalStorefront("/", searchParams);
  return <Storefront query={searchParams} brand={false} />;
}
