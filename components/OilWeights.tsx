"use client";
import { packLabel, unitPrice } from "./packLabel";
import { PackSelect } from "./PackSelect";
import { PackActions } from "./Basket";
import { useState } from "react";
import type { Product } from "@/lib/catalog";

export type Weight = Pick<
  Product["variants"][number],
  "variant_id" | "mg" | "ml" | "price" | "stock"
>;
export const rub = (n: number) => (n / 100).toLocaleString("ru-RU") + " ₽";

export default function OilWeights({
  rows,
  material,
  variant,
}: {
  rows: Weight[];
  material: boolean;
  variant?: string;
}) {
  const [id, setId] = useState(
    variant ?? rows.find((v) => v.stock !== 0)?.variant_id,
  );
  const selected = rows.find((v) => v.variant_id === id) ?? rows[0];
  if (!selected) return null;
  const { price } = selected;
  function pick(v: Weight) {
    setId(v.variant_id);
    const url = new URL(window.location.href);
    url.searchParams.set("variant", v.variant_id);
    window.history.replaceState(null, "", url);
  }
  return (
    <div className="packPanel">
      {id && id !== selected.variant_id && (
        <p role="status">
          Запрошенная фасовка недоступна. Показана другая фасовка.
        </p>
      )}
      <div className="weightHeading">
        <h2>Выберите фасовку</h2>
        <small aria-live="polite">
          {selected.stock === 0 ? "Нет в наличии" : "В наличии"}
        </small>
        {unitPrice(selected) && (
          <span className="unitPrice" aria-live="polite">
            {unitPrice(selected)}
          </span>
        )}
      </div>
      {!material && rows.length > 5 ? (
        <PackSelect
          rows={rows}
          value={selected.variant_id}
          label="Фасовка и цена"
          identify={(v) => v.variant_id}
          onPick={pick}
        />
      ) : (
        <div className="weights" data-material={material || undefined} role="group" aria-label="Фасовки">
          {rows.map((v) => (
            <button
              type="button"
              key={v.variant_id}
              aria-pressed={selected.variant_id === v.variant_id}
              onClick={() => pick(v)}
            >
              <strong>{packLabel(v)}</strong>
              <b>{v.price ? rub(v.price) : "Цена не задана"}</b>
              {v.stock !== null && (
                <small>{v.stock ? "В наличии" : "Нет в наличии"}</small>
              )}
            </button>
          ))}
        </div>
      )}
      <PackActions
        id={selected.variant_id}
        size={packLabel(selected)}
        price={price}
      />
    </div>
  );
}
