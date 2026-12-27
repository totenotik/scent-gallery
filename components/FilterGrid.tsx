"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronDown, Check, Search, Grid2X2, Grid3X3, List, SlidersHorizontal, X } from "lucide-react";
import { terms, normalize, keys } from "@/lib/oil";
import { traitHighlights } from "./traitSearch";
import { CatalogCard } from "./CatalogCards";
import { CardLayout, TraitFilters } from "./GridContext";
import type { PageData } from "./catalogPage";
import { catalogQuery, category, fields, names, pageSize, parse, titles,
  type Field, type Row, type Source } from "./catalogParams";
import { SearchClear } from "./SearchClear";
import { searchForms } from "./layoutSearch";
import atlas from "./atlas.json";
import { purposes } from "./Bases";
import { tags } from "./CollectionLabels";
export function CatalogName() {
  const params = useSearchParams();
  const ids = params.getAll("category");
  return ids.length === 1 && Object.hasOwn(category, ids[0]) ? category[ids[0]] : "Все товары";
}
const thumbnails = new Map([
  [tags.new, "new"],
  [tags.hit, "popular"],
  [tags.winter, "winter"],
  [tags.spring, "spring-mini"],
  [tags.summer, "summer-mini"],
  [tags.autumn, "autumn-mini"],
]);
function Art({ field, id }: { field: Field; id: string }) {
  if (field === "category") return (
    <svg aria-hidden className="categoryIcon" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
      {id === "bases" ? (
        <path d="M10 10 5 2m7 8V1m2 9 5-8M9 10h6v3l3 2v5a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-5l3-2zM6 17h12" />
      ) : (
        <path d="M12 2C10 6 5 10 5 14.5a7 7 0 0 0 14 0C19 10 14 6 12 2ZM8.5 14.5a3.5 3.5 0 0 0 3.5 3.5" />
      )}
    </svg>
  );
  if (field === "purpose") return <i className="basesArt" aria-hidden />;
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
export function CatalogGrid({
  belowGrid,
  afterCatalog,
  data,
  source,
  initial,
  params,
  brandLogo,
  collectionTiles,
  brandBanner,
}: {
  belowGrid?: ReactNode;
  afterCatalog?: ReactNode;
  data: PageData;
  source: Source;
  initial: string;
  params: Record<string, string | string[] | undefined>;
  brandLogo?: ReactNode;
  brandBanner?: ReactNode;
  collectionTiles?: ReactNode;
}) {
  const materials = source === "bases";
  const router = useRouter();
  const purposeMenu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const menu = purposeMenu.current;
    if (!menu) return;
    function closeOutside(event: Event) {
      if (menu?.open && event.target instanceof Node && !menu.contains(event.target)) menu.open = false;
    }
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("focusin", closeOutside);
    };
  }, [materials]);
  const [mode, setMode] = useState(initial);
  const [selected, set] = useState(() => parse(params));
  const [expanded, expand] = useState<Partial<Record<Field, boolean>>>({});
  const [open, toggle] = useState(false);
  const [sidebar, showSidebar] = useState(true);
  const [search, find] = useState<Partial<Record<Field, string>>>({});
  const [quick, typeQuick] = useState(typeof params.quick === "string" ? params.quick.slice(0,120) : "");
  const [sort, setSort] = useState(typeof params.sort === "string" ? params.sort : "");
  const [page, setPage] = useState(data.page);
  const [result, receive] = useState(data);
  const [pending, wait] = useState(false);
  const [failed, fail] = useState(false);
  const request = useRef<AbortController | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => {
    request.current?.abort();
    window.clearTimeout(timer.current);
  }, []);
  const q = typeof params.q === "string" ? params.q : "";
  const highlighted = traitHighlights(quick, q);

  function load(filters:Row, order:string, text:string, delay=0) {
    request.current?.abort();
    window.clearTimeout(timer.current);
    const ctrl = new AbortController();
    request.current = ctrl;
    setPage(1);
    wait(true);
    fail(false);
    timer.current = window.setTimeout(async () => {
      try {
        const query = catalogQuery(source, filters, order, text, q);
        const res = await fetch("/api/catalog?" + query, {signal:ctrl.signal});
        if (!res.ok) throw Error();
        const rows:PageData = await res.json();
        if (!ctrl.signal.aborted) receive(rows);
      } catch {
        if (!ctrl.signal.aborted) fail(true);
      } finally {
        if (!ctrl.signal.aborted) wait(false);
      }
    }, delay);
  }
  function pageLink(n:number) {
    const query = catalogQuery(source, selected, sort, quick, q);
    const url = new URLSearchParams(query);
    url.delete("source");
    if (params.catalog === "1") url.set("catalog","1");
    if (params.collections === "1") url.set("collections","1");
    if (mode !== "large") url.set("view",mode);
    if (n > 1) url.set("page", String(n));
    const path = materials ? "/bases" : source === "brand" ? "/candlescience" : "/";
    return path + (url.size ? "?" + url : "") + "#catalog-products";
  }
  function searchFor(text:string) {
    typeQuick(text);
    const url = new URL(location.href);
    url.searchParams.delete("page");
    if (text) url.searchParams.set("quick",text);
    else url.searchParams.delete("quick");
    window.history.replaceState(null,"",url);
    load(selected,sort,text,text ? 130 : 0);
  }
  const active = fields.filter(k => !materials || k !== "purpose").flatMap((k) => selected[k].map((id) => ({ k, id })));
  function change(next: Row, view = mode, text = quick) {
    set(next);
    setMode(view);
    const url = new URL(location.href);
    if (next !== selected) {
      url.searchParams.delete("page");
      if (!text) url.searchParams.delete("quick");
      load(next,sort,text);
    }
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
  function showAll() {
    const url = new URL("/?catalog=1", location.origin);
    if (mode !== "large") url.searchParams.set("view", mode);
    if (sort) url.searchParams.set("sort", sort);
    set(parse({}));
    find({});
    typeQuick("");
    toggle(false);
    if (params.catalog === "1" && !params.q && location.pathname === "/") {
      window.history.replaceState(null, "", url);
      load(parse({}),sort,"");
    } else {
      router.push(url.pathname + url.search);
    }
  }
  function flip(k: Field, id: string) {
    const ids = selected[k];
    change({
      ...selected,
      [k]: ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id],
    });
  }
  const banners = selected.group.filter(id => Object.hasOwn(tags, id));
  if (!banners.length && selected.category.length === 1 && selected.category[0] === "oils") banners.push("all");
  const purposeOptions = materials && (
        <div className="purposeBar" role="group" aria-label="Назначение материалов">
          <button type="button" aria-pressed={!selected.purpose.length}
            onClick={()=>change({...selected,purpose:[]})}><Check aria-hidden size={15}/>Все</button>
          {keys(purposes).filter(id=>result.counts.purpose.some(([key])=>key===id)).map(id=>(
            <button type="button" key={id} aria-pressed={selected.purpose.includes(id)}
              onClick={()=>flip("purpose",id)}><Check aria-hidden size={15}/>{purposes[id]}</button>
          ))}
        </div>
  );
  const reset = () => {
    change(parse({}),mode,"");
    find({});
    typeQuick("");
  };
  return (
    <>
    <div className="catalogArea" data-view={mode}>
      {banners.length ? (
        <section className="collectionHeroes" aria-label="Выбранные подборки">
          {banners.map(id => (
            <div className="collectionHero" key={id} data-collection={id}>
              <span aria-hidden style={id === "all" ? undefined : {backgroundImage: "url(/collections/" + (id === "hit" ? "popular" : id) + "-bg.webp)"}} />
              {id !== "all" && brandLogo && <div className="collectionLogo">{brandLogo}</div>}
              <strong>{id === "all" ? "Все ароматические масла" : id === "new" ? "Новинки" : tags[id]}</strong>
            </div>
          ))}
        </section>
      ) : collectionTiles || brandBanner}
      <div className="filterBar" id="catalog-products">
        <div className="quickFind">
          <Search size={18} aria-hidden />
          <input type="search" aria-label="Быстрый поиск в каталоге"
            placeholder={materials ? "Название, CAS или артикул" : "Название, нота или оттенок"} autoComplete="off" maxLength={120}
            value={quick} onChange={event=>searchFor(event.target.value)} />
          {quick && <SearchClear clear={() => searchFor("")} />}
        </div>
        {!materials && <>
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
        </>}
        <span aria-live="polite">{pending ? "Поиск…" : "Найдено " + result.total}</span>
        <select aria-label="Сортировка" value={sort} onChange={event=>{
          const value=event.target.value;
          setSort(value);
          load(selected,value,quick);
          const url=new URL(location.href);
          url.searchParams.delete("page");
          if(value)url.searchParams.set("sort",value);
          else url.searchParams.delete("sort");
          window.history.replaceState(null,"",url);
        }}>
          <option value="">По умолчанию</option>
          <option value="az">По названию А–Я</option>
          {materials ? <option value="purpose">По назначению</option> : <>
          <option value="family">По семейству А–Я</option>
          <option value="facet">По оттенку А–Я</option>
          </>}
          <option value="cheap">Сначала дешевле</option>
          <option value="expensive">Сначала дороже</option>
        </select>
        {materials && (
          <details className="purposeSelect"
            ref={purposeMenu}
            onKeyDown={event=>{
              if (event.key==="Escape") {
                event.currentTarget.open=false;
                event.currentTarget.querySelector("summary")?.focus();
              }
            }}>
            <summary>
              <span>{selected.purpose.length===0 ? "Все назначения" :
                selected.purpose.length===1 ? purposes[selected.purpose[0]] : "Назначений: "+selected.purpose.length}</span>
              <ChevronDown size={15} aria-hidden />
            </summary>
            {purposeOptions}
          </details>
        )}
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
      {materials && (
        <div className="materialControls">{purposeOptions}</div>
      )}
      {(!!active.length) && (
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
      <div className="catalogSplit" data-sidebar={!materials && sidebar}>
        {!materials && <section
          className="filters"
          aria-label="Фильтры каталога"
          data-open={open}
        >
          {fields.map((k) => {
            const counts = new Map(result.counts[k]);
            if (k === "purpose" && !selected.category.includes("bases")) return null;
            if (k === "category" && counts.size < 2 && !params.q) return null;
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
                  {k === "category" && (
                    <label>
                      <input type="checkbox" checked={!active.length && !quick.trim() && !params.q}
                        onChange={showAll} />
                      <Grid2X2 className="categoryIcon" aria-hidden strokeWidth={1.65} />
                      Все товары
                      <small>{params.q ? "" : result.all}</small>
                    </label>
                  )}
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
                        <Art field={k} id={id} />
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
            Показать товары ({result.total})
          </button>
        </section>}
        <div className="grid" aria-busy={pending} inert={pending}>
          {failed ? <div className="noResults" role="alert">Не удалось загрузить товары.{" "}
            <button onClick={()=>load(selected,sort,quick)}>Повторить</button>
          </div> : result.items.length ? (
            <CardLayout.Provider value={{list: mode === "list", compact: mode === "compact", sidebar: !materials && sidebar}}>
              <TraitFilters.Provider value={mode !== "large" ? {selected, flip, highlighted} : null}>
                {result.items.map((item,i)=><CatalogCard key={item.product} item={item} first={i < 4 && (materials || source === "home" || !brandBanner)} secondary={i >= 2 && i < 4} />)}
              </TraitFilters.Provider>
            </CardLayout.Provider>
          ) : (
            <div className="noResults">
              {materials ? "Нет подходящих материалов." : "Нет подходящих ароматов."}{" "}
              <button onClick={reset}>Сбросить фильтры</button>
            </div>
          )}
        </div>
      </div>
      {!failed && !pending && result.total > pageSize && (
        <nav className="catalogPaging" aria-label="Страницы каталога">
          {page > 1 && <a rel="prev" href={pageLink(page-1)}>← Назад</a>}
          <span aria-current="page">{page} / {Math.ceil(result.total/pageSize)}</span>
          {page*pageSize < result.total && <a rel="next" href={pageLink(page+1)}>Далее →</a>}
        </nav>
      )}
    </div>
    {belowGrid}
    {mode === "large" && !active.length && !quick.trim() && afterCatalog}
    </>
  );
}
