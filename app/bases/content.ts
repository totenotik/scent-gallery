import type { PageData } from "@/lib/catalog";
import original from "@/lib/bases-page.json";
import guide from "./guide.json";

// Respect saved editorial changes, including an explicitly emptied FAQ.
export function basesContent(page: PageData): PageData {
  const faq = page.faq ?? guide.faq;
  const dep = guide.faq.items.find((item) => item.question.includes("DEP"));
  const oldSuffix = " Перед выбором DEP проверьте требования к конкретному изделию и рынку сбыта.";
  return {
    ...page,
    title: page.title === original.title ? guide.title : page.title,
    summary: page.summary === original.summary ? guide.summary : page.summary,
    faq: {
      ...faq,
      items: faq.items.map((item) =>
        dep && item.question === dep.question && item.answer === dep.answer + oldSuffix
          ? { ...item, answer: dep.answer }
          : item,
      ),
    },
  };
}
