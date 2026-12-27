"use client";
import { useSelection, type Choice, type Pack } from "./useSelection";
import type { PackGroup } from "./storePacks";
import { RewardHint, explanation } from "./RewardHint";
import { packLabel } from "./packLabel";
import { PackSelect } from "./PackSelect";
import {AccountLink} from "./AccountLink";
import {
  createContext,
  useContext,
  useRef,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import { ChevronDown, Heart, Share2, Plus, Minus, X, Trash2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import dynamic from "next/dynamic";
// Only used after checkout. The checkout chunk also includes this module.
const Channels = dynamic(() => import("./Channels"), { ssr: false });
const Checkout = dynamic(() => import("./Checkout").then(module => module.Checkout), {
  ssr: false,
  loading: () => <p role="status">Загружаем форму…</p>
});

function RewardAmount({amount}:{amount:number}) {
  return <span className="rewardAmount">≈{amount}
    <span aria-label="сэ́нтриков" role="img"/>
  </span>;
}

function EmptyDrawer({ saved = false }: { saved?: boolean }) {
  return (
    <div className="emptyDrawer">
      <span aria-hidden>{saved ? <Heart /> : <ScentoryBasket />}</span>
      <strong>{saved ? "В избранном пока нет товаров." : "Корзина пока пуста"}</strong>
      <Link href="/?catalog=1" prefetch={false}
        onClick={e => e.currentTarget.closest("dialog")?.close()}>
        Перейти в каталог
      </Link>
    </div>
  );
}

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
function option(choice: Choice): Pack {
  return {...choice, rate: 0, old: 0, rule: ""};
}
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
  writeFavorites(next);
}
function writeFavorites(next: Record<string,string>) {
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
  add: (pack: Pack, amount?: number) => void;
  remember: (pack: Pack) => void;
  qty: Counts;
  total: number;
  sum: number;
  limit: (id: string) => number;
} | null>(null);
const minimumOrder = 120000;
const rub = (price: number) => (price / 100).toLocaleString("ru-RU") + " ₽";
export function Basket({
  mapKey,
  groups,
  children,
}: {
  groups: PackGroup[];
  mapKey?: string;
  children: React.ReactNode;
}) {
  const [receipt,received]=useState<{number:string;account:boolean}>();
  const [started, start] = useState(false);
  const [opened, setOpened] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const [savedOpen, setSavedOpen] = useState(false);
  const savedDialog = useRef<HTMLDialogElement>(null);
  const saved = savedItems(
    useSyncExternalStore(subscribe, favSnapshot, () => "{}"),
  );
  const raw = useSyncExternalStore(subscribe, snapshot, () => "{}");
  const qty = counts(raw);
  const selection = useSelection([...Object.keys(qty), ...Object.values(saved)], groups);
  const {packs, pending, remember} = selection;
  const loading = pending && (selection.error
    ? <p role="alert">Не удалось загрузить товары. <button onClick={selection.retry}>Повторить</button></p>
    : <p role="status">Загружаем товары…</p>);
  const favorites = packs.filter((p) => saved[p.product] === p.id);
  const [wanted, setWanted] = useState<Counts>({});
  const [feedback, report] = useState("");
  const showFavorites = () => {
    report("");
    setSavedOpen(true);
    savedDialog.current?.showModal();
  };
  const find = (id: string) => packs.find((p) => p.id === id);
  const [pendingClear, scheduleClear] = useState<{raw: string; until: number}>();
  const [seconds, countdown] = useState(3);
  const clearing = !!pendingClear && opened && pendingClear.raw === raw;
  useEffect(() => {
    if (!pendingClear) return;
    if (!clearing) {
      const cancel = setTimeout(() => scheduleClear(undefined), 0);
      return () => clearTimeout(cancel);
    }
    const timer = window.setInterval(() => {
      const left = Math.ceil((pendingClear.until - Date.now()) / 1000);
      if (left > 0) return countdown(left);
      window.clearInterval(timer);
      if (dialog.current?.open && snapshot() === pendingClear.raw) {
        writeBasket({});
        report("");
      }
      scheduleClear(undefined);
    }, 100);
    return () => window.clearInterval(timer);
  }, [clearing, pendingClear]);
  const lines = packs.filter((p) => qty[p.id]);
  const total = lines.reduce((s, p) => s + qty[p.id], 0);
  const sum = lines.reduce((s, p) => s + qty[p.id] * p.price, 0);
  const limit = (id: string) => {
    const p = packs.find((v) => v.id === id);
    return p ? Math.min(9999, p.stock ?? 9999) : 0;
  };
  const [notices, setNotices] = useState<(Notice & { seq: number })[]>([]);
  const serial = useRef(0);
  function notify(item: Notice) {
    const seq = ++serial.current;
    setNotices(old => [...old.filter(n=>n.pack.id!==item.pack.id || n.kind!==item.kind), {...item,seq}].slice(-4));
  }
  const open = () => {
    received(undefined);
    setNotices([]);
    report("");
    savedDialog.current?.close();
    start(true);
    setOpened(true);
    dialog.current?.showModal();
  };
  function addSaved(items: Pack[]) {
    const next = counts(snapshot());
    for (const p of items) {
      const n = (next[p.id]||0) + (wanted[p.id]||1);
      if (n > limit(p.id)) {
        report("Недостаточно товара · " + p.name + " · " + packLabel(p));
        return;
      }
      next[p.id] = n;
    }
    writeBasket(next);
    if (items.length > 1) open();
    else {
      const pack = items[0];
      report("Добавлено · " + pack.name + " · " + packLabel(pack));
      notify({pack,kind:"cart",text:"В корзине · " + next[pack.id] + " уп."});
    }
  }
  function switchPack(from: Pack, to: Pack, favorite: boolean) {
    report("");
    if(from.id === to.id) return;
    if(favorite) {
      setWanted({...wanted,[to.id]:Math.min(wanted[from.id]||1,limit(to.id))});
      writeFavorites({...savedItems(favSnapshot()),[from.product]:to.id});
    } else {
      const next = counts(snapshot());
      const amount = (next[to.id]||0) + (next[from.id]||0);
      if(!amount || amount>limit(to.id)) return;
      delete next[from.id];
      next[to.id] = amount;
      writeBasket(next);
    }
  }
  async function copyList(items: Pack[], amounts: Counts) {
    const encoded = items.map(p=>p.id+"~"+(amounts[p.id]||1)).join(",");
    const link = location.origin + "/selection?items=" + encoded;
    try {
      await navigator.clipboard.writeText(link);
      report("Ссылка скопирована");
    } catch { report(link); }
  }
  function renderLine(p: Pack, favorite = false) {
    const n = favorite ? wanted[p.id] || 1 : qty[p.id];
    const max = limit(p.id);
    const options = packs.filter(x=>x.product===p.product);
    const blocked = (v: Pack) => p.id!==v.id && (!limit(v.id) || (!favorite && (qty[v.id]||0)+n>limit(v.id)));
    const step = (delta: number) => {
      report("");
      if (favorite) setWanted({...wanted,[p.id]:n+delta});
      else change(p.id,delta);
    };
    return <article className="shopLine" key={favorite ? p.product : p.id}>
      <Link className="lineProduct" href={"/oils/"+p.product+"?variant="+p.id}
        onClick={()=>(favorite ? savedDialog : dialog).current?.close()}>
        {p.cover && <Image unoptimized width={68} height={85} src={"/media/"+p.cover+"?w=144"} alt=""/>}
        <b>{p.name}</b>
      </Link>
      <div className="lineTotals">
        {favorite || opened ? <AnimatedSum sum={p.price*n} /> : <strong>{rub(p.price*n)}</strong>}
      </div>
      <button title="Удалить товар" className="lineRemove" aria-label={"Удалить · "+p.name} onClick={()=>{
        report("");
        if (favorite) { toggle(p); setWanted({...wanted,[p.id]:1}); }
        else change(p.id,0);
      }}><X/></button>
      <div className="lineOptions">
        <div className="lineWeights" role="group" aria-label={"Фасовка · "+p.name}>
          {!p.material && options.length > 5 ? <PackSelect rows={options} value={p.id} identify={v=>v.id}
            label={"Фасовка и цена · "+p.name} disabled={blocked} onPick={v=>switchPack(p,v,favorite)} /> : options.map(v=>
            <button key={v.id} aria-pressed={p.id===v.id}
              disabled={blocked(v)}
              onClick={()=>switchPack(p,v,favorite)}>{packLabel(v)}</button>)}
        </div>
        <div className="lineActions">
          <div className="lineQuantity">
            <button title="Уменьшить количество" aria-label="Уменьшить количество" disabled={n<=1} onClick={()=>step(-1)}><Minus/></button>
            <output>{n}</output>
            <button title="Увеличить количество" aria-label="Увеличить количество" disabled={n>=max} onClick={()=>step(1)}><Plus/></button>
          </div>
          {favorite ? <button className="lineBuy" title="Добавить в корзину" aria-label="Добавить в корзину" disabled={!max || n+(qty[p.id]||0)>max} onClick={()=>addSaved([p])}><ScentoryBasket/></button>
          : p.rate>0 && <small className="lineReward"><RewardHint value={"≈"+Math.ceil(p.price*n*p.rate/1000000)} /></small>}
        </div>
      </div>
      {n>max && <small>Недостаточно товара в наличии</small>}
    </article>
  }
  const change = (id: string, delta: number) =>
    updateBasket(id, delta, limit(id));
  function add(pack: Pack, amount = 1) {
    const {id} = pack;
    const max = Math.min(9999, pack.stock ?? 9999);
    if (amount < 1 || (qty[id] || 0) + amount > max) return;
    if (!find(id)) remember(pack);
    updateBasket(id, amount, max);
    notify({pack, kind:"cart", text:"В корзине · " + ((qty[id] || 0) + amount) + " уп."});
  }
  return (
    <Context.Provider
      value={{ favorites, showFavorites, find, open, qty, total, sum, limit, add, notify, change, remember }}
    >
      {children}
      <div role="status" className="basketNotice">
        {notices.map(notice=><Toast key={notice.seq} notice={notice}
          dismiss={()=>setNotices(old=>old.filter(n=>n.seq!==notice.seq))}
          action={notice.kind==="cart"?open:showFavorites}/>)}
      </div>
      <dialog ref={savedDialog} onClose={()=>setSavedOpen(false)} className="storeBasket orderDrawer savedDrawer" aria-label="Избранное">
        {savedOpen && <>
        <div className="basketTop">
          <h2>Избранное</h2>
          {!pending && !!favorites.length && <button title="Поделиться избранным" aria-label="Поделиться избранным" onClick={()=>copyList(favorites,wanted)}><Share2/></button>}
          <div className="basketTools"><CartButton drawer total={total} sum={sum} open={open}/></div>
          <button title="Закрыть" aria-label="Закрыть" onClick={()=>savedDialog.current?.close()}><X/></button>
        </div>
        {feedback && <div role="status" className="drawerMessage">{feedback}</div>}
        {loading || (favorites.length ? <>
          {favorites.map(p=>renderLine(p,true))}
          <div className="drawerButtons">
            <button onClick={()=>addSaved(favorites)}>Все товары в корзину</button>
            <button onClick={()=>{writeFavorites({});setWanted({});report("");}}>Очистить избранное</button>
          </div>
        </> : <EmptyDrawer saved />)}
        </>}
      </dialog>
      <dialog ref={dialog} onClose={()=>{scheduleClear(undefined);setOpened(false)}} className="storeBasket orderDrawer" aria-label="Корзина">
        <div className="basketTop">
          <h2>Оформление заказа</h2>
          {!pending && !!total && <button className="shareCart" title="Поделиться корзиной" aria-label="Поделиться корзиной" onClick={()=>copyList(lines,qty)}><Share2/></button>}
          <button title="Закрыть" aria-label="Закрыть" onClick={()=>dialog.current?.close()}><X/></button>
        </div>
        {feedback && <div role="status" className="drawerMessage">{feedback}</div>}
        {loading || (receipt?<section className="orderGoal"><h3>Заявка №{receipt.number} принята</h3><p>Менеджер проверит наличие и свяжется с вами. Сейчас оплачивать не нужно.</p><Channels mode="receipt" open={opened}/>{receipt.account&&<Link href="/account?tab=orders">Мои заказы →</Link>}</section>:!total&&<EmptyDrawer />)}
        {!pending && lines.map(p=>renderLine(p))}
        {!pending && !!total && <div className="drawerButtons">
          {clearing ? <button type="button" className="undoClear" onClick={()=>scheduleClear(undefined)}>
            <span role="status">Удаление через {seconds} с</span> · <b>Отменить</b>
          </button> : <button type="button" onClick={()=>{
            countdown(3);
            scheduleClear({raw, until:Date.now()+3000});
          }}><Trash2/>Очистить корзину</button>}
        </div>}
        {!pending && total > 0 && (
          <>
            <h3 className="basketSum" aria-live="polite">Сумма: {opened ? <AnimatedSum sum={sum} /> : rub(sum)}</h3>
            <div className="orderGoal" data-half={sum >= minimumOrder/2} data-reached={sum >= minimumOrder}>
              <div><span>Минимальный заказ</span><b>{rub(minimumOrder)}</b></div>
              <div className="goalTrack" role="progressbar" aria-label="Минимальный заказ"
                aria-valuenow={Math.min(sum, minimumOrder) / 100} aria-valuemax={minimumOrder / 100}
                aria-valuetext={rub(sum) + " из " + rub(minimumOrder)}>
                <div style={{ transform: "scaleX(" + Math.min(1, sum / minimumOrder) + ")" }} />
              </div>
              <span role="status">{sum < minimumOrder
                ? <>Осталось добрать <b>{rub(minimumOrder - sum)}</b></>
                : "✓ Минимальный заказ набран"}</span>
            </div>
            <p>Заявка без предоплаты. После проверки наличия менеджер уточнит стоимость доставки и способ оплаты.</p>
            {started && !lines[0].rule && <p role="alert">Оформление временно недоступно. Обновите страницу через несколько минут. Корзина сохранена.</p>}
            {started && lines[0].rule && <Checkout mapKey={mapKey} eligible={!clearing && sum>=minimumOrder} lines={lines.map(p=>({id:p.id,qty:qty[p.id],price:p.price,rate:p.rate,product:p.product}))} rule={lines[0].rule} cartKey={raw}
              done={(number,account)=>{
                const remaining=counts(snapshot());
                for(const line of lines){
                  const n=(remaining[line.id]||0)-qty[line.id];
                  if(n>0)remaining[line.id]=n;
                  else delete remaining[line.id];
                }
                received({number,account});
                writeBasket(remaining);
                dialog.current?.scrollTo(0,0);
              }} total={opened ? <AnimatedSum sum={sum} /> : <strong>{rub(sum)}</strong>} opened={opened} />}
          </>
        )}
      </dialog>
    </Context.Provider>
  );
}
function Toast({notice,dismiss,action}:{notice:Notice;dismiss:()=>void;action:()=>void}) {
  const close = useRef(dismiss);
  useEffect(()=>{close.current=dismiss},[dismiss]);
  useEffect(()=>{
    const timer=window.setTimeout(()=>close.current(),4000);
    return ()=>window.clearTimeout(timer);
  },[]);
  return <div className="noticeBody">
    {notice.pack.cover && <Image unoptimized width={50} height={60} alt="" src={"/media/"+notice.pack.cover+"?w=144"}/>}
    <div><strong>{notice.pack.name}</strong><small>{notice.text} · {packLabel(notice.pack)}</small></div>
    {notice.kind!=="share" && <button aria-label={notice.kind==="cart"?"Открыть корзину":"Открыть избранное"} onClick={()=>{dismiss();action()}}>
      {notice.kind==="cart"?<ScentoryBasket/>:<Heart/>}
    </button>}
    <button title="Закрыть уведомление" aria-label="Закрыть уведомление" onClick={dismiss}><X size={18}/></button>
  </div>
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
  return <strong aria-label={rub(sum)}><bdi aria-hidden="true">{rub(amount)}</bdi></strong>;
}

function CartButton({total,sum,open,drawer}:{total:number;sum:number;open:()=>void;drawer?:boolean}) {
  return (
      <button
        type="button"
        title="Открыть корзину" className={drawer ? "drawerCart" : "basketIcon"}
        aria-label={"Корзина · " + total + " шт. · " + rub(sum)}
        onClick={open}
      >
        <span className="toolGlyph">
          <ScentoryBasket />
          {total > 0 && <span key={total} className="toolCount">{total}</span>}
        </span>
        <span className="toolSum">
          Корзина
          <AnimatedSum sum={sum} />
        </span>
      </button>
  );
}

export function BasketButton({ quickOrder }: { quickOrder?: React.ReactNode }) {
  const cart = useContext(Context);
  return cart ? (
    <div className="basketTools">
      {quickOrder}
      <button
        type="button"
        title="Избранное" className="savedIcon"
        aria-label={"Избранное · " + cart.favorites.length}
        onClick={cart.showFavorites}
      >
        <Heart /><span className="mobileText">Избранное</span>
        {cart.favorites.length > 0 && <span key={cart.favorites.length} className="toolCount">{cart.favorites.length}</span>}
      </button>
      <CartButton total={cart.total} sum={cart.sum} open={cart.open}/>
      <AccountLink />
    </div>
  ) : null;
}
export function SearchBasket({ choice, label }: { choice: Choice; label: string }) {
  const {id} = choice;
  const cart = useContext(Context);
  if (!cart) return null;
  const limit = Math.min(9999,choice.stock ?? 9999);
  const n = cart.qty[id] || 0;
  if (n) return (
    <div className="packStepper" role="group" aria-label={"Количество · " + label}>
      <button title="Уменьшить количество" aria-label="Уменьшить количество" type="button" onClick={()=>cart.change(id,-1)}><Minus size={16}/></button>
      <output>{n}</output>
      <button title="Увеличить количество" aria-label="Увеличить количество" type="button" disabled={n>=limit} onClick={()=>cart.add(option(choice))}><Plus size={16}/></button>
    </div>
  );
  const full = !limit;
  const action = !limit ? "Нет в наличии" : full ? "Достигнут лимит" : "В корзину";
  return (
    <button type="button" className="searchBasket" aria-label={action + " · " + label}
      title={action} disabled={full} onClick={() => cart.add(option(choice))}>
      <ScentoryBasket size={19} />
    </button>
  );
}

export function AddPack({
  choice,
  size,
  name,
}: {
  choice: Choice;
  size: string;
  name: string;
}) {
  const cart = useContext(Context);
  if (!cart) return null;
  const {id} = choice;
  const n = cart.qty[id] || 0,
    limit = Math.min(9999,choice.stock ?? 9999);
  if (n > 0 && limit > 0) return (
    <div className="packStepper" role="group" aria-label={"Количество · " + size + " " + (name || "")}>
      <button type="button" title="Уменьшить количество" aria-label="Уменьшить количество" onClick={()=>cart.change(id,-1)}><Minus size={16}/></button>
      <output>{n}</output>
      <button type="button" title="Увеличить количество" aria-label="Увеличить количество" disabled={n>=limit} onClick={()=>cart.add(option(choice))}><Plus size={16}/></button>
    </div>
  );
  const label = limit === 0 ? "Нет в наличии" : "В корзину";
  return (
    <button
      type="button"
      className="coverBasket"
      title={label}
      aria-label={label + " · " + size + " " + (name || "")}
      disabled={n >= limit}
      onClick={() => cart.add(option(choice))}
    >
      {limit > 0 && <ScentoryBasket size={20} />}
      <b>{label}</b>
    </button>
  );
}

function updateBasket(id: string, delta: number, max: number) {
  const next = counts(snapshot());
  const n = delta === 0 ? 0 : Math.min(max, (next[id] || 0) + delta);
  if (n > 0) next[id] = n;
  else delete next[id];
  writeBasket(next);
}
function writeBasket(next: Counts) {
  const raw = JSON.stringify(next);
  try {
    localStorage.setItem(key, raw);
    localStorage.setItem(key+".request",crypto.randomUUID());
    memory = undefined;
  } catch {
    memory = raw;
  }
  window.dispatchEvent(new Event(key));
}

export function Favorite({id, choice, cover = false}: {id:string; choice?:Choice; cover?:boolean}) {
  const cart = useContext(Context);
  const pack = cart?.find(id) ?? (choice && option(choice));
  if (!cart || !pack) return null;
  const saved = cart.favorites.some(p=>p.id===id);
  const title = saved ? "Убрать из избранного" : "В избранное";
  return <button className={cover ? "favorite coverHeart" : "favorite"} type="button"
    title={title} aria-label={title+" · "+pack.name+" · "+packLabel(pack)} aria-pressed={saved}
    onClick={()=>{
      if (!saved) cart.remember(pack);
      toggle(pack);
      cart.notify({pack,kind:"heart",text:saved?"Удалено из избранного":"В избранном"});
    }}>
    <Heart size={20}/>
  </button>
}

export function PackActions({ id, size, price }: { id: string; size: string; price: number }) {
  const cart = useContext(Context);
  const [status, message] = useState("");
  const pack = cart?.find(id);
  const [requested, request] = useState(1);
  const [previousId, setPreviousId] = useState(id);
  if (previousId !== id) {
    setPreviousId(id);
    request(1);
    message("");
  }
  const limit = cart?.limit(id) ?? 0;
  const remaining = Math.max(0, limit - (cart?.qty[id] || 0));
  const amount = Math.min(requested, remaining || 1);
  const label = remaining ? "В корзину" : limit ? "Всё в корзине" : "Нет в наличии";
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
    <div className="packCheckout">
      <div className="packPrice" aria-live="polite" aria-atomic="true">
        {!!pack?.old && <del>{rub(pack.old*amount)}</del>}
        {size && <span>За {amount > 1 && amount + " × "}{size}</span>}
        {price ? <AnimatedSum sum={price * amount} /> : <strong>Цена не задана</strong>}
      </div>
      {cart && pack && <div className="packActions">
        <div className="purchaseControls">
          {limit > 0 && <div className="packStepper" role="group" aria-label="Количество упаковок">
            <button type="button" title="Уменьшить количество" aria-label="Уменьшить количество" disabled={amount <= 1} onClick={() => request(amount - 1)}><Minus size={16}/></button>
            <output>{amount}</output>
            <button type="button" title="Увеличить количество" aria-label="Увеличить количество" disabled={amount >= remaining} onClick={() => request(amount + 1)}><Plus size={16}/></button>
          </div>}
          <button type="button" title={label} className="packBasket" data-empty={limit === 0} aria-label={label} disabled={!remaining} onClick={() => {
            cart.add(pack, amount);
            request(1);
          }}>
            {limit > 0 && <ScentoryBasket size={20} />}
            <b>{label}</b>
          </button>
        </div>
      <Favorite id={id}/>
      <button type="button" title="Поделиться" aria-label="Поделиться" onClick={share}>
        <Share2 size={20} />
      </button>
      {status && <span role="status">{status}</span>}
      </div>}
      {pack && pack.rate>0 && price>0 && <details className="earnStrip">
        <summary data-reward-hint={explanation}>Начислим <RewardAmount amount={Math.ceil(price*amount*pack.rate/1000000)} /><b>{pack.rate/100}%</b><ChevronDown size={16} aria-hidden /></summary>
        <p>1 Сэ́нтрик = 1 ₽. Начисляем 1–2% бонуса за товары после скидок, без доставки. На акции и отдельные товары — 1%. Баллы доступны через 14 дней после завершения оплаченного заказа и действуют 180 дней.</p>
        <Link href="/account?tab=bonuses">Бонусная система в личном кабинете →</Link>
      </details>}
    </div>
  );
}
