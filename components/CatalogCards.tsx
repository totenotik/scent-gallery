"use client";
import { Grid2X2, Grid3X3, List } from "lucide-react";
import { useState, type ReactNode } from "react";
import { AddPack } from "./Basket";
import { rub, type Weight } from "./OilWeights";

type CardProps = {
  path: string;
  name: string;
  photo: ReactNode;
  rows: Weight[];
  children: ReactNode;
};

export function CatalogCard({path, name, photo, rows, children}: CardProps) {
  const [picked, pick] = useState<string>();
  const current = rows.find(v => v.variant_id === picked) ?? rows.find(v => v.stock !== 0) ?? rows[0];
  const href = picked ? path + "?variant=" + current.variant_id : path;
  return (
    <article className="listingCard">
      <a className="coverLink" href={href}>
        <div className="cardPhoto">{photo}</div>
        <h2>{name}</h2>
      </a>
      <AddPack id={current.variant_id} grams={current.mg/1000} name={name}/>
      {children}
      <div className="cardPacks">
        <div className="packOptions" role="group" aria-label={"Фасовки — " + name}>
          {rows.map(v => (
            <button type="button" key={v.variant_id}
              aria-pressed={current.variant_id === v.variant_id}
              aria-label={v.mg / 1000 + " г, " + rub(v.price) + (v.stock === 0 ? ", нет в наличии" : "")}
              data-empty={v.stock === 0}
              onClick={() => pick(v.variant_id)}>
              {v.mg / 1000} г
            </button>
          ))}
        </div>
        <div className="cardTotal" aria-live="polite" aria-atomic="true">
          <strong>{rub(current.price)}</strong>
          <span>{current.stock === 0 ? "Нет в наличии" : rub(Math.round(current.price * 1000 / current.mg)) + " / г"}</span>
        </div>
      </div>
    </article>
  );
}


const modes = [
  ["large", "Крупные карточки", Grid2X2],
  ["compact", "Компактные карточки", Grid3X3],
  ["list", "Список", List],
] as const;

export function CatalogGrid({children, initial}: {children: ReactNode; initial: string}) {
  const [mode, setMode] = useState(initial);
  return (
    <div className="catalogArea" data-view={mode}>
      {mode !== "large" && <input form="catalogFilters" type="hidden" name="view" value={mode} />}
      <div role="group" aria-label="Вид товаров" className="viewModes">
        {modes.map(([value, name, Icon]) => (
          <button key={value} type="button" aria-label={name} title={name}
            aria-pressed={mode === value} onClick={() => {
              setMode(value);
              const url = new URL(location.href);
              if (value === "large") url.searchParams.delete("view");
              else url.searchParams.set("view", value);
              window.history.replaceState(null, "", url);
            }}>
            <Icon aria-hidden />
          </button>
        ))}
      </div>
      <div className="grid">{children}</div>
    </div>
  );
}

export function TraitTabs({family, facet}: {family: string[]; facet: string[]}) {
  const [active, setActive] = useState("");
  if (!family.length && !facet.length) return null;
  const values = active === "family" ? family : facet;
  return (
    <div className="traitTabs">
      <div role="group" aria-label="Характеристики аромата">
        {([["family","Семейства",family],["facet","Оттенки",facet]] as const).map(([k, label, tags]) =>
          tags.length ? <button type="button" key={k} aria-expanded={active === k}
            onClick={() => setActive(active === k ? "" : k)}>{label}</button> : null)}
      </div>
      {active && <div className="traitValues" data-kind={active}>
        {values.map(t => <span key={t}>{t}</span>)}
      </div>}
    </div>
  );
}
