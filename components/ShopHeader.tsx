import { catalog } from "@/lib/store";
import { groupedHit } from "./searchHit";
import { winterId } from "./ScentSeasons";
import {AccountLink} from "./AccountLink";
import { ShopMenu } from "./ShopMenu";
import { bases } from "./Bases";
import { BasketButton } from "./Basket";
import { SearchMenu } from "./SearchMenu";
import Link from "next/link";
import { ChevronDown, Menu, Droplets, Layers, Leaf, Flame, Snowflake, Sun, Flower2, Sparkles, Grid2X2, FlaskConical, Truck, List, Tags } from "lucide-react";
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
const symbols = { all: Droplets, new: Sparkles, popular: Flame, winter: Snowflake, spring: Flower2, summer: Sun, autumn: Leaf };
function CollectionIcon({ id }: { id: keyof typeof symbols }) {
  const Icon = symbols[id];
  return <Icon aria-hidden />;
}
export function ShopHeader({
  logo,
  q = "",
  active,
}: {
  logo?: string;
  q?: string;
  active?: string;
}) {
  const { products, sections } = catalog();
  const winter = winterId(sections);
  const visible = products.filter(p => p.visible);
  const hits = visible.length <= 24 ? visible.map(p => groupedHit(p, winter)) : undefined;
  return (
    <div className="shop stickyNav">
      <header>
        <Link className="word" href="/">
          {photo(logo, "SCENTORY", true)}
        </Link>
        <nav>
          <ShopMenu className="catalogMenu">
            <summary className={active === "catalog" ? "current" : undefined}>
              <Menu className="mobileText"/><span>Каталог</span><ChevronDown className="navCaret" aria-hidden />
            </summary>
            <aside>
              <Link className="mobileCatalog" prefetch={false} href="/?catalog=1"><Grid2X2 aria-hidden />Все товары</Link>
              <Link prefetch={false} className="mobileCatalog" href="/?catalog=1&view=list"><List aria-hidden />Быстрый заказ</Link>
              <Link prefetch={false} href="/?catalog=1&category=oils"><Droplets aria-hidden />Ароматические масла</Link>
              <a href={bases.path}><FlaskConical aria-hidden />{bases.name}</a>
              <details name="catalog-section">
                <summary><Tags aria-hidden />Бренды</summary>
                <a href="/candlescience"><Flame aria-hidden />CandleScience</a>
              </details>
              <details name="catalog-section">
                <summary><Layers aria-hidden />Коллекции</summary>
                {collections.map(([key, label, href]) => (
                  <a key={key} href={href}><CollectionIcon id={key}/>{label}</a>
                ))}
              </details>
              <a href="/paydelivery"><Truck aria-hidden />Оплата и доставка</a>
            </aside>
          </ShopMenu>
          <Link prefetch={false} className="quickOrder" href="/?catalog=1&view=list" title="Все товары списком">Быстрый заказ</Link>
          <ShopMenu>
            <summary>Бренды<ChevronDown className="navCaret" aria-hidden /></summary>
            <aside>
              <a href="/candlescience"><Flame aria-hidden />CandleScience</a>
            </aside>
          </ShopMenu>
          <ShopMenu>
            <summary>Коллекции<ChevronDown className="navCaret" aria-hidden /></summary>
            <aside>
              {collections.slice(1).map(([k, title, href]) => (
                <a key={k} href={k === "new" || k === "popular" ? href : "/candlescience" + href.slice(1)}>
                  <CollectionIcon id={k}/>{title}
                </a>
              ))}
            </aside>
          </ShopMenu>
          <Link href={bases.path} className={active === bases.id ? "current" : undefined}>
            {bases.name}
          </Link>
        </nav>
        <SearchMenu key={q} initial={q} hits={hits} />
        <AccountLink/>
        <BasketButton />
      </header>
    </div>
  );
}
