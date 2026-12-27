"use client";
import { NearPicture } from "./NearPicture";
import { packLabel, unitPrice } from "./packLabel";
import { PackSelect } from "./PackSelect";
import { purposes } from "./Bases";
import { terms } from "@/lib/oil";
import { CardLayout, TraitFilters } from "./GridContext";
import type { Card } from "./cardData";
import { Droplet } from "lucide-react";
import { useContext, useState } from "react";
import { AddPack, Favorite } from "./Basket";
import { rub } from "./OilWeights";

export function CardPhoto({ id, alt, first, secondary }: { id: string; alt: string; first: boolean; secondary?: boolean }) {
  const { list, compact, sidebar } = useContext(CardLayout);
  const url = "/media/" + id + "?w=";
  // The compact photo only takes 32% of a card. In the regular grid the
  // optional filter column takes 248px on desktop. Keep eager sizes in sync.
  const widths = list ? [96, 144, 216] : [144, 216, 270, 324, 360, 432, 540, 640, 720];
  const sizes = list ? "(max-width: 700px) 50px, 76px" :
    compact ? "(max-width: 620px) 30vw, (max-width: 1150px) 15vw, 128px" :
    "(max-width: 550px) calc(47vw - 22px), (max-width: 819px) calc(47vw - 30px), " +
    "(max-width: 940px) calc(31.34vw - 34px), " +
    (sidebar
      ? "(max-width: 1079px) calc(31.34vw - 116px), (max-width: 1280px) calc(23.5vw - 96px), 205px"
      : "(max-width: 1079px) calc(31.34vw - 34px), (max-width: 1280px) calc(23.5vw - 34px), 267px");
  const srcSet = widths.map(w => url + w + " " + w + "w").join(", ");
  // Prioritize one row. On phones the third and fourth photos sit below it.
  const wideOnly = first && secondary && !compact && !list;
  const image = (
    // eslint-disable-next-line @next/next/no-img-element
    <img width={640} height={640} alt={alt} decoding="async"
      className="w-full max-w-md mx-auto object-cover rounded-xl mb-5"
      loading={first && !wideOnly ? "eager" : "lazy"} fetchPriority={wideOnly ? "auto" : first ? "high" : "low"}
      sizes={first ? sizes : "auto, " + sizes}
      srcSet={srcSet}
      src={url + widths[0]} />
  );
  if (!first && !secondary) return <NearPicture row>{image}</NearPicture>;
  return <>
    {wideOnly && <link rel="preload" as="image" media="(min-width: 551px)"
      imageSrcSet={srcSet} imageSizes={sizes} fetchPriority="high" />}
    {image}
  </>;
}

export function CatalogCard({item, first = false, secondary, position}: {
  item: Card; first?: boolean; secondary?: boolean; position?: number;
}) {
  const {name, rows, material, product, cover, alt, family, facet, purpose} = item;
  const path = "/oils/" + product;
  const { list } = useContext(CardLayout);
  const [picked, pick] = useState<string>();
  const current =
    rows.find((v) => v.variant_id === picked) ??
    rows.find((v) => v.stock !== 0) ??
    rows[0];
  const choice = {id:current.variant_id, product, name, cover, material, price:current.price,
    mg:current.mg, ml:current.ml, stock:current.stock};
  const href = picked ? path + "?variant=" + current.variant_id : path;
  return (
    <article className="listingCard" {...(position ? {
      itemProp: "itemListElement", itemScope: true, itemType: "https://schema.org/ListItem",
    } : {})}>
      {position && <meta itemProp="position" content={String(position)} />}
      {!list && <Favorite id={current.variant_id} choice={choice} cover />}
      <a className="coverLink" href={href} itemProp={position ? "url" : undefined}>
        <div className="cardPhoto">{cover ? <CardPhoto id={cover} alt={alt} first={first} secondary={secondary} /> : <Droplet aria-hidden />}</div>
        {position ? <h3 itemProp="name">{name}</h3> : <h2>{name}</h2>}
      </a>

      <TraitTabs purpose={purpose} family={family} facet={facet} />
      <div className="cardPacks">
        <div
          className="packOptions" data-material={material || undefined}
          role="group"
          aria-label={"Фасовки — " + name}
        >
          {!material && rows.length > 5 ? <PackSelect rows={rows} value={current.variant_id} label={"Фасовка и цена · " + name}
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
          {list && <Favorite id={current.variant_id} choice={choice} cover />}
          <AddPack
            choice={choice}
            size={packLabel(current)}
            name={name}
          />
          <span>{unitPrice(current)}</span>
        </div>
      </div>
    </article>
  );
}


export function TraitTabs({
  purpose,
  family,
  facet,
}: {
  purpose: string[];
  family: string[];
  facet: string[];
}) {
  const filters = useContext(TraitFilters);
  const { list } = useContext(CardLayout);
  const [expanded, setExpanded] = useState(false);
  if (!filters || list) return null;
  if (purpose.length) return (
    <div className="traitValues materialTags" role="group" aria-label="Назначение">
      {purpose.map(id => (
        <button type="button" key={id} data-purpose={id}
          data-match={filters.highlighted(purposes[id]) || undefined}
          aria-pressed={filters.selected.purpose.includes(id)}
          onClick={() => filters.flip("purpose",id)}>{purposes[id]}</button>
      ))}
    </div>
  );
  if (!family.length && !facet.length) return null;
  const tags = [
    ...family.slice(0, 2).map(id => ({kind:"family" as const, id})),
    ...facet.map(id => ({kind:"facet" as const, id})),
    ...family.slice(2).map(id => ({kind:"family" as const, id})),
  ];
  const ordered = tags.sort((a, b) =>
    Number(filters.highlighted(terms[b.kind][b.id])) - Number(filters.highlighted(terms[a.kind][a.id]))
  );
  const shown = ordered.filter(({kind,id}, i) =>
    expanded || i < 3 || filters.selected[kind].includes(id) || filters.highlighted(terms[kind][id])
  );
  return (
    <div className="traitTabs">
      <div className="traitValues" role="group" aria-label="Характеристики аромата">
        {shown.map(({kind,id}) => (
          <button type="button" key={kind+id} data-kind={kind}
            data-match={filters.highlighted(terms[kind][id]) || undefined}
            aria-pressed={filters.selected[kind].includes(id)}
            title={(kind === "family" ? "Семейство · " : "Оттенок · ") + terms[kind][id]}
            onClick={() => filters.flip(kind,id)}>{terms[kind][id]}</button>
        ))}
        {(expanded || shown.length < tags.length) && <button type="button"
          className="traitMore" aria-expanded={expanded}
          aria-label={expanded ? "Свернуть характеристики" : "Все характеристики"}
          onClick={() => setExpanded(!expanded)}>{expanded ? "Свернуть" : "+"+(tags.length-shown.length)}</button>}
      </div>
    </div>
  );
}
