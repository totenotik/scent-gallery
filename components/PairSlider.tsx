"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

export function PairSlider({ children }: { children: ReactNode }) {
  const track = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });

  useEffect(() => {
    const row = track.current!;
    function sync() {
      const start = row.scrollLeft < 1;
      const end = row.scrollLeft + row.clientWidth >= row.scrollWidth - 1;
      setEdges(old => old.start === start && old.end === end ? old : { start, end });
    }
    const observer = new ResizeObserver(sync);
    observer.observe(row);
    row.addEventListener("scroll", sync);
    sync();
    return () => {
      observer.disconnect();
      row.removeEventListener("scroll", sync);
    };
  }, [children]);

  function move(direction: number) {
    const row = track.current!;
    const [first, second] = row.children;
    if (second) row.scrollBy({left: direction * (second.getBoundingClientRect().x - first.getBoundingClientRect().x)});
  }

  return (
    <section className="oilPairs" itemScope itemType="https://schema.org/ItemList" aria-labelledby="pair-title">
      <div className="oilPairsHead">
        <h2 id="pair-title" itemProp="name">Хорошо сочетается с</h2>
        {!(edges.start && edges.end) && (
          <div>
            <button type="button" aria-label="Предыдущий аромат" disabled={edges.start} onClick={() => move(-1)}><ChevronLeft size={17}/></button>
            <button type="button" aria-label="Следующий аромат" disabled={edges.end} onClick={() => move(1)}><ChevronRight size={17}/></button>
          </div>
        )}
      </div>
      <div className="oilPairsTrack" ref={track}>{children}</div>
    </section>
  );
}
