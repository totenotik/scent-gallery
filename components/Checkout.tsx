"use client";
import { useState, useRef, useEffect } from "react";
import { maximum,calculate } from "./points";
import { placeOrder } from "@/app/account/actions";
import Link from "next/link";

import { DeliveryFields } from "./DeliveryFields";
function mask(value: string) {
  const digits = value.replace(/\D/g, "");
  const d = (
    (/^[78]/.test(digits) && digits.length !== 10) || value.startsWith("+7")
      ? digits.slice(1)
      : digits
  ).slice(0, 10);
  if (!d) return "";
  return (
    "+7 (" +
    d.slice(0, 3) +
    (d.length > 3 ? ") " + d.slice(3, 6) : "") +
    (d.length > 6 ? "-" + d.slice(6, 8) : "") +
    (d.length > 8 ? "-" + d.slice(8) : "")
  );
}
export function Checkout({
  total,
  mapKey,
  opened,
  lines,rule,cartKey,
  done,
  eligible,
}: {
  total: React.ReactNode;
  mapKey?: string;
  opened: boolean;
  cartKey:string; rule:string; lines: { rate:number; product:string; id: string; qty: number; price: number }[];
  done: (number: string, account: boolean) => void;
  eligible: boolean;
}) {
  const [balance,setBalance]=useState(0);
  const [choice,choose]=useState({key:"",points:0});
  const [draft,setDraft]=useState("");
  const [phone, setPhone] = useState("");
  const [saved, setSaved] = useState<{ city: string; address: string }>();
  const [error, fail] = useState("");
  const [busy, send] = useState(false);
  const requestId = useRef("");
  const prior = useRef("");
  const [deliverySession, resetDelivery] = useState(0);
  const [account, setAccount] = useState("");
  const [name, setName] = useState("");
  useEffect(() => {
    if (!opened) return;
    const controller = new AbortController();
    fetch("/api/profile?checkout=1", { signal: controller.signal, cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((user) => {
        if (controller.signal.aborted) return;
        setBalance(user?.balance||0);
        const account = prior.current;
        prior.current = user?.email || "";
        if (!user || (account && account !== user.email)) {
          if (account) {
            setAccount("");
            setName("");
            setPhone("");
            setSaved(undefined);
            resetDelivery(value => value + 1);
            requestId.current = "";
          }
          if (!user) return;
        }
        setAccount(user.email);
        setName((old) => old || user.name);
        setPhone((old) => old || mask(user.phone));
        setSaved({ city: user.city, address: user.address });
      })
      .catch(() => {});
    return () => controller.abort();
  }, [opened]);
  const gross=lines.reduce((n,x)=>n+x.price*x.qty,0);
  const limit=maximum(gross,balance);
  const signature=JSON.stringify([account,rule,lines]);
  const stale=choice.points>0 && (choice.key!==signature || choice.points>limit);
  const spent=stale?0:choice.points;
  const unapplied=!!account && !!limit && Number(draft)!==spent;
  const earned=calculate(lines,spent).reduce((n,x)=>n+x.earn,0);
  function apply(points:number){
    choose({key:signature,points});setDraft(points?String(points):"");
  }
  return (
    <form
      className="shipping ym-hide-content ym-disable-keys"
      onInvalid={(e) => {
        if (e.target instanceof HTMLInputElement)
          e.target.setAttribute("aria-invalid", "true");
      }}
      onChange={(e) => {
        if (e.target instanceof HTMLInputElement)
          e.target.removeAttribute("aria-invalid");
        fail("");
      }}
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy || !eligible || stale || unapplied) return;
        const form = new FormData(e.currentTarget);
        if (!String(form.get("address") || "").trim()) {
          fail("Выберите пункт из списка или введите адрес вручную.");
          return;
        }
        send(true);
        fail("");
        try {
          const storageKey="scentory.basket.v1";
          try {
            const saved=localStorage.getItem(storageKey);
            if(saved && saved!==cartKey){fail("Корзина изменилась. Проверьте состав.");return;}
            requestId.current=localStorage.getItem(storageKey+".request")||crypto.randomUUID();
            localStorage.setItem(storageKey+".request",requestId.current);
          } catch {requestId.current ||= crypto.randomUUID();}
          const response = await placeOrder({
            ...Object.fromEntries(form),
            cityCode: Number(form.get("cityCode")),
            lines,
            signedIn: !!account, spent, rule,
            id: requestId.current,
          });
          if (response.error) fail(response.error);
          else if ("number" in response && response.number) done(response.number, !!response.account);
        } catch {
          fail(
            "Не удалось подтвердить отправку. Повторите попытку, корзина сохранена.",
          );
        } finally {
          send(false);
        }
      }}
    >
      <fieldset>
        <legend>Получатель</legend>
        {account ? (
          <p>Заказ появится в вашем кабинете.</p>
        ) : (
          <p>
            <Link href="/account">Войдите</Link> для сохранения истории заказов
            или оформите заявку как гость.
          </p>
        )}
        <label>
          Фамилия, имя и отчество
          <input
            className="ym-disable-keys"
            required
            autoComplete="name"
            name="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={150}
            pattern={String.raw`\s*\p{L}[\p{L}'’\-]*(?:\s+\p{L}[\p{L}'’\-]*){1,}\s*`}
            title="Введите фамилию и имя, отчество — при наличии"
            placeholder="Отчество при наличии"
          />
        </label>
        <label>
          Телефон
          <input
            className="ym-disable-keys"
            type="tel"
            title="Укажите номер телефона из 11 цифр с кодом +7"
            name="phone"
            autoComplete="tel"
            required
            placeholder="+7 (___) ___-__-__"
            pattern={String.raw`\+7 \(\d{3}\) \d{3}-\d{2}-\d{2}`}
            value={phone}
            onChange={(e) => setPhone(mask(e.target.value))}
          />
        </label>
        <label>
          Электронная почта
          <input
            className="ym-disable-keys"
            type="email"
            name="email"
            key={account}
            defaultValue={account}
            readOnly={!!account}
            autoComplete="email"
            required
            maxLength={254}
            pattern=".+@.+[.].+"
            placeholder="name@example.ru"
          />
        </label>
      </fieldset>
      <DeliveryFields
        mapKey={mapKey}
        key={deliverySession}
        opened={opened}
        saved={saved}
        clearError={() => fail("")}
      />
      <fieldset>
        <legend>Итого</legend>
        <label className="ack">
          <input type="checkbox" required defaultChecked name="consent" />
          <span>
            Я ознакомился с{" "}
            <a href="/privacy" target="_blank" rel="noreferrer">
              политикой конфиденциальности
            </a>
          </span>
        </label>
        <section className="redeem">
          <strong>Сэ́нтрики · ≈{earned} S за заказ</strong>
          {account?<><small>{account} · Доступно {balance} S</small>
          <small>До 30% за товары. После списания — от 1 200 ₽.</small>
          {(limit>0 || stale || spent>0) && <>
            <label>Списать от 0 до {limit} S
              <input type="number" step="1" min="0" max={limit} value={draft} onChange={e=>setDraft(e.target.value)}/>
            </label>
            <div><button type="button" disabled={!draft || !Number.isInteger(+draft) || +draft<0 || +draft>limit} onClick={()=>apply(+draft)}>Списать</button>
            <button type="button" onClick={()=>apply(limit)}>Максимум</button>
            <button type="button" onClick={()=>apply(0)}>Сбросить</button></div>
          </>}
          {unapplied && !stale && <small role="alert">Нажмите «Списать» или «Сбросить», чтобы продолжить.</small>}
          {stale && <small role="alert">Корзина или баланс изменились. Подтвердите сумму заново или сбросьте её.</small>}
          <b>{spent?"Скидка −"+spent+" ₽":"Бонусы не применены"}</b>
          <small>Баллы станут доступны через 14 дней после завершения оплаченного заказа.</small></>:<Link href="/account">Войдите до оформления, чтобы получить баллы</Link>}
        </section>
        <div className="orderAmount">
          Доставка <span>Уточняется</span>
        </div>
        <div className="orderAmount">
          <strong>Итого за товары</strong>
          {spent?<strong>{(gross/100-spent).toLocaleString("ru-RU")} ₽</strong>:total}
        </div>
        <button
          type="submit"
          disabled={!eligible || busy || stale || unapplied}
          className="checkOrder"
        >
          {busy ? "Отправляем…" : "Оформить заказ"}
        </button>
        {error && <p role="alert">{error}</p>}
      </fieldset>
    </form>
  );
}
