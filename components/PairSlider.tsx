"use client";

import { OilIcon } from "./OilIcon";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

export function PairSlider({ children, related = false, subtitle }: { children: ReactNode; subtitle?: ReactNode; related?: boolean }) {
  const titleId = related ? "related-title" : "pair-title";
  const track = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true, page: 1, count: 1 });

  useEffect(() => {
    const row = track.current!;
    function sync() {
      const start = row.scrollLeft < 1;
      const end = row.scrollLeft + row.clientWidth >= row.scrollWidth - 1;
      const [first, second] = row.children;
      const step = second ? second.getBoundingClientRect().x - first.getBoundingClientRect().x : 0;
      const count = step ? Math.round((row.scrollWidth - row.clientWidth) / step) + 1 : 1;
      const page = step ? Math.max(1, Math.min(count, Math.round(row.scrollLeft / step) + 1)) : 1;
      setEdges(old => old.start === start && old.end === end && old.page === page && old.count === count
        ? old : { start, end, page, count });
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
    <section className={related ? "oilPairs oilRelated" : "oilPairs"} itemScope itemType="https://schema.org/ItemList" aria-labelledby={titleId}>
      <div className="oilPairsHead">
        <h2 id={titleId} itemProp="name">
          <OilIcon name={related ? "basket" : "blends"} />
          {related ? "Покупают вместе" : "Хорошо сочетается с маслами:"}
        </h2>
        {!(edges.start && edges.end) && (
          <div>
            <button type="button" aria-label={related ? "Предыдущий товар" : "Предыдущий аромат"} disabled={edges.start} onClick={() => move(-1)}><ChevronLeft size={17}/></button>
            {related && <span aria-live="polite">{edges.page} / {edges.count}</span>}
            <button type="button" aria-label={related ? "Следующий товар" : "Следующий аромат"} disabled={edges.end} onClick={() => move(1)}><ChevronRight size={17}/></button>
          </div>
        )}
      </div>
      {subtitle}
      <div className={related ? "relatedTrack shop" : "oilPairsTrack"}
        data-view={related ? "large" : undefined} ref={track}>{children}</div>
    </section>
  );
}
