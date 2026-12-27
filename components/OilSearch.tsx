"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";

import { SearchBasket } from "./Basket";
import type { searchHit } from "./searchHit";

type Hit = ReturnType<typeof searchHit>;

export default function OilSearch({
  initial = "",
  suggestions,
}: {
  initial?: string;
  suggestions?: Hit[];
}) {
  const [hits, setHits] = useState<Hit[] | null>(null);
  const [value, setValue] = useState(initial);
  const request = useRef<AbortController | null>(null);
  const menu = useRef<HTMLDetailsElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const element = menu.current;
    function outside(e: Event) {
      if (element?.open && !element.contains(e.target as Node)) element.open = false;
    }
    if (element) {
      document.addEventListener("pointerdown", outside);
      document.addEventListener("focusin", outside);
    }
    return () => {
      request.current?.abort();
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, []);

  function reset() {
    request.current?.abort();
    setHits(null);
  }
  async function suggest(query: string) {
    reset();
    if (!query.trim()) return;
    const controller = new AbortController();
    request.current = controller;
    try {
      const r = await fetch("/api/search?q=" + encodeURIComponent(query), {
        signal: controller.signal,
      });
      if (!r.ok) return;
      const data = await r.json();
      if (!controller.signal.aborted) setHits(data);
    } catch {
      /* Native form submission remains available. */
    }
  }

  const items = value.trim() ? hits : suggestions;
  const form = (
    <form
      className="oilSearch"
      action="/"
      role="search"
      onBlur={e => {
        if (!suggestions && !e.currentTarget.contains(e.relatedTarget)) reset();
      }}
      onKeyDown={e => {
        if (e.key === "Escape") {
          e.preventDefault();
          reset();
          if (menu.current) {
            menu.current.open = false;
            menu.current.querySelector("summary")?.focus();
          }
        }
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          const options = [input.current, ...e.currentTarget.querySelectorAll<HTMLAnchorElement>(".suggest a")];
          const index = options.findIndex(item => item === e.target);
          if (index >= 0 && options.length > 1) {
            e.preventDefault();
            options[(index + (e.key === "ArrowDown" ? 1 : -1) + options.length) % options.length]?.focus();
          }
        }
      }}
    >
      <button aria-label="Найти"><Search /></button>
      <input
        ref={input}
        type="search"
        name="q"
        value={value}
        onChange={e => {
          setValue(e.target.value);
          suggest(e.target.value);
        }}
        onFocus={() => { if (!hits) suggest(value); }}
        placeholder="Поиск по каталогу"
        aria-label="Поиск по каталогу"
        autoComplete="off"
        maxLength={120}
        required
      />
      {items && (
        <div className="suggest" aria-live="polite">
          {items.length ? items.map(x => (
            <div className="searchHit" key={x.id}>
              <a href={x.path}>
                <span>{x.name}</span>
                <small>{x.weight && x.weight + " · "}{x.price}</small>
              </a>
              {suggestions && <SearchBasket choice={{...x,price:x.cents,cover:x.cover ?? ""}} label={x.name + " " + x.weight} />}
            </div>
          )) : <p>Ничего не найдено</p>}
          {value.trim() ? !!items.length && <button>Все результаты →</button>
            : <Link href="/?catalog=1" prefetch={false} onClick={() => { if (menu.current) menu.current.open = false; }}>Весь каталог →</Link>}
        </div>
      )}
    </form>
  );
  if (!suggestions) return form;
  return (
    <details name="shop" className="searchMenu" ref={menu}
      onToggle={e => {
        if (e.currentTarget.open) input.current?.focus({ preventScroll: true });
        else reset();
      }}>
      <summary aria-label="Открыть поиск" title="Поиск по каталогу"><Search /><span className="mobileText">Поиск по каталогу</span></summary>
      {form}
    </details>
  );
}
