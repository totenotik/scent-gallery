"use client";
import { useHydrated } from "./hydrated";
import { useEffect, useRef, type ReactNode } from "react";
import { RotateCcw } from "lucide-react";

function replay(node: HTMLDivElement) {
  node.classList.remove("run");
  void node.offsetWidth;
  node.classList.add("run");
}
export function Motion({ children }: { children: ReactNode }) {
  const interactive = useHydrated();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!("IntersectionObserver" in window)) {
      replay(el);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          replay(el);
        }
      },
      { threshold: 0.18 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <div className="motion" ref={ref}>
      {children}
      <button
        disabled={!interactive}
        className="play"
        type="button"
        aria-label="Повторить анимацию обложки"
        onClick={() => {
          if (ref.current) replay(ref.current);
        }}
      >
        <RotateCcw aria-hidden="true" />
      </button>
    </div>
  );
}
