import Storefront, { type Query } from "@/components/Storefront";
import { listing } from "@/components/Listing";
import { seo } from "@/lib/catalog";
export async function generateMetadata() {
  return seo((await listing(0)).page);
}
export default function Page({ searchParams }: { searchParams: Query }) {
  return <Storefront query={searchParams} brand={false} />;
}
