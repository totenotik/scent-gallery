import { z } from "zod";
const text = z.string().trim().max(5000);
const name = z.string().trim().min(1).max(250);
const common = {
  previousSEO: z
    .object({ at: z.string(), title: text, description: text, keywords: text })
    .optional(),
  name,
  description: text,
  title: text,
  summary: text,
  keywords: text,
  cover: z.union([z.literal(""), z.uuid()]),
};
const item = z.object({
  ...common,
  product_id: z.uuid(),
  visible: z.boolean(),
  sections: z.array(z.string().max(60)).min(1),
  variants: z
    .array(
      z.object({
        variant_id: z.uuid(),
        sku: name,
        mg: z.int().positive().max(1e9),
        price: z.int().positive().max(1e10),
        stock: z.int().nonnegative().max(1e8),
      }),
    )
    .min(1)
    .max(100),
});
export const schema = z.object({
  banners: z
    .object({
      winter: z.uuid().optional(),
      hit: z.uuid().optional(),
      header: z.uuid().optional(),
      logo: z.uuid().optional(),
    })
    .default({}),
  revision: z.int().nonnegative(),
  pages: z
    .array(z.object({ ...common, path: z.enum(["/", "/candlescience"]) }))
    .length(2),
  sections: z.array(z.object({ id: name, name })),
  products: z.array(item),
});
export type Catalog = z.infer<typeof schema>;
export type Product = Catalog["products"][number];
export type PageData = Catalog["pages"][number];
export const initial: Catalog = {
  revision: 0,
  banners: {},
  products: [],
  sections: [
    { id: "cs", name: "CandleScience" },
    { id: "new", name: "Новинки" },
    { id: "hit", name: "Популярные ароматы" },
  ],
  pages: [
    {
      path: "/",
      name: "Главная",
      description: "Галерея Ароматов",
      cover: "",
      title:
        "Ароматические и парфюмерные масла из США — купить отдушки CandleScience | SCENTORY",
      summary:
        "Ароматические масла CandleScience (США) для свечей, мыла, диффузоров и парфюмерии. Профессиональные отдушки оптом и в розницу с доставкой по России. Интернет-магазин SCENTORY.",
      keywords:
        "ароматические масла, парфюмерные масла, отдушки купить, CandleScience, отдушки из США, американские отдушки, отдушки для свечей, отдушки для мыла, отдушки для диффузоров, отдушки для духов, ароматические масла оптом, парфюмерные отдушки, SCENTORY",
    },
    {
      path: "/candlescience",
      name: "CandleScience",
      description: "Ароматические масла бренда CandleScience",
      cover: "",
      title: "Ароматические масла CandleScience | SCENTORY",
      summary: "Отдушки CandleScience для свечей, мыла и диффузоров.",
      keywords: "CandleScience, ароматические масла, отдушки",
    },
  ],
};
export const pathOf = (p: PageData | Product) =>
  "path" in p ? p.path : "/oils/" + p.product_id;
export function seo(p: PageData | Product) {
  return {
    title: p.title || p.name,
    description: p.summary || p.description,
    keywords: p.keywords,
    alternates: { canonical: "https://scentory.ru" + pathOf(p) },
  };
}
export const money = (n: number) => (n / 100).toLocaleString("ru-RU") + " ₽";
