"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import { Droplet } from "lucide-react";
import { Favorite, SearchBasket } from "./Basket";
import type { searchHit } from "./searchHit";


export type Hit = ReturnType<typeof searchHit>;
const groups = [
  ["all", "Все товары", "all-480"],
  ["oils", "Ароматические масла", "category-oils"],
  ["bases-additives", "Основы и добавки", "category-bases"],
  ["new", "Новинки", "new"],
  ["hit", "Популярное", "popular"],
  ["winter", "Зимние", "winter"],
  ["spring", "Весенние", "spring-mini"],
  ["summer", "Летние", "summer-mini"],
  ["autumn", "Осенние", "autumn-mini"],
];
export default function SearchResults({
  query,
  change,
}: {
  query: string;
  change: (q: string) => void;
}) {
  const [attempt, retry] = useState(0);
  const [group, select] = useState("all");
  const [result, show] = useState<{
    key:string; items:Hit[]; total:number; failed?:boolean; offset:number;
  }>();
  const key = new URLSearchParams({q:query,group}).toString();
  const [next, setNext] = useState({key,offset:0});
  if (next.key !== key) setNext({key,offset:0});
  const offset = next.key === key ? next.offset : 0;
  useEffect(() => {
    const ctrl = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch("/api/search?full=1&offset="+offset+"&"+key,{signal:ctrl.signal});
        if (!res.ok) throw Error();
        const batch:{items:Hit[];total:number} = await res.json();
        if (ctrl.signal.aborted) return;
        show(prev => {
          const rows = offset && prev?.key===key ? prev.items.slice(0,offset) : [];
          const items = [...new Map([...rows,...batch.items].map(x=>[x.id,x])).values()];
          return {key,items,total:batch.total,offset};
        });
      } catch {
        if (!ctrl.signal.aborted) show(prev => offset && prev?.key === key
          ? {...prev,failed:true}
          : {key,items:[],total:0,failed:true,offset});
      }
    }, query && !offset ? 100 : 0);
    return () => { ctrl.abort(); window.clearTimeout(timer); };
  },[key,offset,query,attempt]);
  const data = result?.key===key ? result : null;
  const items = data?.items ?? [];
  return (
    <>
      <div className="examples">
        Например
        {["Ваниль", "Корица", "Ель", "Апельсин"].map((s) => (
          <button
            type="button"
            key={s}
            onClick={() => {
              select("all");
              change(s);
            }}
          >
            {s}
          </button>
        ))}
      </div>
      <div className="findGroups" role="group" aria-label="Категории и подборки">
        {groups.map(([id, label, image]) => (
          <button
            key={id}
            type="button"
            aria-pressed={group === id}
            onClick={() => select(id)}
          >
            <Image
              unoptimized
              src={"/collections/" + image + ".webp"}
              alt=""
              width={40}
              height={40}
            />
            <span>{label}</span>
          </button>
        ))}
      </div>
      <div className="findHeading">
        <h2>{query ? "Результаты поиска" : groups.find(([id]) => id === group)?.[1]}</h2>
        <span role="status">
          {!data
            ? "Ищем…"
            : data.failed
              ? "Ошибка загрузки"
              : "Найдено " + data.total}
        </span>
      </div>
      {data && !data.failed && !items.length && (
        <p>
          Ничего не найдено.{" "}
          <button
            className="clearFind"
            onClick={() => {
              select("all");
              change("");
            }}
          >
            Сбросить поиск
          </button>
        </p>
      )}
      <div
        className="suggest"
        onKeyDown={(e) => {
          if (!["ArrowDown", "ArrowUp"].includes(e.key)) return;
          const links = [...e.currentTarget.querySelectorAll("a")];
          const i = links.indexOf(e.target as HTMLAnchorElement);
          if (i < 0) return;
          e.preventDefault();
          if (i === 0 && e.key === "ArrowUp")
            e.currentTarget.closest("dialog")?.querySelector("input")?.focus();
          else links[i + (e.key === "ArrowDown" ? 1 : -1)]?.focus();
        }}
      >
        {items.map((x) => (
          <article className="searchHit" key={x.id}>
            <a href={x.path}>
              {x.cover ? (
                <span className="searchPhoto">
                  <Image
                    unoptimized
                    src={"/media/" + x.cover + "?w=324"}
                    fetchPriority="low"
                    width={324}
                    height={405}
                    alt=""
                  />
                </span>
              ) : (
                <Droplet aria-hidden />
              )}
              <span>{x.name}</span>
            </a>
            <Favorite id={x.id} choice={{...x,price:x.cents,cover:x.cover ?? ""}} cover />
            <div>
              <span>
                {x.price}
                <small>{x.weight}</small>
              </span>
              <SearchBasket choice={{...x,price:x.cents,cover:x.cover ?? ""}} label={x.name + " " + x.weight} />
            </div>
          </article>
        ))}
      </div>
      {data?.failed && (
        <p role="alert">Не удалось загрузить товары.{" "}
          <button type="button" className="clearFind" onClick={() => {
            show({...data,failed:false});
            retry(n => n+1);
          }}>Повторить</button>
        </p>
      )}
      {data && !data.failed && items.length < data.total && (
        <button type="button" className="clearFind" disabled={data.offset !== offset}
          onClick={()=>setNext({key,offset:items.length})}>
          {data.offset !== offset ? "Загрузка…" : "Показать ещё"}
        </button>
      )}
    </>
  );
}
