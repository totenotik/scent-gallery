import { Droplet } from "lucide-react";
import { DesktopPager } from "./DesktopPager";
import { pathOf, type Product } from "@/lib/catalog";
import { bases } from "./Bases";
import { listing } from "./Listing";

export async function ProductPager({ product }: { product: Product }) {
  const { products } = await listing(0);
  const isBase = product.sections.includes(bases.id);
  const items = products.filter(p => p.sections.includes(bases.id) === isBase);
  const index = items.findIndex(p => p.product_id === product.product_id);
  if (index < 0 || items.length < 2) return null;

  const previous = items[(index + items.length - 1) % items.length];
  const next = items[(index + 1) % items.length];
  return (
    <DesktopPager kind="product"
      previous={{ href: pathOf(previous), title: previous.name }}
      next={{ href: pathOf(next), title: next.name }}>
      {next.cover ? (
        // The media endpoint already delivers a small, resized WebP.
        // eslint-disable-next-line @next/next/no-img-element
        <img decoding="async" loading="lazy" fetchPriority="low" src={`/media/${next.cover}?w=144`}
          alt="" width={34} height={42} />
      ) : <Droplet size={20} aria-hidden />}
    </DesktopPager>
  );
}
