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
              <div className="footMessengers">
                <a
                  href={"https://t.me/" + contacts.telegram}
                  aria-label={`Написать в Telegram @${contacts.telegram}`}
                  title={`Telegram @${contacts.telegram}`}
                >
                  <svg width="38" height="38" viewBox="0 0 40 40" aria-hidden="true">
                    <circle cx="20" cy="20" r="20" fill="#229ED9" />
                    <path fill="#fff" d="M8.2 19.3c6.4-2.8 10.7-4.6 12.8-5.5 6.1-2.5 7.4-3 8.2-3 .8 0 1.2.6 1.1 1.5-.3 3.3-1.6 11.2-2.4 15.1-.4 1.9-1 2.5-2.4 1.9-1.9-.9-4.3-2.7-6.7-4.3-1.6-1-1.1-1.7-.2-2.6l6.5-6.2c.4-.5.1-.9-.5-.5l-9.2 6.1c-1.1.7-2 .7-3.1.4l-4.1-1.3c-1.5-.5-1.1-1.1 0-1.6Z" />
                  </svg>
                </a>
                <a
                  href={contacts.whatsapp}
                  aria-label={`Написать в WhatsApp ${contacts.phoneLabel}`}
                  title={`WhatsApp ${contacts.phoneLabel}`}
                >
                  <svg width="38" height="38" viewBox="0 0 40 40" aria-hidden="true">
                    <circle cx="20" cy="20" r="20" fill="#25D366" />
                    <path fill="none" stroke="#fff" strokeWidth="2.1" d="M10.5 25.5a11 11 0 1 1 4.1 4.1l-5.7 1.5Z" />
                    <path fill="#fff" d="M16.4 13.9c.4 0 .6.2.8.6l1.2 2.9c.2.4 0 .7-.2 1l-1 1.2c-.2.2-.2.4 0 .7a10.1 10.1 0 0 0 4.9 4.1c.3.1.5.1.7-.2l1.3-1.6c.2-.3.5-.3.9-.2l2.8 1.4c.4.2.5.4.4.8-.2 1.8-1.9 3-3.6 3-2.2 0-5.7-1.6-8.3-4.4-2-2.2-3.2-4.2-3.2-6.1 0-1.2.5-2.3 1.5-3 .4-.3 1.2-.2 1.8-.2Z" />
                  </svg>
                </a>
              </div>
              <SupportEmail
                icon={
                  <svg
                    width="22" height="22" viewBox="0 0 24 24"
                    fill="none" stroke="currentColor" strokeWidth="1.7"
                    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
                  >
                    <rect x="2" y="4.5" width="20" height="15" rx="3" />
                    <path d="m3 6 7.7 6.3a2 2 0 0 0 2.6 0L21 6" />
                  </svg>
                }
              />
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
