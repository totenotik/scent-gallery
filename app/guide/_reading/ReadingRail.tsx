"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export function ReadingRail({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });
  useEffect(() => {
    const row = ref.current!;
    function update() {
      const start = row.scrollLeft < 2;
      const end = row.scrollWidth - row.clientWidth - row.scrollLeft < 2;
      setEdges((old) =>
        old.start === start && old.end === end ? old : { start, end },
      );
    }
    const observer = new ResizeObserver(update);
    observer.observe(row);
    row.addEventListener("scroll", update);
    update();
    return () => {
      observer.disconnect();
      row.removeEventListener("scroll", update);
    };
  }, []);
  function slide(by: number) {
    const row = ref.current!;
    const [a, b] = Array.from(row.children) as HTMLElement[];
    if (b) row.scrollBy({ left: by * (b.offsetLeft - a.offsetLeft) });
  }
  return (
    <section aria-label="Читайте также" aria-roledescription="карусель">
      <div className="railTitle">
        <h2>Читайте также</h2>
        <div className="railButtons" hidden={edges.start && edges.end}>
          <button
            type="button"
            disabled={edges.start}
            aria-label="Предыдущие статьи"
            onClick={() => slide(-1)}
          >
            <ChevronLeft aria-hidden />
          </button>
          <button
            type="button"
            disabled={edges.end}
            aria-label="Следующие статьи"
            onClick={() => slide(1)}
          >
            <ChevronRight aria-hidden />
          </button>
        </div>
      </div>
      <div
        ref={ref}
        className="storyTrack"
        tabIndex={0}
        role="group"
        aria-label="Рекомендованные статьи"
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
            e.preventDefault();
            slide(e.key === "ArrowRight" ? 1 : -1);
          }
        }}
      >
        {children}
      </div>
    </section>
  );
}
