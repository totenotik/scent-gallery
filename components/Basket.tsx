"use client";
import {
  createContext,
  useContext,
  useRef,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import { Heart, Share2, Plus, Minus, X, Trash2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Checkout } from "./Checkout";

function ScentoryBasket({ size = 24 }: { size?: number }) {
  return (
    <svg
      aria-hidden
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d="M6 9 10 3M18 9 14 3M2 9h20M3 9l2.1 10a2.6 2.6 0 0 0 2.6 2h8.6a2.6 2.6 0 0 0 2.6-2L21 9" />
      <path
        d="M7 18.5C8.5 13.1 14.5 15.2 17 11.4 15.6 17 9.8 14.8 7 18.5Z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth=".65"
      />
    </svg>
  );
}
type Pack = {
  id: string;
  name: string;
  product: string;
  cover: string;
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
          (entry): entry is [string, number] =>
            typeof entry[1] === "number" &&
            Number.isSafeInteger(entry[1]) &&
            entry[1] > 0 &&
            entry[1] <= 9999,
        ),
      );
  } catch {}
  return {};
}
const favKey = "scentory.favorites.v1";
let savedMemory: string | undefined;
function favSnapshot() {
  try {
    return savedMemory ?? localStorage.getItem(favKey) ?? "{}";
  } catch {
    return savedMemory ?? "{}";
  }
}
function savedItems(raw: string): Record<string, string> {
  try {
    const x = JSON.parse(raw);
    if (x && typeof x === "object" && !Array.isArray(x)) return x;
  } catch {}
  return {};
}
function toggle(pack: Pack) {
  const next = savedItems(favSnapshot());
  if (next[pack.product] === pack.id) delete next[pack.product];
  else next[pack.product] = pack.id;
  const raw = JSON.stringify(next);
  try {
    localStorage.setItem(favKey, raw);
    savedMemory = undefined;
  } catch {
    savedMemory = raw;
  }
  window.dispatchEvent(new Event(key));
}
type Notice = { pack: Pack; text: string; kind: "cart" | "heart" | "share" };
const Context = createContext<{
  favorites: Pack[];
  showFavorites: () => void;
  find: (id: string) => Pack | undefined;
  open: () => void;
  notify: (notice: Notice) => void;
  change: (id: string, delta: number) => void;
  add: (id: string) => void;
  qty: Counts;
  total: number;
  sum: number;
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
  const [opened, setOpened] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const savedDialog = useRef<HTMLDialogElement>(null);
  const saved = savedItems(
    useSyncExternalStore(subscribe, favSnapshot, () => "{}"),
  );
  const favorites = packs.filter((p) => saved[p.product] === p.id);
  const showFavorites = () => savedDialog.current?.showModal();
  const find = (id: string) => packs.find((p) => p.id === id);
  const qty = counts(useSyncExternalStore(subscribe, snapshot, () => "{}"));
  const lines = packs.filter((p) => qty[p.id]);
  const total = lines.reduce((s, p) => s + qty[p.id], 0);
  const sum = lines.reduce((s, p) => s + qty[p.id] * p.price, 0);
  const limit = (id: string) => {
    const p = packs.find((v) => v.id === id);
    return p ? Math.min(9999, p.stock ?? 9999) : 0;
  };
  const [notice, notify] = useState<Notice>();
  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => notify(undefined), 3500);
    return () => window.clearTimeout(timeout);
  }, [notice]);
  const open = () => {
    notify(undefined);
    setOpened(true);
    dialog.current?.showModal();
  };
  const change = (id: string, delta: number) =>
    updateBasket(id, delta, limit(id));
  function add(id: string) {
    const pack = find(id);
    if (!pack || (qty[id] || 0) >= limit(id)) return;
    change(id, 1);
    notify({pack, kind:"cart", text:"В корзине · " + ((qty[id] || 0) + 1) + " уп."});
  }
  return (
    <Context.Provider
      value={{ favorites, showFavorites, find, open, qty, total, sum, limit, add, notify, change }}
    >
      {children}
      <div role="status" className="basketNotice">
        {notice && <div className="noticeBody" key={notice.pack.id + notice.text}>
          {notice.pack.cover && <Image unoptimized width={50} height={60} alt="" src={"/media/" + notice.pack.cover} />}
          <div><strong>{notice.pack.name}</strong>
            <small>{notice.text} · {notice.pack.mg / 1000} г</small>
          </div>
          {notice.kind !== "share" && <button aria-label={notice.kind === "cart" ? "Открыть корзину" : "Открыть избранное"}
            onClick={() => {notify(undefined); if(notice.kind==="cart") open(); else showFavorites()}}>
            {notice.kind==="cart" ? <ScentoryBasket/> : <Heart/>}
          </button>}
          <button aria-label="Закрыть уведомление" onClick={()=>notify(undefined)}><X size={18}/></button>
        </div>}
      </div>
      <dialog ref={savedDialog} className="storeBasket" aria-label="Избранное">
        <div className="basketTop">
          <h2>Избранное</h2>
          <button
            aria-label="Закрыть"
            onClick={() => savedDialog.current?.close()}
          >
            <X />
          </button>
        </div>
        {!favorites.length && (
          <p>Здесь появятся ароматы, которые вы отметите сердечком.</p>
        )}
        {favorites.map((p) => (
          <div key={p.id} className="basketLine">
            <Link
              href={"/oils/" + p.product + "?variant=" + p.id}
              onClick={() => savedDialog.current?.close()}
            >
              {p.name} · {p.mg / 1000} г
            </Link>
            <div>
              <strong>{rub(p.price)}</strong>
              <button
                aria-label="В корзину"
                disabled={(qty[p.id] || 0) >= limit(p.id)}
                onClick={() => {
                  savedDialog.current?.close();
                  add(p.id);
                }}
              >
                <ScentoryBasket />
              </button>
              <button
                aria-label="Убрать из избранного"
                onClick={() => toggle(p)}
              >
                <Trash2 />
              </button>
            </div>
          </div>
        ))}
      </dialog>
      <dialog
        ref={dialog}
        onClose={() => setOpened(false)}
        className="storeBasket orderDrawer"
        aria-label="Корзина"
      >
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
            <Checkout sum={sum} opened={opened} />
          </>
        )}
        <button className="basketBack" onClick={() => dialog.current?.close()}>
          Продолжить покупки
        </button>
      </dialog>
    </Context.Provider>
  );
}
function AnimatedSum({ sum }: { sum: number }) {
  const [amount, setAmount] = useState(sum);
  const current = useRef(sum);
  useEffect(() => {
    const from = current.current;
    if (from === sum) return;
    const start = performance.now();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = requestAnimationFrame(tick);
    function tick(now: number) {
      const t = reduced ? 1 : Math.min(1, Math.max(0, now - start) / 280);
      const step = sum % 100 || from % 100 ? 1 : 100;
      current.current = Math.round((sum + (from - sum) * (1 - t) ** 3) / step) * step;
      setAmount(current.current);
      if (t < 1) frame = requestAnimationFrame(tick);
    }
    return () => cancelAnimationFrame(frame);
  }, [sum]);
  return <strong>{rub(amount)}</strong>;
}

