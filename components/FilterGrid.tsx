"use client";
import { useMemo, Children, createContext, useState, type ReactNode } from "react";
import { Search, Grid2X2, Grid3X3, List, SlidersHorizontal, X } from "lucide-react";
import { terms, normalize, keys } from "@/lib/oil";
import { exactRows } from "./exactSearch";
import { SearchClear } from "./SearchClear";
import { similarQuery } from "./similar";
import { searchForms } from "./layoutSearch";
import atlas from "./atlas.json";
import { tags } from "./CollectionLabels";
export const ListView = createContext(false);
type Trait = "family" | "facet";
export const TraitFilters = createContext<{
  selected: Record<Trait, string[]>;
  flip: (field: Trait, id: string) => void;
} | null>(null);
const titles = {
  category: "Категории",
  group: "Подборки",
  brand: "Бренды",
  family: "Семейства",
  facet: "Оттенки",
  note: "Ноты",
};
type Field = keyof typeof titles;
type Row = Record<Field, string[]>;
const fields = keys(titles);
const brands: Record<string, string> = { cs: "CandleScience" };
const category: Record<string,string> = { oils: "Ароматические масла", bases: "Основы и добавки" };
const names = { ...terms, category, group: tags, brand: brands };
const thumbnails = new Map([
  [tags.new, "new"],
  [tags.hit, "popular"],
  [tags.winter, "winter"],
  [tags.spring, "spring-mini"],
  [tags.summer, "summer-mini"],
  [tags.autumn, "autumn-mini"],
]);
function Art({ field, id }: { field: Field; id: string }) {
  if (field === "category") return <Art field="note" id={id === "bases" ? "n007" : "n022"} />;
  if (field === "brand") return <i className="brandInitial" aria-hidden>Cs</i>;
  if (field === "group") {
    const thumb = thumbnails.get(tags[id]);
    return <i aria-hidden style={{background: "right center / cover url(/collections/" + thumb + ".webp)"}} />;
  }
  const slots: Record<string, number> = atlas[field];
  const index = slots[id];
  if (typeof index !== "number") return <i className="termInitial" aria-hidden>{names[field][id]?.[0]}</i>;
  return <i aria-hidden data-slot={index} style={{
    backgroundImage:"url(/collections/atlas.webp)",
    backgroundSize:"1500% 1200%",
    backgroundPosition: ((index%15)*100/14)+"% "+(Math.floor(index/15)*100/11)+"%",
  }}/>;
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
  categoryArt,
  sortRows,
  brandLogo,
  collectionTiles,
}: {
  children: ReactNode;
  initial: string;
  params: Record<string, string | string[] | undefined>;
  facets: Row[];
  categoryArt?: Record<string, string | null | undefined>;
  brandLogo?: ReactNode;
  collectionTiles?: ReactNode;
  sortRows: {name:string;price:number;skus:string[]}[];
}) {
  const [mode, setMode] = useState(initial);
  const [selected, set] = useState(() => parse(params));
  const [expanded, expand] = useState<Partial<Record<Field, boolean>>>({});
  const [open, toggle] = useState(false);
  const [sidebar, showSidebar] = useState(true);
  const [search, find] = useState<Partial<Record<Field, string>>>({});
  const [quick, typeQuick] = useState("");
  const index = useMemo(() => sortRows.map((row,i) => normalize([
    row.name, ...row.skus,
    ...fields.flatMap(k => facets[i][k].map(id=>names[k][id])),
  ].join(" "))), [sortRows,facets]);
  const words = normalize(quick).split(" ").filter(Boolean).map(searchForms);
  const direct = words.length ? exactRows(sortRows, quick, row => row.skus) : undefined;
  const preferred = new Set(direct);
  const exact = direct ? new Set(facets.filter((_, i) => preferred.has(sortRows[i]))) : words.length ? new Set(facets.filter((_,i) =>
    words.every(forms => forms.some(word=>index[i].includes(word)))
  )) : null;
  const near = similarQuery(quick);
  const hits = exact?.size === 0 ? new Set(facets.filter((_,i) => near(index[i]))) : exact;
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
    (!hits || hits.has(row)) && fields.every(
      (k) =>
        k === skip ||
        !selected[k].length ||
        selected[k].some((id) => row[k].includes(id)),
    );
  const [sort, setSort] = useState(typeof params.sort === "string" ? params.sort : "");
  const visible = Children.toArray(children)
    .map((child,i)=>({child,row:sortRows[i],facet:facets[i]}))
    .filter(({facet})=>match(facet))
    .sort(({row:a,facet:fa},{row:b,facet:fb})=>{
      if (sort === "family" || sort === "facet") {
        const first = names[sort][fa[sort][0]], second = names[sort][fb[sort][0]];
        if (!first || !second) return Number(!!second) - Number(!!first);
        return first.localeCompare(second, "ru") || a.name.localeCompare(b.name, "ru");
      }
      if(sort==="az")return a.name.localeCompare(b.name,"ru");
      if(sort==="cheap")return a.price-b.price;
      if(sort==="expensive")return b.price-a.price;
      return 0;
    }).map(({child})=>child);
  const banners = selected.group.filter(id => Object.hasOwn(tags, id));
  if (!banners.length && collectionTiles && params.catalog === "1") banners.push("all");
  const reset = () => {
    change(parse({}));
    find({});
    typeQuick("");
  };
  return (
    <div className="catalogArea" data-view={mode}>
      {banners.length ? (
        <section className="collectionHeroes" aria-label="Выбранные подборки">
          {banners.map(id => (
            <div className="collectionHero" key={id} data-collection={id}>
              <span aria-hidden style={{backgroundImage: "url(/collections/" + (id === "hit" ? "popular" : id) + "-bg.webp)"}} />
              <strong>{id === "all" ? "Все ароматические масла" : id === "new" ? "Новинки" : tags[id]}</strong>
            </div>
          ))}
        </section>
      ) : collectionTiles}
      <div className="filterBar">
        {brandLogo && <h1 className="filterBrand">{brandLogo}</h1>}
        <div className="quickFind">
          <Search size={18} aria-hidden />
          <input type="search" aria-label="Быстрый поиск в каталоге"
            placeholder="Название, нота или оттенок" autoComplete="off" maxLength={120}
            value={quick} onChange={event=>typeQuick(event.target.value)} />
          {quick && <SearchClear clear={() => typeQuick("")} />}
        </div>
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
          <option value="family">По семейству А–Я</option>
          <option value="facet">По оттенку А–Я</option>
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
            for (const row of facets) {
              const include = Number(match(row, k));
              for (const id of new Set(row[k]))
                counts.set(id, (counts.get(id) || 0) + include);
            }
            if (k === "category" && counts.size < 2) return null;
            const ids =
              k === "group"
                ? keys(tags)
                : [...counts.keys()].sort((a, b) =>
                    names[k][a].localeCompare(names[k][b], "ru"),
                  );
            if (!ids.length) return null;
            const query = normalize(search[k] || "");
            const options = query
              ? ids.filter(id => searchForms(query).some(form=>normalize(names[k][id]).includes(form)))
              : ids;
            return (
              <details key={k} open>
                <summary>{titles[k]}</summary>
                {(k === "facet" || k === "note") && (
                  <div className="facetFind"><input
                    type="search"
                    aria-label={"Поиск · " + titles[k]}
                    placeholder={k === "note" ? "Найти ноту" : "Найти оттенок"}
                    value={search[k] || ""}
                    onChange={(e) => find({ ...search, [k]: e.target.value })}
                  />{search[k] && <SearchClear label={"Очистить поиск · " + titles[k]} clear={() => find({...search,[k]:""})} />}</div>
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
                        {k === "category" && categoryArt?.[id] ?
                          <i aria-hidden style={{background: "center / cover url(/media/" + categoryArt[id] + "?w=144)"}} /> :
                          <Art field={k} id={id} />}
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
            <ListView.Provider value={mode === "list"}>
              <TraitFilters.Provider value={mode === "compact" ? {selected, flip} : null}>{visible}</TraitFilters.Provider>
            </ListView.Provider>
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
