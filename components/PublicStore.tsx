import { contacts } from "./ProductSchema";
import {policy} from "@/app/account/_points/data";
import {termsFor} from "./points";
import { SupportEmail } from "@/components/SupportEmail";
import Link from "next/link";
import { catalog } from "@/lib/store";
import { Basket } from "./Basket";
import "./public-store.css";

import { ShopHeader, photo } from "./ShopHeader";
// Keep the catalog available during database outages. The isolated deploy
// probe has a three-second deadline. Checkout still requires verified rules.
async function storefrontPolicy() {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      policy(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("Policy timeout")), 1200);
      }),
    ]);
  } catch {
    console.error("Ставки бонусной программы недоступны");
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function PublicStore({
  children,
  active,
  privatePage = false,
  staff = false,
  q,
}: {
  children: React.ReactNode;
  privatePage?: boolean;
  staff?: boolean;
  active?: string;
  q?: string;
}) {
  const [data,config] = await Promise.all([catalog(),storefrontPolicy()]);
  const packs = data.products
    .filter((p) => p.visible)
    .flatMap((p) =>
      p.variants.map((v) => ({
        id: v.variant_id, ...(config ? termsFor(config.rules,p,v) : {rate:0,old:0}), rule:config?.version ?? "",
        name: p.name,
        cover: p.cover,
        product: p.product_id,
        material: p.sections.includes("bases-additives") || undefined,
        price: v.price,
        mg: v.mg, ml: v.ml,
        stock: v.stock,
      })),
    );
  return (
    <Basket packs={packs} mapKey={process.env.CDEK_ENABLED === "true" ? process.env.YANDEX_MAPS_BROWSER_KEY : undefined}>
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
                +7 (909) 101-97-06
              </a>
              <p>WhatsApp · Telegram · MAX</p>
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
