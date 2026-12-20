"use client";

import { useEffect, useRef, type ReactNode } from "react";

export function ShopMenu({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    const menu = ref.current!;
    function outside(e: Event) {
      if (menu.open && !menu.contains(e.target as Node)) menu.open = false;
    }
    function escape(e: KeyboardEvent) {
      if (menu.open && e.key === "Escape") {
        menu.open = false;
        menu.querySelector("summary")?.focus();
      }
    }
    function clear() {
      window.clearTimeout(timer.current);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    }
    function toggle() {
      clear();
      if (menu.open) {
        document.addEventListener("pointerdown", outside);
        document.addEventListener("focusin", outside);
        document.addEventListener("keydown", escape);
      } else {
        menu.querySelectorAll("details[open]").forEach(el => el.removeAttribute("open"));
      }
    }
    menu.addEventListener("toggle", toggle);
    if (menu.open) toggle();
    return () => {
      menu.removeEventListener("toggle", toggle);
      clear();
    };
  }, []);

  return (
    <details ref={ref} name="shop" className={className}
      onClick={e => {
        if (e.target instanceof Element && e.target.closest("a[href]")) e.currentTarget.open = false;
      }}
      onPointerEnter={() => window.clearTimeout(timer.current)}
      onPointerLeave={e => {
        const menu = e.currentTarget;
        if (e.pointerType === "mouse" && menu.open) {
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => { menu.open = false; }, 250);
        }
      }}>
      {children}
    </details>
  );
}
