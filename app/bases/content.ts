import type { PageData } from "@/lib/catalog";
import original from "@/lib/bases-page.json";
import guide from "./guide.json";

// Respect saved editorial changes, including an explicitly emptied FAQ.
export function basesContent(page: PageData): PageData {
  return {
    ...page,
    title: page.title === original.title ? guide.title : page.title,
    summary: page.summary === original.summary ? guide.summary : page.summary,
    faq: page.faq ?? guide.faq,
  };
}
