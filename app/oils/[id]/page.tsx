import { canonicalStorefront } from "@/app/storefront-host";
import { ProductSchema } from "@/components/ProductSchema";
import { PublicStore } from "@/components/PublicStore";

import { OilCard } from "@/components/OilCard";
import { notFound } from "next/navigation";
import { listing } from "@/components/Listing";
import { pathOf, seo } from "@/lib/catalog";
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
  await canonicalStorefront(pathOf(p), props.searchParams);
  const { variant } = await props.searchParams;
  return (
    <PublicStore active="catalog" detail={p}>
      <ProductSchema product={p} />
      <OilCard
        p={p}
        variant={typeof variant === "string" ? variant : undefined}
      />
    </PublicStore>
  );
}
