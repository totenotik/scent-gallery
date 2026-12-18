import { connection } from "next/server";
import Link from "next/link";

import { PublicStore } from "./PublicStore";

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

  return (
    <PublicStore active={delivery ? "delivery" : undefined}>
      <main className="shop">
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
