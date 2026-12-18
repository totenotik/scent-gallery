"use client";
import { useState, useRef } from "react";
import { PickupMap } from "./PickupMap";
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
export function Checkout({ sum, opened }: { sum: number; opened: boolean }) {
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [point, pick] = useState<Point>();
  const [points, list] = useState<Point[]>([]);
  const [mapKey, key] = useState("");
  const [status, message] = useState("");
  const [checked, validate] = useState(false);
  const pending = useRef<AbortController | null>(null);
  async function search() {
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    list([]);
    pick(undefined);
    message("Ищем пункты выдачи…");
    try {
      const response = await fetch(
        "/api/pickup?city=" + encodeURIComponent(city.trim()),
        { signal: controller.signal },
      );
      if (!response.ok) throw Error();
      const result = await response.json();
      if (controller.signal.aborted) return;
      key(result.mapKey);
      list(result.points);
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
    }
  }
  function select(p: Point) {
    pick(p);
    setAddress(p.code + ", " + p.address);
    validate(false);
  }
  const options = points.filter((p) =>
    (p.code + " " + p.address)
      .toLowerCase()
      .includes(address.trim().toLowerCase()),
  );
  const money = (sum / 100).toLocaleString("ru-RU") + " ₽";
  return (
    <form
      className="shipping"
      onChange={() => validate(false)}
      onSubmit={(e) => {
        e.preventDefault();
        validate(true);
      }}
    >
      <h3>Получатель</h3>
      <label>
        Фамилия, имя и отчество
        <input
          required
          autoComplete="name"
          maxLength={150}
          pattern={String.raw`\s*\p{L}[\p{L}'\-]*(?:\s+\p{L}[\p{L}'\-]*){1,}\s*`}
          title="Введите фамилию и имя, отчество — при наличии"
          placeholder="Отчество при наличии"
        />
      </label>
      <label>
        Телефон
        <input
          type="tel"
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
          type="email"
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
            required
            minLength={2}
            maxLength={80}
            pattern={String.raw`\p{L}[\p{L} .\-]{1,79}`}
            autoComplete="address-level2"
            value={city}
            onChange={(e) => {
              pending.current?.abort();
              setCity(e.target.value);
              list([]);
              pick(undefined);
              setAddress("");
              message("");
            }}
          />
        </label>
        <div className="pickupLinks">
          <button
            type="button"
            disabled={city.trim().length < 2}
            onClick={search}
          >
            Найти ПВЗ
          </button>
          <a
            href={
              "https://yandex.ru/maps/?text=" +
              encodeURIComponent(
                "СДЭК пункт выдачи " +
                  city.trim() +
                  (point ? " " + point.address : ""),
              )
            }
            rel="noreferrer"
            target="_blank"
          >
            Открыть Яндекс Карты ↗
          </a>
        </div>
        <p role="status">{status}</p>
        <label>
          Пункт выдачи СДЭК
          <input
            required
            value={address}
            maxLength={350}
            pattern={String.raw`.*\S.*\S.*\S.*`}
            placeholder="Код ПВЗ или улица и дом"
            onChange={(e) => {
              setAddress(e.target.value);
              pick(undefined);
            }}
          />
        </label>
        {!point && !!points.length && (
          <div className="pvzResults">
            {options.map((p) => (
              <button type="button" key={p.code} onClick={() => select(p)}>
                {p.code} · {p.address}
              </button>
            ))}
            {!options.length && "Нет совпадений. Адрес проверит менеджер."}
          </div>
        )}
        {opened && mapKey && !!points.length && (
          <PickupMap points={points} select={select} mapKey={mapKey} />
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
                validate(false);
              }}
            >
              Изменить
            </button>
          </div>
        )}
      </fieldset>
      <label className="ack">
        <input type="checkbox" required />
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
        <strong>{money}</strong>
      </div>
      <button type="submit" className="checkOrder">
        Проверить данные
      </button>
      {checked && <p role="status">Поля заполнены. Заказ не отправлен.</p>}
    </form>
  );
}
