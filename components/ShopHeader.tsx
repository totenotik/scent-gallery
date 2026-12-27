import { BookOpen } from "lucide-react";
import { catalog } from "@/lib/store";
import { groupedHit } from "./searchHit";
import { winterId } from "./ScentSeasons";
import { ShopMenu } from "./ShopMenu";
import { bases } from "./Bases";
import { BasketButton } from "./Basket";
import { SearchMenu } from "./SearchMenu";
import Link from "next/link";
import { ChevronDown, Menu, Droplets, Layers, Flame, Grid2X2, FlaskConical, Truck, Tags, ChevronRight } from "lucide-react";
import "./storefront.css";
import Image from "next/image";
export function photo(id: string | undefined, alt: string, priority = false, kind: "banner" | "logo" | "cover" = "cover") {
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
        sizes={home ? "(min-width: 1280px) 1200px, 94vw" : "100vw"}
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
      src={"/media/" + id + (kind === "banner" ? "" : kind === "logo" ? "?w=324" : "?w=540")}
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
function QuickOrder({ mobile = false }: { mobile?: boolean }) {
  return (
    <Link prefetch={false} className={mobile ? "quickMobile" : "quickDesktop"}
      href="/?catalog=1&view=list" title="Быстрый заказ" aria-label="Быстрый заказ">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M3 5h11M3 10h7M3 15h5M18 5l-7 10h5l-1 6 7-10h-5z"/>
      </svg>
      {mobile && <span>Быстрый заказ</span>}
    </Link>
  );
}

function OilSections({ group }: { group: string }) {
  return <>
    <Link prefetch={false} href="/?catalog=1&category=oils"><Droplets aria-hidden />Все ароматические масла</Link>
    <OilGroups group={group} />
  </>;
}

function OilGroups({ group }: { group: string }) {
  return <>
    <details name={group}>
      <summary><Tags aria-hidden />Бренды<ChevronRight className="sideArrow" aria-hidden /></summary>
      <div className="oilFlyout">
        <a href="/candlescience"><Flame aria-hidden />CandleScience</a>
      </div>
    </details>
    <details name={group}>
      <summary><Layers aria-hidden />Коллекции<ChevronRight className="sideArrow" aria-hidden /></summary>
      <div className="oilFlyout"><CollectionLinks /></div>
    </details>
  </>;
}

export function ShopHeader({
  logo,
  q = "",
  staff,
  active,
}: {
  logo?: string;
  q?: string;
  staff?: boolean;
  active?: string;
}) {
  const { products, sections } = catalog();
  const winter = winterId(sections);
  const visible = products.filter(p => p.visible);
  const hits = visible.length <= 24 ? visible.map(p => groupedHit(p, winter)) : undefined;
  return (
    <div className="shop stickyNav">
      <header className={staff ? "staffHeader" : undefined}>
        <Link prefetch={false} data-logo-hint="СЭ́НТОРИ" className="word" href="/">
          {photo(logo, "SCENTORY", true, "logo")}
        </Link>
        <nav>
          <ShopMenu className="catalogMenu">
            <summary className={active === "catalog" ? "current" : undefined}>
              <Menu className="mobileText"/><span>Каталог</span><ChevronDown className="navCaret" aria-hidden />
            </summary>
            <aside>
              <Link prefetch={false} href="/?catalog=1"><Grid2X2 aria-hidden />Все товары</Link>
              <Link prefetch={false} className="desktopOils" href="/?catalog=1&category=oils"><Droplets aria-hidden />Ароматические масла</Link>
              <div className="desktopOils">
                <OilGroups group="catalog-oils" />
              </div>
              <details className="mobileCatalog">
                <summary><Droplets aria-hidden />Ароматические масла</summary>
                <OilSections group="mobile-oils" />
              </details>
              <a href={bases.path}><FlaskConical aria-hidden />{bases.name}</a>
              <Link prefetch={false} href="/guide"><BookOpen aria-hidden />Гид по ароматам</Link>
              <a href="/paydelivery"><Truck aria-hidden />Оплата и доставка</a>
            </aside>
          </ShopMenu>
          <ShopMenu className="oilMenu">
            <summary className={active === "oils" ? "current" : undefined}>
              Ароматические масла<ChevronDown className="navCaret" aria-hidden />
            </summary>
            <aside><OilSections group="desktop-oils" /></aside>
          </ShopMenu>
          <Link href={bases.path} className={active === bases.id ? "current" : undefined}>
            {bases.name}
          </Link>
          <Link prefetch={false} href="/guide" className={active === "guide" ? "current" : undefined}>Гид по ароматам</Link>
        </nav>
        <QuickOrder />
        <SearchMenu key={q} initial={q} hits={hits} />
        <BasketButton quickOrder={<QuickOrder mobile />} />
      </header>
    </div>
  );
}

function CollectionLinks() {
  return <>
    <a href="/candlescience?collections=1"><Layers aria-hidden />Все коллекции</a>
    {collections.map(([key, title, href]) => (
      <a key={key} href={"/candlescience" + href.slice(1)}>
        <Image unoptimized width={24} height={24} alt="" className="oilThumb"
          src={`/collections/${key}${["spring", "summer", "autumn"].includes(key) ? "-mini" : ""}.webp`} />{title}
      </a>
    ))}
  </>;
}
