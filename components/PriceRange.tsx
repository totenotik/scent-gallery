"use client";
import { createContext } from "react";

export const PriceBounds = createContext<readonly [number, number] | null>(null);
export type Limits = [string, string];

export function PriceRange({prices, limits, update}: {
  prices: number[];
  limits: Limits;
  update: (next: Limits) => void;
}) {
  if (prices.length < 2) return null;
  const [low, high] = limits;
  const last = prices.length - 1;
  const min = low ? Math.round(Number(low)*100) : 0;
  const max = high ? Math.round(Number(high)*100) : Infinity;
  // Step through actual pack prices so 100-litre cans don't crowd out samples.
  const firstIndex = prices.findIndex(p => p >= min);
  const start = firstIndex < 0 ? last : firstIndex;
  const end = Math.max(0, prices.findLastIndex(p => p <= max));
  const amount = (i: number) => String(prices[i] / 100);
  return (
    <details className="priceFilter" open>
      <summary>Цена, ₽</summary>
      <div className="priceFields">
        <label>От<input type="number" inputMode="decimal" min="0" step="0.01"
          aria-label="Цена от, ₽" value={low} placeholder={amount(0)}
          onChange={e=>update([e.target.value, high])} /></label>
        <label>До<input type="number" inputMode="decimal" min="0" step="0.01"
          aria-label="Цена до, ₽" value={high} placeholder={amount(last)}
          onChange={e=>update([low, e.target.value])} /></label>
      </div>
      <div className="rangeTrack">
        <span style={{left:start/last*100+"%",right:(last-end)/last*100+"%"}}/>
        <input type="range" min={0} max={last} value={start}
          aria-label="Нижняя граница цены" aria-valuetext={amount(start)+" ₽"}
          style={{zIndex:start === last ? 2 : 1}}
          onChange={e=>update([amount(Math.min(+e.target.value,end)), high])}/>
        <input type="range" min={0} max={last} value={end}
          aria-label="Верхняя граница цены" aria-valuetext={amount(end)+" ₽"}
          onChange={e=>update([low, amount(Math.max(start,+e.target.value))])}/>
      </div>
      {(min > max || min < 0 || max < 0) && <small role="alert">Проверьте границы цены</small>}
    </details>
  );
}
