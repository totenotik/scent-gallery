import { contacts } from "./ProductSchema";
import { storePacks } from "./storePacks";
import type { Product } from "@/lib/catalog";
import { SupportEmail } from "@/components/SupportEmail";
import Link from "next/link";
import { catalog } from "@/app/storefrontCatalog";
import { Basket } from "./Basket";
import "./public-store.css";

import { ShopHeader, photo } from "./ShopHeader";
export async function PublicStore({
  children,
  detail,
  active,
  privatePage = false,
  staff = false,
  q,
}: {
  children: React.ReactNode;
  detail?: Product;
  privatePage?: boolean;
  staff?: boolean;
  active?: string;
  q?: string;
}) {
  const data = catalog();
  const groups = detail ? await storePacks([detail]) : [];
  return (
    <Basket groups={groups} mapKey={process.env.CDEK_ENABLED === "true" ? process.env.YANDEX_MAPS_BROWSER_KEY : undefined}>
      {!privatePage && !staff && <noscript><div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="https://mc.yandex.ru/watch/115225822" style={{position:"absolute",left:"-9999px"}} alt="" />
      </div></noscript>}
      <ShopHeader staff={staff} logo={data.banners.header} active={active} q={q} />
      {children}
      {!staff && <footer className="storeFoot">
        <div className="footInside">
          <div className="footGrid">
            <div>
              <Link href="/" data-logo-hint="СЭ́НТОРИ" className="footWord">
                {photo(data.banners.header, "SCENTORY", false, "logo")}
              </Link>
              <p>Поставщик ароматических масел</p>
              <p>г. {contacts.city}, {contacts.street}</p>
            </div>
            <div>
              <h2>Покупателям</h2>
              <Link href="/guide" prefetch={false}>Гид по ароматам</Link>
              <Link href="/paydelivery">Оплата и доставка</Link>
              <Link href="/helpreturn">Условия возврата</Link>
              <Link href="/privacy">Политика конфиденциальности</Link>
            </div>
            <div>
              <h2>Связаться с нами</h2>
              <a className="footNumber" href={"tel:" + contacts.telephone}>
                {contacts.phoneLabel}
              </a>
              <p>
                <a href={contacts.whatsapp}>WhatsApp</a> · MAX
              </p>
              <a href={"https://t.me/" + contacts.telegram}>
                Telegram @{contacts.telegram}
              </a>
              <SupportEmail />
            </div>
          </div>
          <div className="footFine">
            <p>
              ИП Калинин Константин Вадимович
              <br />
              ИНН 590418844770
            </p>
            <p>
              © 2026 scentory.ru
              <br />
              Использование материалов допускается только с согласия
              правообладателей. Полное или частичное копирование сайта без
              разрешения запрещено и преследуется по закону.
            </p>
          </div>
        </div>
      </footer>}
    </Basket>
  );
}
