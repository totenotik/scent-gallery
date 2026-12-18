"use client";
import { PackActions } from "./Basket";
import { useState } from "react";
import type { Product } from "@/lib/catalog";

export type Weight = Pick<
  Product["variants"][number],
  "variant_id" | "mg" | "price" | "stock"
>;
export const rub = (n: number) => (n / 100).toLocaleString("ru-RU") + " ₽";

export default function OilWeights({
  rows,
  variant,
}: {
  rows: Weight[];
  variant?: string;
}) {
  const [id, setId] = useState(
    variant ?? rows.find((v) => v.stock !== 0)?.variant_id,
  );
  const selected = rows.find((v) => v.variant_id === id) ?? rows[0];
  if (!selected) return null;
  const { price, mg } = selected;
  return (
    <div className="packPanel">
      {id && id !== selected.variant_id && (
        <p role="status">
          Запрошенная фасовка недоступна. Показана другая фасовка.
        </p>
      )}
      <div className="weightHeading">
        <h2>Выберите фасовку</h2>
        {mg > 0 && price > 0 && (
          <span className="unitPrice" aria-live="polite">
            {rub(Math.round((price * 1000) / mg))} / г
          </span>
        )}
      </div>
      <div className="weights" role="group" aria-label="Фасовки">
        {rows.map((v) => (
          <button
            type="button"
            key={v.variant_id}
            aria-pressed={selected.variant_id === v.variant_id}
            onClick={() => {
              setId(v.variant_id);
              const url = new URL(window.location.href);
              url.searchParams.set("variant", v.variant_id);
              window.history.replaceState(null, "", url);
            }}
          >
            <strong>{v.mg ? v.mg / 1000 + " г" : "Вес не задан"}</strong>
            <b>{v.price ? rub(v.price) : "Цена не задана"}</b>
            {v.stock !== null && (
              <small>{v.stock ? "В наличии" : "Нет в наличии"}</small>
            )}
          </button>
        ))}
      </div>
      <div className="packCheckout">
        <div className="packPrice" aria-live="polite" aria-atomic="true">
          {mg > 0 && <span>За {mg / 1000} г</span>}
          <strong>{price ? rub(price) : "Цена не задана"}</strong>
        </div>
        <PackActions
          key={selected.variant_id}
          id={selected.variant_id}
          grams={mg / 1000}
        />
      </div>
    </div>
  );
}
