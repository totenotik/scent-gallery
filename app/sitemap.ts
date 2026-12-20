import type { MetadataRoute } from "next";
import { bases } from "@/components/Bases";
import { seo } from "@/lib/catalog";
import { catalog } from "@/lib/store";

// The owner can publish or hide a product without rebuilding the site.
export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  const { pages, products } = catalog();
  const urls = new Set([
    ...pages.map((page) => seo(page).alternates.canonical),
    "https://scentory.ru" + bases.path,
    ...products.filter((p) => p.visible).map((p) => seo(p).alternates.canonical),
  ]);
  return Array.from(urls, (url) => ({ url }));
}
