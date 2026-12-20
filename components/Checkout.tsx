"use client";
import { useState, useRef, useEffect } from "react";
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
  lines,
  done,
  eligible,
}: {
  total: React.ReactNode;
  mapKey?: string;
  opened: boolean;
  lines: { id: string; qty: number; price: number }[];
  done: (number: string, account: boolean) => void;
  eligible: boolean;
}) {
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
        if (busy || !eligible) return;
        const form = new FormData(e.currentTarget);
        if (!String(form.get("address") || "").trim()) {
          fail("Выберите пункт из списка или введите адрес вручную.");
          return;
        }
        send(true);
        fail("");
        try {
          requestId.current ||= crypto.randomUUID();
          const response = await placeOrder({
            ...Object.fromEntries(form),
            cityCode: Number(form.get("cityCode")),
            lines,
            signedIn: !!account,
            id: requestId.current,
          });
          if (response.error) fail(response.error);
          else if (response.number) done(response.number, !!response.account);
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
        <div className="orderAmount">
          Доставка <span>Уточняется</span>
        </div>
        <div className="orderAmount">
          <strong>Итого за товары</strong>
          {total}
        </div>
        <button
          type="submit"
          disabled={!eligible || busy}
          className="checkOrder"
        >
          {busy ? "Отправляем…" : "Оформить заказ"}
        </button>
        {error && <p role="alert">{error}</p>}
      </fieldset>
    </form>
  );
}
