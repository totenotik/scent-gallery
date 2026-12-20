import Link from "next/link";
import Image from "next/image";
import { Menu } from "lucide-react";
import { catalog } from "@/lib/store";
import { AccountLink } from "@/components/AccountLink";
import { ShopMenu } from "@/components/ShopMenu";
import { collections } from "@/components/Collections";
import { bases } from "@/components/Bases";

export function StaffHeader() {
  const logo = catalog().banners.header;
  const links = (
    <>
      <Link prefetch={false} href="/?catalog=1">
        Каталог
      </Link>
      <Link
        prefetch={false}
        className="staffQuick"
        href="/?catalog=1&view=list"
      >
        Быстрый заказ
      </Link>
      <Link prefetch={false} href="/candlescience">
        CandleScience
      </Link>
      <Link prefetch={false} href={bases.path}>
        {bases.name}
      </Link>
    </>
  );
  const groups = collections.slice(1).map(([key, title, href]) => (
    <Link key={key} href={href} prefetch={false}>
      {title}
    </Link>
  ));
  return (
    <header className="staffHeader">
      <ShopMenu className="staffMobile">
        <summary aria-label="Меню магазина">
          <Menu size={22} />
        </summary>
        <aside>
          {links}
          <b>Коллекции</b>
          {groups}
        </aside>
      </ShopMenu>
      <Link className="staffWord" href="/" prefetch={false}>
        {logo ? (
          <Image
            unoptimized
            src={"/media/" + logo + "?w=540"}
            alt="SCENTORY"
            width={180}
            height={60}
          />
        ) : (
          "SCENTORY"
        )}
      </Link>
      <nav aria-label="Магазин">
        {links}
        <ShopMenu>
          <summary>Коллекции</summary>
          <aside>{groups}</aside>
        </ShopMenu>
      </nav>
      <AccountLink />
    </header>
  );
}
