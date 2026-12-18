"use client";
import { useState, useRef } from "react";
import { Search } from "lucide-react";
type Hit = { name: string; path: string; price: string };
export default function OilSearch({ initial = "" }: { initial?: string }) {
  const [hits, setHits] = useState<Hit[] | null>(null),
    [value, setValue] = useState(initial);
  const request = useRef<AbortController | null>(null);
  function close() {
    request.current?.abort();
    setHits(null);
  }
  async function suggest(input: string) {
    close();
    if (!input.trim()) return;
    const controller = new AbortController();
    request.current = controller;
    try {
      const r = await fetch("/api/search?q=" + encodeURIComponent(input), {
        signal: controller.signal,
      });
      if (!r.ok) return;
      const data = await r.json();
      if (!controller.signal.aborted) setHits(data);
    } catch {
      /* Native form submission remains available. */
    }
  }
  return (
    <form
      className="oilSearch"
      action="/"
      role="search"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) close();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
      }}
    >
      <button aria-label="Найти">
        <Search />
      </button>
      <input
        type="search"
        name="q"
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          suggest(e.target.value);
        }}
        onFocus={() => suggest(value)}
        placeholder="Поиск по каталогу"
        aria-label="Поиск по каталогу"
        autoComplete="off"
        maxLength={120}
        required
      />
      {hits && (
        <div className="suggest" aria-live="polite">
          {hits.length ? (
            hits.map((x) => (
              <a key={x.path} href={x.path}>
                <span>{x.name}</span>
                <small>от {x.price}</small>
              </a>
            ))
          ) : (
            <p>Ничего не найдено</p>
          )}
          {!!hits.length && <button>Все результаты →</button>}
        </div>
      )}
    </form>
  );
}
