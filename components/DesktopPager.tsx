import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import "./pager.css";

type Destination = { href: string; title: string };

export function DesktopPager({
  kind, previous, next, children,
}: {
  kind: "article" | "product";
  previous: Destination;
  next: Destination;
  children: ReactNode;
}) {
  const article = kind === "article";
  return (
    <div className={`desktopPager ${kind}Pager`} role="group"
      aria-label={article ? "Листать статьи" : "Листать товары"}>
      <Link replace prefetch={false} href={previous.href} title={previous.title}
        aria-label={`${article ? "Предыдущая статья" : "Предыдущий товар"} — ${previous.title}`}>
        <ChevronLeft size={18} aria-hidden />
      </Link>
      <Link replace prefetch={false} href={next.href} title={next.title}
        aria-label={`${article ? "Следующая статья" : "Следующий товар"} — ${next.title}`}>
        {children}
        <ChevronRight size={18} aria-hidden />
      </Link>
    </div>
  );
}
