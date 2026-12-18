import {PublicStore} from "@/components/PublicStore";
import {BasketButton} from "@/components/Basket";
import { OilCard } from "@/components/OilCard";
import { notFound } from "next/navigation";
import { listing } from "@/components/Listing";
import { seo } from "@/lib/catalog";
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
  const { variant } = await props.searchParams;
  return <PublicStore><div className="detailBasket"><BasketButton/></div><OilCard p={p} variant={typeof variant === "string" ? variant : undefined} /></PublicStore>;
}
