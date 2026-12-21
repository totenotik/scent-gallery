"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import { Droplet } from "lucide-react";
import { Favorite, SearchBasket } from "./Basket";
import type { groupedHit } from "./searchHit";
import "./search-screen.css";

export type Hit = ReturnType<typeof groupedHit>;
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
  hits,
  query,
  change,
}: {
  hits?: Hit[];
  query: string;
  change: (q: string) => void;
}) {
  const [group, select] = useState("all");
  const [result, show] = useState<{
    query: string;
    items: Hit[];
    failed?: boolean;
  }>();
  useEffect(() => {
    if (!query && hits) return;
    const ctrl = new AbortController();
    fetch("/api/search?full=1&q=" + encodeURIComponent(query), {
      signal: ctrl.signal,
    })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((items) => {
        if (!ctrl.signal.aborted) show({ query, items });
      })
      .catch(() => {
        if (!ctrl.signal.aborted) show({ query, items: [], failed: true });
      });
    return () => ctrl.abort();
  }, [query, hits]);
  const data = !query && hits ? {query,items:hits,failed:false} : result?.query === query ? result : null;
  const items =
    data?.items.filter((x) => group === "all" || (group === "oils" ? !x.groups.includes("bases-additives") : x.groups.includes(group))) ||
    [];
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
              : "Найдено " + items.length}
        </span>
      </div>
      {data && !items.length && (
        <p>
          {data.failed
            ? "Не удалось загрузить товары. "
            : "Ничего не найдено. "}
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
            <Favorite id={x.id} cover />
            <div>
              <span>
                {x.price}
                <small>{x.weight}</small>
              </span>
              <SearchBasket id={x.id} label={x.name + " " + x.weight} />
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