export function BasketButton() {
  const cart = useContext(Context);
  return cart ? (
    <div className="basketTools">
      <button
        type="button"
        className="savedIcon"
        aria-label={"Избранное · " + cart.favorites.length}
        onClick={cart.showFavorites}
      >
        <Heart />
        {cart.favorites.length > 0 && <span className="toolCount">{cart.favorites.length}</span>}
      </button>
      <button
        type="button"
        className="basketIcon"
        aria-label={"Корзина · " + cart.total + " шт. · " + rub(cart.sum)}
        onClick={cart.open}
      >
        <span className="toolGlyph">
          <ScentoryBasket />
          {cart.total > 0 && <span className="toolCount">{cart.total}</span>}
        </span>
        <span className="toolSum">
          Корзина
          <AnimatedSum sum={cart.sum} />
        </span>
      </button>
    </div>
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
  if (n > 0) return (
    <div className="packStepper" role="group" aria-label={"Количество · " + grams + " г " + (name || "")}>
      <button type="button" aria-label="Уменьшить количество" onClick={()=>cart.change(id,-1)}><Minus size={16}/></button>
      <output>{n}</output>
      <button type="button" aria-label="Увеличить количество" disabled={n>=limit} onClick={()=>cart.add(id)}><Plus size={16}/></button>
    </div>
  );
  const label = limit === 0 ? "Нет в наличии" : "В корзину";
  return (
    <button
      type="button"
      className={name ? "coverBasket" : "packBasket"}
      title={label}
      aria-label={label + " · " + grams + " г " + (name || "")}
      disabled={n >= limit}
      onClick={() => cart.add(id)}
    >
      <ScentoryBasket size={20} />
      <b>{label}</b>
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

export function Favorite({id, cover = false}: {id:string; cover?:boolean}) {
  const cart = useContext(Context);
  const pack = cart?.find(id);
  if (!cart || !pack) return null;
  const saved = cart.favorites.some(p=>p.id===id);
  const title = saved ? "Убрать из избранного" : "В избранное";
  return <button className={cover ? "favorite coverHeart" : "favorite"} type="button"
    title={title} aria-label={title+" · "+pack.name+" · "+pack.mg/1000+" г"} aria-pressed={saved}
    onClick={()=>{
      toggle(pack);
      cart.notify({pack,kind:"heart",text:saved?"Удалено из избранного":"В избранном"});
    }}>
    <Heart size={20}/>
  </button>
}

export function PackActions({ id, grams }: { id: string; grams: number }) {
  const cart = useContext(Context);
  const [status, message] = useState("");
  const pack = cart?.find(id);
  if (!cart || !pack) return null;
  async function share() {
    const bytes = id.replaceAll("-", "").match(/../g)!.map(x=>parseInt(x,16));
    const code = btoa(String.fromCharCode(...bytes)).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
    const link = location.origin + "/v/" + code;
    try {
      await navigator.clipboard.writeText(link);
      message("");
      cart?.notify({pack:pack!,kind:"share",text:"Ссылка скопирована"});
    } catch {
      message("Скопируйте ссылку вручную · " + link);
    }
  }
  return (
    <div className="packActions">
      <AddPack id={id} grams={grams} />
      <Favorite id={id}/>
      <button type="button" title="Поделиться" aria-label="Поделиться" onClick={share}>
        <Share2 size={20} />
      </button>
      {status && <span role="status">{status}</span>}
    </div>
  );
}
