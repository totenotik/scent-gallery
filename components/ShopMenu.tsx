"use client";

import { useEffect, useRef, type ReactNode } from "react";

export function ShopMenu({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const timer = useRef<number | undefined>(undefined);

  function hoverEnabled() {
    return window.matchMedia("(min-width: 701px) and (hover: hover)").matches;
  }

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
        if (!(e.target instanceof Element)) return;
        if (e.target.closest("a[href]")) e.currentTarget.open = false;
        // A mouse click immediately following hover should keep the panel open.
        const panel = e.target.closest("summary")?.parentElement;
        if (panel && (panel !== e.currentTarget || className === "oilMenu")
          && e.detail && hoverEnabled() && (e.nativeEvent as PointerEvent).pointerType === "mouse"
          && panel.hasAttribute("open")) e.preventDefault();
      }}
      onPointerEnter={e => {
        window.clearTimeout(timer.current);
        if (className === "oilMenu" && e.pointerType === "mouse" && hoverEnabled()) e.currentTarget.open = true;
      }}
      onPointerOver={e => {
        if (e.pointerType !== "mouse" || !hoverEnabled() || !(e.target instanceof Element)) return;
        const section = e.target.closest("aside > details, .desktopOils > details");
        if (section instanceof HTMLDetailsElement && e.currentTarget.contains(section)) section.open = true;
        // Keep the catalog panel open while crossing links diagonally to a collection.
        if (className === "oilMenu" && e.target.closest("aside > a")) {
          e.currentTarget.querySelector("details[open]")?.removeAttribute("open");
        }
      }}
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
