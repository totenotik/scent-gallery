"use client";
import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { estimate } from "./quote";
import { createPayment } from "./pay";

export function CopyLink({ url, paid }: { url: string; paid: boolean }) {
  const field = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState("");
  return (
    <section className="bankPanel">
      <strong>Точка · {paid ? "Оплачено" : "Карта / СБП"}</strong>
      <label>
        Ссылка на оплату для клиента
        <input
          ref={field}
          readOnly
          value={url}
          onFocus={(e) => e.target.select()}
        />
      </label>
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setMessage("Ссылка скопирована");
          } catch {
            field.current?.select();
            setMessage("Скопируйте выделенную ссылку вручную");
          }
        }}
      >
        Копировать ссылку
      </button>
      <small role="status">{message}</small>
    </section>
  );
}

type Props = {
  id: string;
  delivery: number | null;
  subtotal: number;
  locked: boolean;
  enabled: boolean;
  quote: boolean;
  ready: boolean;
};
export function Delivery({
  id,
  delivery,
  subtotal,
  locked,
  enabled,
  quote,
  ready,
}: Props) {
  const { pending } = useFormStatus();
  const [value, setValue] = useState(
    delivery === null ? "" : String(delivery / 100),
  );
  const [hint, setHint] = useState(quote ? "Считаем тариф СДЭК…" : "");
  const edited = useRef(false);
  useEffect(() => {
    if (!quote) return;
    let active = true;
    estimate(id)
      .catch(() => null)
      .then((price) => {
        if (!active || edited.current) return;
        if (price === null) {
          setHint("Тариф недоступен. Введите сумму вручную.");
          return;
        }
        setHint("Минимум СДЭК · 1 кг, 18 × 17 × 16 см. Проверьте сумму.");
        setValue(String(price / 100));
      });
    return () => {
      active = false;
    };
  }, [quote, id]);
  const valid = /^\d{1,7}([.,]\d{1,2})?$/.test(value);
  return (
    <section className="bankPanel">
      <label>
        Доставка, ₽
        <input
          name="delivery"
          type="number"
          step="0.01"
          min="0"
          max="9999999"
          readOnly={locked}
          value={value}
          onChange={(e) => {
            edited.current = true;
            setValue(e.target.value);
            setHint("");
          }}
        />
      </label>
      {hint && <small>{hint}</small>}
      {valid && (
        <strong>
          Итого за заказ ·{" "}
          {((subtotal + Math.round(Number(value) * 100)) / 100).toLocaleString(
            "ru-RU",
          )}{" "}
          ₽
        </strong>
      )}
      {enabled &&
        (ready ? (
          <>
            <small>
              Точка · Карта / СБП · Ссылка на 5 дней. Проверьте товары и
              доставку. Изменения статуса и трека сохраните отдельно.
            </small>
            <button
              formAction={createPayment}
              disabled={!valid || pending}
              onClick={(e) => {
                const form = e.currentTarget.form!;
                if (
                  form.querySelector("[name=paid]:checked") ||
                  Array.from(
                    form.querySelectorAll<HTMLInputElement>("[name=tracking]"),
                  ).some((x) => x.value !== x.defaultValue) ||
                  form.querySelector("select")?.selectedOptions[0]
                    ?.defaultSelected === false
                ) {
                  e.preventDefault();
                  setHint("Сначала сохраните изменения заказа.");
                }
              }}
            >
              {pending ? "Подождите…" : "Наличие проверено — создать оплату"}
            </button>
          </>
        ) : (
          <button type="button" disabled>Выставить ссылку на оплату</button>
        ))}
    </section>
  );
}
