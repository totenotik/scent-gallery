import { ChevronLeft, ChevronRight, Droplet } from "lucide-react";
import Link from "next/link";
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
    <div className="productPager" role="group" aria-label="Листать товары">
      <Link replace prefetch={false} href={pathOf(previous)}
        title={previous.name} aria-label={`Предыдущий товар — ${previous.name}`}>
        <ChevronLeft size={18} aria-hidden />
      </Link>
      <Link replace prefetch={false} href={pathOf(next)}
        title={next.name} aria-label={`Следующий товар — ${next.name}`}>
        {next.cover ? (
          // The media endpoint already delivers a small, resized WebP.
          // eslint-disable-next-line @next/next/no-img-element
          <img decoding="async" loading="lazy" fetchPriority="low" src={`/media/${next.cover}?w=144`}
            alt="" width={34} height={42} />
        ) : <Droplet size={20} aria-hidden />}
        <ChevronRight size={18} aria-hidden />
      </Link>
    </div>
  );
}
