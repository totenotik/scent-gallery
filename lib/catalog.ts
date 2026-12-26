import baseDefaults from "./bases-page.json";
import { z } from "zod";
const text = z.string().trim().max(5000);
const name = z.string().trim().min(1).max(250);
const faq = z.object({
  title: name,
  items: z.array(z.object({
    question: name,
    answer: text.min(1),
    visible: z.boolean(),
  })).max(50),
});
export type Faq = z.infer<typeof faq>;
const common = {
  faq: faq.optional(),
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
import { terms, applications, keys } from "./oil";
const codes = (kind: keyof typeof terms) =>
  z
    .array(z.string().refine((k) => Object.hasOwn(terms[kind], k)))
    .refine((a) => a.length === new Set(a).size)
    .optional();
const link = z
  .union([z.literal(""), z.url({ protocol: /^https$/ })])
  .optional();
const percent = z.number().min(0).max(100).nullable();
const item = z.object({
  ...common,
  name: z.string().trim().max(250),
  alt: text.optional(),
  brandName: z.string().trim().max(100).optional(),
  originCountry: z.string().trim().max(100).optional(),
  reedWarning: text.optional(),
  ifra10a: percent.optional(),
  ifraDate: z.iso.date().optional(),
  legacy: name.optional(),
  source: link,
  manufacturer: link,
  checked: z.iso.date().optional(),
  family: codes("family"),
  facet: codes("facet"),
  season: codes("season"),
  top: codes("note"),
  heart: codes("note"),
  base: codes("note"),
  docs: z.object({ SDS: link, IFRA: link, Allergen: link }).optional(),
  uses: z
    .array(
      z
        .object({
          kind: z.enum(keys(applications)),
          low: percent,
          high: percent,
        })
        .refine((v) =>
          v.high === null
            ? v.low === null
            : v.high > 0 && (v.low ?? 0) <= v.high,
        ),
    )
    .refine((v) => new Set(v.map((x) => x.kind)).size === v.length)
    .optional(),
  product_id: z.uuid(),
  visible: z.boolean(),
  sections: z.array(z.string().max(60)),
  variants: z
    .array(
      z.object({
        variant_id: z.uuid(),
        sku: z.string().trim().max(250),
        legacy: name.optional(),
        mg: z.int().nonnegative().max(1e9),
        ml: z.number().nonnegative().max(1e6).optional(),
        price: z.int().nonnegative().max(1e10),
        stock: z.int().nonnegative().max(1e8).nullable(),
      }).refine(v => v.ml === undefined || v.mg === 0),
    )
    .min(1)
    .max(100),
});
const basePage = { ...baseDefaults, path: "/bases" as const, cover: "" };
const selections = z.array(name).refine(ids => new Set(ids).size === ids.length);
export const schema = z.object({
  related: z.object({ oils: selections, bases: selections }).optional(),
  banners: z
    .object({
      winter: z.uuid().optional(),
      hit: z.uuid().optional(),
      header: z.uuid().optional(),
      logo: z.uuid().optional(),
    })
    .default({}),
  revision: z.int().nonnegative(),
  retiredVariantIds: z.array(z.uuid()).optional(),
  pages: z
    .array(z.object({ ...common, path: z.enum(["/", "/candlescience", "/bases"]) }))
    .min(2).max(3)
    .refine(rows => rows[0]?.path === "/" && rows[1]?.path === "/candlescience" && (rows.length === 2 || rows[2]?.path === "/bases"))
    .transform(rows => rows.length === 2 ? [...rows, { ...basePage }] : rows),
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
    basePage,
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
