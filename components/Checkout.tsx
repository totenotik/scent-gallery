"use client";
import { useState, useRef, useEffect } from "react";
import { placeOrder } from "@/app/account/actions";
import Link from "next/link";

type City = { city: string; code: number; region: string };
type Point = {
  code: string;
  address: string;
  lat: number;
  lon: number;
  hours: string;
  directions: string;
  phones: string[];
};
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
  opened,
  lines,
  done,
  eligible,
}: {
  total: React.ReactNode;
  opened: boolean;
  lines: { id: string; qty: number; price: number }[];
  done: (number: string, account: boolean) => void;
  eligible: boolean;
}) {
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [cities, setCities] = useState<City[]>([]);
  const [cityCode, setCityCode] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const edited = useRef(false);
  const [address, setAddress] = useState("");
  const [point, pick] = useState<Point>();
  const [points, list] = useState<Point[]>([]);
  const [query, filter] = useState("");

  const [searching, setSearching] = useState(false);
  const [status, message] = useState("");
  const [error, fail] = useState("");
  const [busy, send] = useState(false);
  const requestId = useRef("");
  const [account, setAccount] = useState("");
  const [name, setName] = useState("");
  useEffect(() => {
    if (!opened) return;
    const controller = new AbortController();
    fetch("/api/profile", { signal: controller.signal, cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((user) => {
        if (!user || controller.signal.aborted) return;
        setAccount(user.email);
        setName((old) => old || user.name);
        setPhone((old) => old || mask(user.phone));
        if (edited.current) return;
        setCity((old) => old || user.city);
        setAddress((old) => old || user.address);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [opened]);
  const pending = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      pending.current?.abort();
    },
    [],
  );
  function cancel() {
    clearTimeout(timer.current);
    pending.current?.abort();
    setCities([]);
    setSearching(false);
    message("");
  }
  async function suggest(value: string) {
    if (value.toLowerCase() === "москва") return search("Москва", 0);
    const controller = new AbortController();
    pending.current = controller;
    try {
      const response = await fetch(
        "/api/pickup?q=" + encodeURIComponent(value),
        { signal: controller.signal },
      );
      if (!response.ok) throw Error();
      const { cities }: { cities: City[] } = await response.json();
      if (controller.signal.aborted) return;
      const exact = cities.filter(
        (c) => c.city.toLowerCase() === value.toLowerCase(),
      );
      if (exact.length === 1) return search(exact[0].city, exact[0].code);
      setCities(cities);
      if (!cities.length)
        message("Уточните название города или нажмите «Найти ПВЗ».");
    } catch {
      if (!controller.signal.aborted)
        message("Подсказки недоступны. Нажмите «Найти ПВЗ».");
    }
  }
  async function search(value = city.trim(), code = cityCode) {
    clearTimeout(timer.current);
    setCities([]);
    setCity(value);
    setCityCode(code);
    edited.current = true;
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setSearching(true);
    filter("");

    setAddress("");
    list([]);
    pick(undefined);
    message("Ищем пункты выдачи…");
    try {
      const response = await fetch(
        "/api/pickup?city=" +
          encodeURIComponent(value) +
          (code ? "&code=" + code : ""),
        { signal: controller.signal },
      );
      if (!response.ok) throw Error();
      const result = await response.json();
      if (controller.signal.aborted) return;

      if (result.cityCode) {
        setCityCode(result.cityCode);
        setCity(result.city);
      }
      list(result.points);
      if (result.cities?.length) {
        setCities(result.cities);
        message("Выберите город и регион из списка.");
        return;
      }
      message(
        result.points.length
          ? ""
          : "Город или пункт не найден. Укажите адрес вручную.",
      );
    } catch {
      if (!controller.signal.aborted)
        message(
          "Список ПВЗ недоступен. Найдите пункт на карте и введите адрес вручную.",
        );
    } finally {
      if (!controller.signal.aborted) setSearching(false);
    }
  }
  function select(p: Point) {
    pick(p);
    setAddress(p.code + ", " + p.address);
    fail("");
  }
  const normalize = (v: string) =>
    v
      .toLowerCase()
      .replaceAll("ё", "е")
      .replace(/[^а-яa-z0-9]+/g, " ");
  const tokens = normalize(query).trim().split(" ");
  const options = points.filter((p) => {
    const value = normalize(p.code + " " + p.address);
    return tokens.every((t) => value.includes(t));
  });
  const choosing = !!points.length && !point;
  return (
    <form
      className="shipping ym-hide-content ym-disable-keys"
      onChange={() => fail("")}
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy || !eligible || searching) return;
        if (choosing) {
          fail("Выберите пункт из списка или введите адрес вручную.");
          return;
        }
        send(true);
        fail("");
        try {
          requestId.current ||= crypto.randomUUID();
          const response = await placeOrder({
            ...Object.fromEntries(new FormData(e.currentTarget)),
            cityCode,
            pointCode: point?.code || "",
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
      <h3>Получатель</h3>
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
          pattern={String.raw`\s*\p{L}[\p{L}'\-]*(?:\s+\p{L}[\p{L}'\-]*){1,}\s*`}
          title="Введите фамилию и имя, отчество — при наличии"
          placeholder="Отчество при наличии"
        />
      </label>
      <label>
        Телефон
        <input
          className="ym-disable-keys"
          type="tel"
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
      <fieldset>
        <legend>Доставка СДЭК</legend>
        <p>Стоимость доставки менеджер уточнит после сборки заказа.</p>
        <label>
          Город доставки
          <input
            className="ym-disable-keys"
            required
            minLength={2}
            maxLength={80}
            pattern={String.raw`\p{L}[\p{L}\d .’'\(\),\/\-]{1,79}`}
            autoComplete="off"
            placeholder="Начните вводить город"
            name="city"
            value={city}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (e.currentTarget.reportValidity()) void search();
              }
            }}
            onChange={(e) => {
              edited.current = true;
              cancel();
              setCityCode(0);
              setCity(e.target.value);
              const value = e.target.value.trim();
              if (value.length >= 2)
                timer.current = setTimeout(() => void suggest(value), 300);
              list([]);
              pick(undefined);
              setAddress("");
              message("");
            }}
          />
        </label>
        {!!cities.length && (
          <div className="pvzResults" aria-label="Города СДЭК">
            {cities.map((c) => (
              <button
                type="button"
                key={c.code}
                onClick={() => void search(c.city, c.code)}
              >
                <b>{c.city}</b>
                {c.region && <small>{c.region}</small>}
              </button>
            ))}
          </div>
        )}
        <div className="pickupLinks">
          <button
            type="button"
            disabled={searching || city.trim().length < 2}
            onClick={() => void search()}
          >
            Найти ПВЗ
          </button>
          <a
            href={
              point && point.lat && point.lon
                ? "https://yandex.ru/maps/?z=17&pt=" +
                  point.lon +
                  "," +
                  point.lat
                : "https://yandex.ru/maps/?text=" +
                  encodeURIComponent("СДЭК пункт выдачи " + city.trim())
            }
            rel="noreferrer"
            target="_blank"
          >
            Открыть Яндекс Карты
          </a>
        </div>
        <p role="status">{status}</p>
        {choosing ? (
          <>
            <label>
              Улица, дом или код ПВЗ
              <input
                className="ym-disable-keys"
                type="search"
                autoComplete="off"
                placeholder="Например, Ленина 10"
                value={query}
                onChange={(e) => {
                  filter(e.target.value);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.preventDefault();
                }}
              />
            </label>
            <p aria-live="polite">
              {options.length
                ? "Найдено пунктов — " + options.length
                : "Нет совпадений. Попробуйте другую улицу или код."}
            </p>
            <div className="pvzResults" key={query}>
              {options.map((p) => (
                <button type="button" key={p.code} onClick={() => select(p)}>
                  <b>{p.address}</b>
                  <small>
                    {p.code} {p.hours && " · " + p.hours}
                  </small>
                </button>
              ))}
            </div>
            <div className="pickupLinks">
              <button
                type="button"
                onClick={() => {
                  list([]);
                  setAddress("");
                  fail("");
                }}
              >
                Ввести адрес вручную
              </button>
            </div>
          </>
        ) : point ? (
          <input type="hidden" name="address" value={address} />
        ) : (
          !searching && (
            <label>
              Пункт выдачи СДЭК вручную
              <input
                className="ym-disable-keys"
                required
                name="address"
                value={address}
                maxLength={250}
                pattern={String.raw`.*\S.*\S.*\S.*`}
                placeholder="Код ПВЗ или улица и дом"
                onChange={(e) => {
                  cancel();
                  edited.current = true;
                  setAddress(e.target.value);
                }}
              />
              <small>Адрес проверит менеджер.</small>
            </label>
          )
        )}
        {point && (
          <div className="pickupInfo">
            <strong>
              {point.code} · {city}, {point.address}
            </strong>
            {point.directions && <p>{point.directions}</p>}
            {point.hours && <p>Время работы — {point.hours}</p>}
            {!!point.phones.length && (
              <p>Телефоны — {point.phones.join(", ")}</p>
            )}
            <button
              type="button"
              onClick={() => {
                pick(undefined);
                setAddress("");
                fail("");
              }}
            >
              Изменить
            </button>
          </div>
        )}
      </fieldset>
      <label className="ack">
        <input type="checkbox" required name="consent" />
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
        disabled={!eligible || busy || searching}
        className="checkOrder"
      >
        {busy ? "Отправляем…" : "Отправить заявку"}
      </button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
