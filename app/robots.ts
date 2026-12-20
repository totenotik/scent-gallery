import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/account", "/api/", "/selection"],
    },
    sitemap: "https://scentory.ru/sitemap.xml",
  };
}
