import { bases } from "./Bases";
import { BasketButton } from "./Basket";
import OilSearch from "./OilSearch";
import Link from "next/link";
import { UserRound } from "lucide-react";
import "@fontsource/manrope/600.css";
import "./storefront.css";
import Image from "next/image";
export function photo(id: string | undefined, alt: string, priority = false, banner = false) {
  // Only serve the high-resolution originals while these exact uploads are active.
  const home = id === "5bb1b0f3-122a-443c-9a8b-c660f3c2f428";
  const brand = id === "82db0491-4afc-4aea-811d-50f820f457bf";
  if (home || brand) {
    const file = home ? "/banners/home" : "/banners/brand";
    // The full-size upload stays available to high-density displays.
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        width={brand ? 1881 : 2172}
        height={brand ? 836 : 724}
        alt={alt}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        sizes="100vw"
        srcSet={home
          ? file + "-768.webp 768w, " + file + "-1440.webp 1440w, " + file + ".webp 2172w"
          : file + "-768.webp 768w, " + file + ".webp 1881w"}
        src={file + ".webp"}
      />
    );
  }
  return id ? (
    <Image
      unoptimized
      src={"/media/" + id + (banner ? "" : "?w=540")}
      width={2172}
      height={724}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "auto"}
      alt={alt}
    />
  ) : (
    alt
  );
}
import { collections } from "./Collections";
export function ShopHeader({
  logo,
  q = "",
  active,
}: {
  logo?: string;
  q?: string;
  active?: string;
}) {
  return (
    <div className="shop stickyNav">
      <header>
        <Link className="word" href="/">
          {photo(logo, "SCENTORY", true)}
        </Link>
        <nav>
          <details name="shop" className="catalogMenu">
            <summary className={active === "catalog" ? "current" : undefined}>
              Каталог
            </summary>
            <aside>
              {collections.map(([key, label, href]) => (
                <a key={key} href={href}>
                  {label}
                </a>
              ))}
            </aside>
          </details>
          <Link href={bases.path} className={active === bases.id ? "current" : undefined}>
            {bases.name}
          </Link>
          <details name="shop">
            <summary>Бренды</summary>
            <aside>
              <a href="/candlescience">CandleScience</a>
            </aside>
          </details>
          <details name="shop">
            <summary>Коллекции</summary>
            <aside>
              {collections.slice(1).map(([k, title, href]) => (
                <a key={k} href={k === "new" || k === "popular" ? href : "/candlescience" + href.slice(1)}>
                  {title}
                </a>
              ))}
            </aside>
          </details>
          <Link
            className={active === "delivery" ? "current" : undefined}
            href="/paydelivery"
          >
            Оплата и доставка
          </Link>
        </nav>
        <OilSearch key={q} initial={q} />
        <details name="shop">
          <summary aria-label="Профиль">
            <UserRound />
          </summary>
          <aside>Личный кабинет покупателя пока недоступен.</aside>
        </details>
        <BasketButton />
      </header>
    </div>
  );
}
