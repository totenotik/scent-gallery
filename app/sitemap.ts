import { materials } from "./guide/materials";
import { articlePath } from "./guide/article";
import type { MetadataRoute } from "next";
import { seo } from "@/lib/catalog";
import { catalog } from "@/app/storefrontCatalog";

// The owner can publish or hide a product without rebuilding the site.
export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  const { pages, products } = catalog();
  const urls = new Set([
    "https://scentory.ru/guide",
    "https://scentory.ru" + articlePath,
    ...Object.values(materials).map(({path}) => "https://scentory.ru" + path),
    ...pages.map((page) => seo(page).alternates.canonical),
    ...products.filter((p) => p.visible).map((p) => seo(p).alternates.canonical),
  ]);
  return Array.from(urls, (url) => ({ url }));
}
