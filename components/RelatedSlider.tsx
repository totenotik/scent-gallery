"use client";
import { useEffect, useRef, useState } from "react";
import { CatalogCard } from "./CatalogCards";
import { PairSlider } from "./PairSlider";
import type { relatedPage } from "./relatedPage";

type Batch = NonNullable<ReturnType<typeof relatedPage>>;

export function RelatedSlider({product,initial}:{product:string;initial:Batch}) {
  const [batch, setBatch] = useState(initial);
  const [status, report] = useState<"idle"|"loading"|"failed">("idle");
  const active = useRef<AbortController | null>(null);
  useEffect(()=>()=>active.current?.abort(),[]);
  async function more() {
    if (active.current || batch.items.length >= batch.total) return;
    const controller = new AbortController();
    active.current = controller;
    report("loading");
    try {
      const offset = batch.items.length;
      const response = await fetch("/api/related?product="+product+"&offset="+offset,{signal:controller.signal});
      if (!response.ok) throw Error();
      const next:Batch = await response.json();
      if (controller.signal.aborted) return;
      if (next.revision !== batch.revision) {
        // Avoid mixing positions from two different catalog revisions.
        const first = await fetch("/api/related?product="+product+"&offset=0",{signal:controller.signal});
        if (!first.ok) throw Error();
        setBatch(await first.json());
      } else {
        setBatch({...next, items:[...batch.items,...next.items]});
      }
      report("idle");
    } catch {
      if (!controller.signal.aborted) report("failed");
    } finally {
      active.current = null;
    }
  }
  return <>
    <PairSlider related total={batch.total} loadMore={status==="idle" ? more : undefined}>
      {batch.items.map((item,i)=><CatalogCard key={item.product} item={item} position={i+1} />)}
    </PairSlider>
    {status==="loading" && <span role="status">Загружаем товары…</span>}
    {status==="failed" && <button type="button" onClick={more}>Повторить загрузку товаров</button>}
  </>;
}
