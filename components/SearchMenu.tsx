"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import { ArrowLeft, Search, X } from "lucide-react";
import { SearchClear } from "./SearchClear";
import { BasketButton } from "./Basket";
import "./search-screen.css";

const SearchResults = dynamic(() => import("./SearchResults"), {
  ssr: false, loading: () => <p role="status">Загружаем поиск…</p>,
});

export function SearchMenu({ initial = "" }: { initial?: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(initial);
  const close = () => dialog.current?.close();
  return (
    <details
      className="searchMenu"
      name="shop"
      onToggle={(e) => {
        setOpen(e.currentTarget.open);
        if (e.currentTarget.open) {
          dialog.current?.showModal();
          dialog.current
            ?.querySelector("input")
            ?.focus({ preventScroll: true });
        } else close();
      }}
    >
      <summary aria-label="Открыть поиск" title="Поиск по каталогу">
        <Search />
        <span className="mobileText">Поиск по каталогу</span>
      </summary>
      <dialog
        ref={dialog}
        className="searchScreen"
        aria-label="Поиск по каталогу"
        onClose={(e) => {
          const menu = e.currentTarget.closest("details");
          if (menu) {
            menu.open = false;
            menu.querySelector("summary")?.focus();
          }
        }}
      >
        <div className="searchBody">
          <div className="searchHead">
            <button type="button" onClick={close}>
              <ArrowLeft size={17} />
              Назад
            </button>
            <Link href="/" prefetch={false} onClick={close}>Главная</Link>
            <span> / Поиск</span>
            {open && <BasketButton />}
            <button type="button" onClick={close} title="Закрыть поиск" aria-label="Закрыть поиск">
              <X size={21} />
            </button>
          </div>
          <form
            className="oilSearch"
            action="/"
            role="search"
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                dialog.current
                  ?.querySelector<HTMLAnchorElement>(".searchHit a")
                  ?.focus();
              }
            }}
          >
            <button title="Найти" aria-label="Найти">
              <Search size={22} />
            </button>
            <input
              type="search"
              name="q"
              maxLength={120}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Поиск по каталогу"
              placeholder="Поиск по каталогу"
              autoComplete="off"
            />
            {query && <SearchClear clear={() => setQuery("")} />}
          </form>
          {open && <SearchResults query={query.trim()} change={setQuery} />}
        </div>
      </dialog>
    </details>
  );
}
