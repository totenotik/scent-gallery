import Link from "next/link";
import { catalog } from "@/lib/store";
import { Basket } from "./Basket";
import "./public-store.css";

import { ShopHeader } from "./ShopHeader";
export async function PublicStore({
  children,
  active,
  q,
}: {
  children: React.ReactNode;
  active?: string;
  q?: string;
}) {
  const data = await catalog();
  const packs = data.products
    .filter((p) => p.visible)
    .flatMap((p) =>
      p.variants.map((v) => ({
        id: v.variant_id,
        name: p.name,
        product: p.product_id,
        price: v.price,
        mg: v.mg,
        stock: v.stock,
      })),
    );
  return (
    <Basket packs={packs}>
      <ShopHeader logo={data.banners.header} active={active} q={q} />
      {children}
      <footer className="storeFoot">
        <div className="footInside">
          <div className="footGrid">
            <div>
              <Link href="/" className="footWord">
                SCENTORY
              </Link>
              <p>
                Производитель отдушек
                <br />и ароматических масел
              </p>
              <p>г. Пермь, ул. Солдатова, 26А</p>
            </div>
            <div>
              <h2>Покупателям</h2>
              <Link href="/paydelivery">Оплата и доставка</Link>
              <Link href="/helpreturn">Условия возврата</Link>
              <Link href="/privacy">Политика конфиденциальности</Link>
            </div>
            <div>
              <h2>Связаться с нами</h2>
              <a className="footNumber" href="tel:+79091019706">
                +7 (909) 101-97-06
              </a>
              <p>WhatsApp · Telegram · MAX</p>
              <a href="mailto:souwers.ru@yandex.ru">souwers.ru@yandex.ru</a>
            </div>
          </div>
          <div className="footFine">
            <p>
              ИП Калинин Константин Вадимович
              <br />
              ИНН 590418844770
            </p>
            <p>
              © 2023–2026 scentory.ru. Все права защищены.
              <br />
              Использование материалов допускается только с согласия
              правообладателей. Полное или частичное копирование сайта без
              разрешения запрещено и преследуется по закону.
            </p>
          </div>
        </div>
      </footer>
    </Basket>
  );
}
