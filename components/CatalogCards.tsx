"use client";
import { packLabel, unitPrice } from "./packLabel";
import { PackSelect } from "./PackSelect";

import { ListView } from "./FilterGrid";
import { useContext, useState, type ReactNode } from "react";
import { AddPack, Favorite } from "./Basket";
import { rub, type Weight } from "./OilWeights";

export function CardPhoto({ id, alt, first }: { id: string; alt: string; first: boolean }) {
  const list = useContext(ListView);
  const url = "/media/" + id + "?w=";
  const widths = list ? [144, 360] : [324, 360, 540, 720];
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img width={640} height={640} alt={alt} decoding="async"
      className="w-full max-w-md mx-auto object-cover rounded-xl mb-5"
      loading={first ? "eager" : "lazy"} fetchPriority={first ? "high" : "auto"}
      sizes={list ? "(max-width: 700px) 50px, 76px" :
        "(max-width: 550px) calc(47vw - 22px), (max-width: 700px) 46vw, (max-width: 940px) 30vw, (max-width: 1300px) 23vw, 21vw"}
      srcSet={widths.map(w => url + w + " " + w + "w").join(", ")}
      src={url + widths[0]} />
  );
}

type CardProps = {
  path: string;
  name: string;
  photo: ReactNode;
  rows: Weight[];
  children: ReactNode;
};

export function CatalogCard({ path, name, photo, rows, children }: CardProps) {
  const list = useContext(ListView);
  const [picked, pick] = useState<string>();
  const current =
    rows.find((v) => v.variant_id === picked) ??
    rows.find((v) => v.stock !== 0) ??
    rows[0];
  const href = picked ? path + "?variant=" + current.variant_id : path;
  return (
    <article className="listingCard">
      {!list && <Favorite id={current.variant_id} cover />}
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
          {rows.length > 5 ? <PackSelect rows={rows} value={current.variant_id} label={"Фасовка и цена · " + name}
            identify={v => v.variant_id} onPick={v => pick(v.variant_id)} /> : rows.map((v) => (
            <button
              type="button"
              key={v.variant_id}
              aria-pressed={current.variant_id === v.variant_id}
              aria-label={
                packLabel(v) + ", " +
                rub(v.price) +
                (v.stock === 0 ? ", нет в наличии" : "")
              }
              data-empty={v.stock === 0}
              onClick={() => pick(v.variant_id)}
            >
              {packLabel(v)}
            </button>
          ))}
        </div>
        <div className="cardTotal" aria-live="polite" aria-atomic="true">
          <strong>{rub(current.price)}</strong>
          {list && <Favorite id={current.variant_id} cover />}
          <AddPack
            id={current.variant_id}
            size={packLabel(current)}
            name={name}
          />
          <span>
            {current.stock === 0
              ? "Нет в наличии"
              : unitPrice(current)}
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
