"use client";
import { Children, useState, type ReactNode } from "react";
import { Grid2X2, Grid3X3, List, SlidersHorizontal, X } from "lucide-react";
import { terms, normalize, keys } from "@/lib/oil";
import { tags } from "./CollectionLabels";
const titles = {
  group: "Подборки",
  family: "Семейства",
  facet: "Оттенки",
  note: "Ноты",
};
type Field = keyof typeof titles;
type Row = Record<Field, string[]>;
const fields = keys(titles);
const names = { ...terms, group: tags };
const tiles = [
  /амбр|янтар|бензоин|смолист/,
  /ванил/,
  /сахар/,
  /апельс|цедр|цитрус/,
  /гвозд|прян/,
  /тонка/,
  /вишн|череш/,
  /кориц|коричн/,
  /смород/,
  /мускус|пудр/,
  /ябло/,
  /дуб(?!овый мох)/,
  /имбир/,
  /карам|гурман/,
  /кедр|древес|сандал|^уд/,
  /клубник|клубнич/,
  /малин/,
  /морская соль|минерал/,
  /^слив(а|ов)/,
  /фрез/,
  /эвкалипт|камфор/,
  /хвой|вечноз|^ель|елов|сосн|пихт|кипарис|зима/,
  /мят/,
  /лаванд|ароматич/,
  /пачули|зелен/,
  /табач|табака/,
  /дым/,
  /мох|мшист|землист/,
  /кожан|кожа/,
  /лактон|молоч|сливоч/,
  /грейпфрут/,
  /миндал/,
  /кардам/,
  /базилик|травян/,
  /цветоч|розов/,
  /груш|фрукт/,
];
const ingredients = [
  /бальзам|смолист/,
  /водн/,
  /алкогол/,
  /алоэ/,
  /анис/,
  /бергамот/,
  /бренди/,
  /винн|вино/,
  /виски/,
  /выпеч/,
  /душистый перец/,
  /ежеви/,
  /жарен/,
  /изюм/,
  /кокос/,
  /кориандр/,
  /кофе/,
  /маслянист/,
  /^масло$|сливоч/,
  /мед/,
  /молоко/,
  /^морской$/,
  /мускат/,
  /озон/,
  /пальм/,
  /попкорн/,
  /пралине/,
  /фенхел/,
  /шалфе/,
  /шафран/,
  /ягодн/,
  /пирога/,
];
const thumbnails = new Map([
  [tags.new, "new"],
  [tags.hit, "popular"],
  [tags.winter, "winter"],
  [tags.spring, "spring-bg"],
  [tags.summer, "summer-bg"],
  [tags.autumn, "autumn-bg"],
]);
function Art({ label }: { label: string }) {
  const thumb = thumbnails.get(label);
  if (thumb)
    return (
      <i
        aria-hidden
        style={{
          background: "right center / cover url(/collections/" + thumb + ".webp)",
        }}
      />
    );
  const value = normalize(label);
  const extra = ingredients.findIndex((r) => r.test(value));
  if (extra >= 0)
    return (
      <i
        aria-hidden
        style={{
          backgroundImage: "url(/collections/ingredients.webp)",
          backgroundSize: "800% 400%",
          backgroundPosition:
            ((extra % 8) * 100) / 7 +
            "% " +
            (Math.floor(extra / 8) * 100) / 3 +
            "%",
        }}
      />
    );
  const i = tiles.findIndex((r) => r.test(value));
  return (
    <i
      aria-hidden
      style={
        i < 0
          ? { background: "center / cover url(/collections/all-bg.webp)" }
          : {
              backgroundPosition:
                (i % 6) * 20 + "% " + Math.floor(i / 6) * 20 + "%",
            }
      }
    />
  );
}
const modes = [
  ["large", "Крупные карточки", Grid2X2],
  ["compact", "Компактные карточки", Grid3X3],
  ["list", "Список", List],
] as const;
function parse(params: Record<string, string | string[] | undefined>) {
  return Object.fromEntries(
    fields.map((k) => [
      k,
      [...new Set([params[k] ?? [], k === "group" ? params.season ?? [] : []].flat().filter(Boolean))],
    ]),
  ) as Row;
}
export function CatalogGrid({
  children,
  initial,
  params,
  facets,
  sortRows,
}: {
  children: ReactNode;
  initial: string;
  params: Record<string, string | string[] | undefined>;
  facets: Row[];
  sortRows: {name:string;price:number}[];
}) {
  const [mode, setMode] = useState(initial);
  const [selected, set] = useState(() => parse(params));
  const [expanded, expand] = useState<Partial<Record<Field, boolean>>>({});
  const [open, toggle] = useState(false);
  const [sidebar, showSidebar] = useState(true);
  const [search, find] = useState<Partial<Record<Field, string>>>({});
  const active = fields.flatMap((k) => selected[k].map((id) => ({ k, id })));
  function change(next: Row, view = mode) {
    set(next);
    setMode(view);
    const url = new URL(location.href);
    url.searchParams.delete("season");
    for (const k of fields) {
      url.searchParams.delete(k);
      for (const id of next[k]) {
        const seasonal = k === "group" && id !== "winter" && Object.hasOwn(terms.season, id);
        url.searchParams.append(seasonal ? "season" : k, id);
      }
    }
    if (view === "large") url.searchParams.delete("view");
    else url.searchParams.set("view", view);
    window.history.replaceState(null, "", url);
  }
  function flip(k: Field, id: string) {
    const ids = selected[k];
    change({
      ...selected,
      [k]: ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id],
    });
  }
  const match = (row: Row, skip?: Field) =>
    fields.every(
      (k) =>
        k === skip ||
        !selected[k].length ||
        selected[k].some((id) => row[k].includes(id)),
    );
  const [sort, setSort] = useState(typeof params.sort === "string" ? params.sort : "");
  const visible = Children.toArray(children)
    .map((child,i)=>({child,row:sortRows[i],facet:facets[i]}))
    .filter(({facet})=>match(facet))
    .sort(({row:a},{row:b})=>{
      if(sort==="az")return a.name.localeCompare(b.name,"ru");
      if(sort==="cheap")return a.price-b.price;
      if(sort==="expensive")return b.price-a.price;
      return 0;
    }).map(({child})=>child);
  const reset = () => {
    change(parse({}));
    find({});
  };
  return (
    <div className="catalogArea" data-view={mode}>
      <div className="filterBar">
        <button
          className="filterTrigger"
          aria-expanded={open}
          onClick={() => toggle(!open)}
        >
          <SlidersHorizontal />
          Фильтры
        </button>
        <button
          className="filterTrigger desktopToggle"
          aria-expanded={sidebar}
          onClick={() => showSidebar(!sidebar)}
        >
          <SlidersHorizontal />
          Фильтры
        </button>
        <span aria-live="polite">Найдено {visible.length}</span>
        <select aria-label="Сортировка" value={sort} onChange={event=>{
          const value=event.target.value;
          setSort(value);
          const url=new URL(location.href);
          if(value)url.searchParams.set("sort",value);
          else url.searchParams.delete("sort");
          window.history.replaceState(null,"",url);
        }}>
          <option value="">По умолчанию</option>
          <option value="az">По названию А–Я</option>
          <option value="cheap">Сначала дешевле</option>
          <option value="expensive">Сначала дороже</option>
        </select>
        <div role="group" aria-label="Вид товаров" className="viewModes">
          {modes.map(([value, name, Icon]) => (
            <button
              key={value}
              type="button"
              aria-label={name}
              title={name}
              aria-pressed={mode === value}
              onClick={() => change(selected, value)}
            >
              <Icon aria-hidden />
            </button>
          ))}
        </div>
      </div>
      {!!active.length && (
        <div className="selections">
          {active.map(({ k, id }) => (
            <button key={k + id} onClick={() => flip(k, id)}>
              {Object.hasOwn(names[k], id) ? names[k][id] : "Нет в справочнике"}
              <X />
            </button>
          ))}
          <button onClick={reset}>Сбросить</button>
        </div>
      )}
      <div className="catalogSplit" data-sidebar={sidebar}>
        <section
          className="filters"
          aria-label="Фильтры каталога"
          data-open={open}
        >
          {fields.map((k) => {
            const counts = new Map<string, number>();
            for (const row of facets)
              for (const id of new Set(row[k]))
                counts.set(id, (counts.get(id) || 0) + Number(match(row, k)));
            const ids =
              k === "group"
                ? keys(tags)
                : [...counts.keys()].sort((a, b) =>
                    names[k][a].localeCompare(names[k][b], "ru"),
                  );
            if (!ids.length) return null;
            const options = ids.filter((id) =>
              normalize(names[k][id]).includes(normalize(search[k] || "")),
            );
            return (
              <details key={k} open>
                <summary>{titles[k]}</summary>
                {(k === "facet" || k === "note") && (
                  <input
                    type="search"
                    aria-label={"Поиск · " + titles[k]}
                    placeholder={k === "note" ? "Найти ноту" : "Найти оттенок"}
                    value={search[k] || ""}
                    onChange={(e) => find({ ...search, [k]: e.target.value })}
                  />
                )}
                <div className="choices">
                  {options.slice(0, expanded[k] ? undefined : 8).map((id) => {
                    const checked = selected[k].includes(id);
                    return (
                      <label key={id}>
                        <input
                          type="checkbox"
                          name={k}
                          value={id}
                          checked={checked}
                          disabled={!checked && !counts.get(id)}
                          onChange={() => flip(k, id)}
                        />
                        <Art label={names[k][id]} />
                        {names[k][id]}
                        <small>{counts.get(id) || 0}</small>
                      </label>
                    );
                  })}
                  {!options.length && "Нет совпадений"}
                </div>
                {options.length > 8 && (
                  <button
                    type="button"
                    className="moreOptions"
                    aria-expanded={!!expanded[k]}
                    onClick={() => expand({ ...expanded, [k]: !expanded[k] })}
                  >
                    {expanded[k]
                      ? "Свернуть"
                      : "Показать все (" + options.length + ")"}
                  </button>
                )}
              </details>
            );
          })}
          <button className="filterTrigger" onClick={() => toggle(false)}>
            Показать товары ({visible.length})
          </button>
        </section>
        <div className="grid">
          {visible.length ? (
            visible
          ) : (
            <div className="noResults">
              Нет подходящих ароматов.{" "}
              <button onClick={reset}>Сбросить фильтры</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
