"use client";
import { createContext, useContext, useRef, useSyncExternalStore } from "react";
import { ShoppingCart, Plus, Minus, X, Trash2 } from "lucide-react";
import Link from "next/link";

type Pack = {
  id: string;
  name: string;
  product: string;
  price: number;
  mg: number;
  stock: number | null;
};
type Counts = Record<string, number>;
const key = "scentory.basket.v1";
let memory: string | undefined;
const snapshot = () => {
  try {
    return memory ?? localStorage.getItem(key) ?? "{}";
  } catch {
    return memory ?? "{}";
  }
};
function subscribe(fn: () => void) {
  window.addEventListener("storage", fn);
  window.addEventListener(key, fn);
  return () => {
    window.removeEventListener("storage", fn);
    window.removeEventListener(key, fn);
  };
}
function counts(raw: string): Counts {
  try {
    const x = JSON.parse(raw);
    if (x && typeof x === "object" && !Array.isArray(x))
      return Object.fromEntries(
        Object.entries(x).filter(
          (entry): entry is [string,number] =>
            typeof entry[1] === "number" &&
            Number.isSafeInteger(entry[1]) &&
            entry[1] > 0 &&
            entry[1] <= 9999,
        ),
      );
  } catch {}
  return {};
}
const Context = createContext<{
  open: () => void;
  add: (id: string) => void;
  qty: Counts;
  total: number;
  limit: (id: string) => number;
} | null>(null);
const rub = (price: number) => (price / 100).toLocaleString("ru-RU") + " ₽";
export function Basket({
  packs,
  children,
}: {
  packs: Pack[];
  children: React.ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const qty = counts(useSyncExternalStore(subscribe, snapshot, () => "{}"));
  const lines = packs.filter((p) => qty[p.id]);
  const total = lines.reduce((s, p) => s + qty[p.id], 0);
  const sum = lines.reduce((s, p) => s + qty[p.id] * p.price, 0);
  const limit = (id: string) => {
    const p = packs.find((v) => v.id === id);
    return p ? Math.min(9999, p.stock ?? 9999) : 0;
  };
  const open = () => dialog.current?.showModal();
  const change=(id:string,delta:number)=>updateBasket(id,delta,limit(id));
  function add(id: string) {
    change(id, 1);
    open();
  }
  return (
    <Context.Provider value={{ open, qty, total, limit, add }}>
      {children}
      <dialog ref={dialog} className="storeBasket" aria-label="Корзина">
        <div className="basketTop">
          <h2>Корзина</h2>
          <button aria-label="Закрыть" onClick={() => dialog.current?.close()}>
            <X />
          </button>
        </div>
        {!total && <p>Корзина пока пуста</p>}
        {lines.map((p) => (
          <div className="basketLine" key={p.id}>
            <Link
              href={"/oils/" + p.product + "?variant=" + p.id}
              onClick={() => dialog.current?.close()}
            >
              {p.name} · {p.mg / 1000} г
            </Link>
            <div>
              <button
                aria-label="Уменьшить количество"
                onClick={() => change(p.id, -1)}
              >
                <Minus />
              </button>
              {qty[p.id]}
              <button
                aria-label="Увеличить количество"
                disabled={qty[p.id] >= limit(p.id)}
                onClick={() => change(p.id, 1)}
              >
                <Plus />
              </button>
              <strong>{rub(qty[p.id] * p.price)}</strong>
              <button aria-label="Удалить" onClick={() => change(p.id, 0)}>
                <Trash2 />
              </button>
            </div>
            {qty[p.id] > limit(p.id) && <p>Недостаточно товара в наличии</p>}
          </div>
        ))}
        {total > 0 && (
          <>
            <h3 aria-live="polite">Итого {rub(sum)}</h3>
            {sum < 120000 && (
              <p>
                Минимальный заказ 1 200 ₽. До минимума ещё {rub(120000 - sum)}.
              </p>
            )}
            <p>
              Оформление на сайте пока недоступно. Уточнить наличие можно по
              телефону <a href="tel:+79091019706">+7 (909) 101-97-06</a>.
            </p>
          </>
        )}
        <button className="basketBack" onClick={() => dialog.current?.close()}>
          Продолжить покупки
        </button>
      </dialog>
    </Context.Provider>
  );
}
export function BasketButton() {
  const cart = useContext(Context);
  return cart ? (
    <button
      type="button"
      className="basketIcon"
      aria-label="Корзина"
      onClick={cart.open}
    >
      <ShoppingCart />
      {cart.total > 0 && <span>{cart.total}</span>}
    </button>
  ) : null;
}
export function AddPack({
  id,
  grams,
  name,
}: {
  id: string;
  grams: number;
  name?: string;
}) {
  const cart = useContext(Context);
  if (!cart) return null;
  const n = cart.qty[id] || 0,
    limit = cart.limit(id);
  const label =
    limit === 0
      ? "Нет в наличии"
      : n >= limit
        ? "Открыть корзину"
        : "Добавить в корзину";
  return (
    <button
      type="button"
      className={name ? "coverBasket" : "packBasket"}
      title={label}
      aria-label={label + " · " + grams + " г " + (name || "")}
      disabled={!limit}
      onClick={() => (n >= limit ? cart.open() : cart.add(id))}
    >
      <ShoppingCart size={20} />
      {name ? n > 0 && <span>{n}</span> : label}
    </button>
  );
}

  function updateBasket(id: string, delta: number, max: number) {
    const next = counts(snapshot());
    const n = delta === 0 ? 0 : Math.min(max, (next[id] || 0) + delta);
    if (n > 0) next[id] = n;
    else delete next[id];
    const raw = JSON.stringify(next);
    try {
      localStorage.setItem(key, raw);
      memory = undefined;
    } catch {
      memory = raw;
    }
    window.dispatchEvent(new Event(key));
  }
