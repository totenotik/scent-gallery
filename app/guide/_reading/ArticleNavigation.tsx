import Image from "next/image";
import Link from "next/link";
import { DesktopPager } from "@/components/DesktopPager";
import { stories } from "./stories";

// The featured article is last in stories, so it links back to the first teaser.
const articles = Object.values(stories);

function ArticlePager({ path }: { path: string }) {
  const count = articles.length;
  const index = articles.findIndex((entry) => entry.path === path);
  if (index < 0 || count < 2) return null;

  const previous = articles[(index + count - 1) % count];
  const next = articles[(index + 1) % count];
  return (
    <DesktopPager
      kind="article"
      previous={{ href: previous.path, title: previous.h1 }}
      next={{ href: next.path, title: next.h1 }}
    >
      <Image src={next.cover} alt="" width={34} height={42} loading="lazy" fetchPriority="low" />
    </DesktopPager>
  );
}

export function ArticleNavigation({ path, crumb }: { path: string; crumb: string }) {
  return (
    <div className="articleNavigation">
      <nav className="crumbs articleCrumbs" aria-label="Хлебные крошки">
        <Link href="/">Главная</Link>
        <Link href="/guide">Гид по ароматам</Link>
        <span aria-current="page">{crumb}</span>
      </nav>
      <ArticlePager path={path} />
    </div>
  );
}
