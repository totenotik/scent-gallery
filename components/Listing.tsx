import { Tags } from "./Tags";
import Image from "next/image";
import { connection } from "next/server";
import { catalog } from "@/lib/store";
import { type Product, money, pathOf } from "@/lib/catalog";
export async function listing(index: 0 | 1) {
  await connection();
  const db = catalog();

  return {
    banners: db.banners,
    page: db.pages[index],
    products: db.products.filter(
      (p) => p.visible && (!index || p.sections.includes("cs")),
    ),
  };
}
export function cover(id: string, alt = "") {
  return id ? (
    <Image
      unoptimized
      width={640}
      height={640}
      className="w-full max-w-md mx-auto object-cover rounded-xl mb-5"
      alt={alt}
      src={"/media/" + id}
    />
  ) : null;
}
export function cards(rows: Product[]) {
  return rows.map((p) => (
    <a
      key={p.product_id}
      href={pathOf(p)}
      className="border border-gray-200 rounded-xl p-4 shadow-sm bg-white hover:shadow-lg"
    >
      {cover(p.cover, p.alt || p.name)}
      <h2 className="text-xl font-bold">{p.name}</h2>
      <Tags p={p} />
      <p>от {money(Math.min(...p.variants.map((v) => v.price)))}</p>
    </a>
  ));
}
