"use client";
import { useState, useRef, useEffect, useMemo } from "react";
import { placeOrder } from "@/app/account/actions";
import Link from "next/link";

type City = { city: string; code: number; region: string };
import dynamic from "next/dynamic";
import { Search, X } from "lucide-react";
const PickupMap = dynamic(() => import("./PickupMap"), {
  ssr: false,
  loading: () => <div className="pickupMap" />,
});
export type Point = {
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
  const [region, setRegion] = useState("");
  const [key, setKey] = useState("");
  const [open, expand] = useState<"city" | "point" | null>(null);
  const [active, highlight] = useState(-1);
  const [manual, setManual] = useState(false);
  const cityInput = useRef<HTMLInputElement>(null);
  const pointInput = useRef<HTMLInputElement>(null);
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
    fetch("/api/pickup?cities=ru", { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((v) => {
        if (v?.cities && !controller.signal.aborted) setCities(v.cities);
      })
      .catch(() => {});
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
        if (user.address) setManual(true);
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
    expand(null);
    setSearching(false);
    message("");
  }
  const matches = useMemo(() => {
    const value = city.trim().toLowerCase().replaceAll("ё", "е");
    return value
      ? cities
          .filter((c) =>
            c.city.toLowerCase().replaceAll("ё", "е").startsWith(value),
          )
          .sort(
            (a, b) =>
              a.city.length - b.city.length ||
              a.city.localeCompare(b.city, "ru"),
          )
      : [];
  }, [cities, city]);
  function edit(value: string) {
    edited.current = true;
    cancel();
    setCity(value);
    setCityCode(0);
    setRegion("");
    setManual(false);
    list([]);
    pick(undefined);
    filter("");
    setAddress("");
    highlight(-1);
    expand("city");
    const q = value.trim().toLowerCase();
    const exact = cities.filter((c) => c.city.toLowerCase() === q);
    if (q.length >= 2 && (exact.length === 1 || !cities.length))
      timer.current = setTimeout(
        () => void search(value.trim(), exact[0]?.code || 0),
        450,
      );
  }
  function keyboard(
    e: React.KeyboardEvent<HTMLInputElement>,
    kind: "city" | "point",
    count: number,
    choose: (index: number) => void,
  ) {
    if (e.key === "Escape" && open) {
      e.preventDefault();
      e.stopPropagation();
      expand(null);
      clearTimeout(timer.current);
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      if (open === kind && count) choose(active < 0 ? 0 : active);
      else if (kind === "city" && city.trim().length > 1) void search();
      return;
    }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    clearTimeout(timer.current);
    expand(kind);
    if (!count) return;
    const i =
      (active + (e.key === "ArrowDown" ? 1 : active < 0 ? 0 : -1) + count) %
      count;
    highlight(i);
    requestAnimationFrame(() =>
      document
        .getElementById(kind + "-option-" + i)
        ?.scrollIntoView({ block: "nearest" }),
    );
  }
  async function search(value = city.trim(), code = cityCode) {
    clearTimeout(timer.current);
    expand(null);
    highlight(-1);
    setManual(false);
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
      setRegion(result.region || "");
      setKey(result.mapKey || "");
      list(result.points);
      if (!result.points.length && !result.cities?.length) setManual(true);
      if (result.cities?.length) {
        if (!cities.length) setCities(result.cities);
        expand("city");
        message("Выберите город и регион из списка.");
        return;
      }
      message(
        result.points.length
          ? ""
          : "Город или пункт не найден. Укажите адрес вручную.",
      );
    } catch {
      if (!controller.signal.aborted) {
        setManual(true);
        message(
          "Список ПВЗ недоступен. Найдите пункт на карте и введите адрес вручную.",
        );
      }
    } finally {
      if (!controller.signal.aborted) setSearching(false);
    }
  }
  function select(p: Point) {
    expand(null);
    highlight(-1);
    filter("");
    pick(p);
    setAddress(p.code + ", " + p.address);
    fail("");
  }
  const normalize = (v: string) =>
    v
      .toLowerCase()
      .replaceAll("ё", "е")
      .replace(/[^а-яa-z0-9]+/g, " ");
  const options = useMemo(() => {
    if (!query.trim()) return points;
    const tokens = normalize(query).trim().split(" ");
    return points.filter((p) => {
      const value = normalize(p.code + " " + p.address);
      return tokens.every((t) => value.includes(t));
    });
  }, [points, query]);
  const choosing = !!points.length && !point;
  return (
    <form
      className="shipping ym-hide-content ym-disable-keys"
      onChange={() => fail("")}
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy || !eligible || searching) return;
        if (choosing || (!point && !manual)) {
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
        <div
          className="pickupField"
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) expand(null);
          }}
        >
          <label htmlFor="delivery-city">Город доставки</label>
          <input
            ref={cityInput}
            id="delivery-city"
            className="ym-disable-keys"
            name="city"
            autoComplete="off"
            required
            minLength={2}
            maxLength={80}
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={open === "city" && !!matches.length}
            aria-controls="delivery-cities"
            aria-activedescendant={
              open === "city" && active >= 0
                ? "city-option-" + active
                : undefined
            }
            placeholder="Начните вводить город"
            value={city}
            onFocus={() => {
              expand("city");
              highlight(-1);
            }}
            onClick={() => expand("city")}
            onKeyDown={(e) =>
              keyboard(
                e,
                "city",
                matches.length,
                (i) => void search(matches[i].city, matches[i].code),
              )
            }
            onChange={(e) => edit(e.target.value)}
          />
          {city && open === "city" ? (
            <button
              type="button"
              className="pickupClear"
              aria-label="Очистить город"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                edit("");
                cityInput.current?.focus();
              }}
            >
              <X size={18} />
            </button>
          ) : (
            <Search size={18} />
          )}
          {open === "city" && !!matches.length && (
            <div
              id="delivery-cities"
              role="listbox"
              className="pvzResults"
              aria-label="Города СДЭК"
              key={city}
            >
              {matches.map((c, i) => (
                <button
                  type="button"
                  tabIndex={-1}
                  role="option"
                  aria-selected={active === i}
                  id={"city-option-" + i}
                  key={c.code}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => void search(c.city, c.code)}
                >
                  <b>{c.city}</b>
                  <small>
                    {[c.region, "Россия"].filter(Boolean).join(", ")}
                  </small>
                </button>
              ))}
            </div>
          )}
        </div>
        {!!cityCode && !!points.length && (
          <p>
            {["Россия", region !== city && region, city]
              .filter(Boolean)
              .join(", ")}
          </p>
        )}
        {open === "city" &&
          !!cities.length &&
          city.trim().length > 1 &&
          !matches.length && (
            <p>Город не найден. Проверьте название или укажите ПВЗ вручную.</p>
          )}
        <p role="status">{status}</p>
        <strong className="deliveryMethod">СДЭК · пункт выдачи</strong>
        {!manual && (
          <div
            className="pickupField"
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) expand(null);
            }}
          >
            <label htmlFor="delivery-point">Пункт выдачи СДЭК</label>
            <input
              id="delivery-point"
              ref={pointInput}
              className="ym-disable-keys"
              type="search"
              autoComplete="off"
              disabled={!points.length}
              placeholder="Выберите пункт получения"
              role="combobox"
              aria-autocomplete="list"
              aria-controls="delivery-points"
              aria-expanded={open === "point"}
              aria-activedescendant={
                open === "point" && active >= 0
                  ? "point-option-" + active
                  : undefined
              }
              value={
                point ? point.code + ", " + city + ", " + point.address : query
              }
              onFocus={(e) => {
                highlight(-1);
                expand("point");
                if (point) e.currentTarget.select();
              }}
              onClick={() => expand("point")}
              onChange={(e) => {
                pick(undefined);
                setAddress("");
                filter(e.target.value);
                highlight(-1);
                expand("point");
              }}
              onKeyDown={(e) =>
                keyboard(e, "point", options.length, (i) => select(options[i]))
              }
            />
            <Search size={18} />
            {open === "point" && (
              <div
                id="delivery-points"
                className="pvzResults"
                role="listbox"
                aria-label="Пункты выдачи"
                key={query}
              >
                {!options.length && (
                  <p>Проверьте улицу, номер дома или код ПВЗ.</p>
                )}
                {options.map((p, i) => (
                  <button
                    type="button"
                    role="option"
                    tabIndex={-1}
                    id={"point-option-" + i}
                    aria-selected={active === i}
                    key={p.code}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => select(p)}
                  >
                    <b>
                      {p.code}, {city}
                    </b>
                    <small>{p.address}</small>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        {point && <input type="hidden" name="address" value={address} />}
        {manual && (
          <label>
            Пункт выдачи СДЭК вручную
            <input
              className="ym-disable-keys"
              required
              name="address"
              value={address}
              maxLength={250}
              placeholder="Код ПВЗ или улица и дом"
              onChange={(e) => {
                cancel();
                edited.current = true;
                setAddress(e.target.value);
              }}
            />
            <small>Адрес проверит менеджер.</small>
          </label>
        )}
        {opened && !!points.length && (
          <PickupMap
            apiKey={key}
            points={points}
            selected={point}
            select={select}
          />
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
                pointInput.current?.focus();
                expand("point");
                setAddress("");
                fail("");
              }}
            >
              Изменить
            </button>
          </div>
        )}
        <div className="pickupLinks">
          {!point && (
            <button
              type="button"
              disabled={searching}
              onClick={() => {
                if (manual) {
                  if (city.trim().length >= 2) void search();
                  else setManual(false);
                } else {
                  cancel();
                  setManual(true);
                  edited.current = true;
                  list([]);
                  setAddress("");
                }
              }}
            >
              {manual ? "Найти ПВЗ" : "Ввести адрес вручную"}
            </button>
          )}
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
