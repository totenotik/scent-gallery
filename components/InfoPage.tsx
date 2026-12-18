import { connection } from "next/server";
import Link from "next/link";
import { catalog } from "@/lib/store";
import { PublicStore } from "./PublicStore";
import { ShopHeader } from "./Storefront";

export async function InfoPage({
  title,
  delivery,
  children,
}: {
  title: string;
  delivery?: boolean;
  children: React.ReactNode;
}) {
  await connection();
  const { banners } = await catalog();
  return (
    <PublicStore>
      <main className="shop">
        <ShopHeader
          logo={banners.header}
          active={delivery ? "delivery" : undefined}
        />
        <nav className="crumbs" aria-label="Хлебные крошки">
          <Link href="/">Главная</Link>
          <span aria-current="page">{title}</span>
        </nav>
        <article className="deliveryInfo">
          <h1>{title}</h1>
          {children}
        </article>
      </main>
    </PublicStore>
  );
}
