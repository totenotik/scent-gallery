"use client";

import { useState, type ReactNode } from "react";
import { AddPack, Favorite } from "./Basket";
import { rub, type Weight } from "./OilWeights";

type CardProps = {
  path: string;
  name: string;
  photo: ReactNode;
  rows: Weight[];
  children: ReactNode;
};

export function CatalogCard({ path, name, photo, rows, children }: CardProps) {
  const [picked, pick] = useState<string>();
  const current =
    rows.find((v) => v.variant_id === picked) ??
    rows.find((v) => v.stock !== 0) ??
    rows[0];
  const href = picked ? path + "?variant=" + current.variant_id : path;
  return (
    <article className="listingCard">
      <Favorite id={current.variant_id} cover />
      <a className="coverLink" href={href}>
        <div className="cardPhoto">{photo}</div>
        <h2>{name}</h2>
      </a>

      {children}
      <div className="cardPacks">
        <div
          className="packOptions"
          role="group"
          aria-label={"Фасовки — " + name}
        >
          {rows.map((v) => (
            <button
              type="button"
              key={v.variant_id}
              aria-pressed={current.variant_id === v.variant_id}
              aria-label={
                v.mg / 1000 +
                " г, " +
                rub(v.price) +
                (v.stock === 0 ? ", нет в наличии" : "")
              }
              data-empty={v.stock === 0}
              onClick={() => pick(v.variant_id)}
            >
              {v.mg / 1000} г
            </button>
          ))}
        </div>
        <div className="cardTotal" aria-live="polite" aria-atomic="true">
          <strong>{rub(current.price)}</strong>
          <AddPack
            id={current.variant_id}
            grams={current.mg / 1000}
            name={name}
          />
          <span>
            {current.stock === 0
              ? "Нет в наличии"
              : rub(Math.round((current.price * 1000) / current.mg)) + " / г"}
          </span>
        </div>
      </div>
    </article>
  );
}

export { CatalogGrid } from "./FilterGrid";
export function TraitTabs({
  family,
  facet,
}: {
  family: string[];
  facet: string[];
}) {
  const [active, setActive] = useState("");
  if (!family.length && !facet.length) return null;
  const values = active === "family" ? family : facet;
  return (
    <div className="traitTabs">
      <div role="group" aria-label="Характеристики аромата">
        {(
          [
            ["family", "Семейства", family],
            ["facet", "Оттенки", facet],
          ] as const
        ).map(([k, label, tags]) =>
          tags.length ? (
            <button
              type="button"
              key={k}
              aria-expanded={active === k}
              onClick={() => setActive(active === k ? "" : k)}
            >
              {label}
            </button>
          ) : null,
        )}
      </div>
      {!active && (
        <div className="traitValues">
          {family.slice(0, 3).map((t) => (
            <span key={t}>{t}</span>
          ))}
        </div>
      )}
      {active && (
        <div className="traitValues" data-kind={active}>
          {values.map((t) => (
            <span key={t}>{t}</span>
          ))}
        </div>
      )}
    </div>
  );
}
