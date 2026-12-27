"use client";
import { useEffect, useState } from "react";
import type { PackGroup } from "./storePacks";

export type Pack = Omit<PackGroup, "variants"> & PackGroup["variants"][number];
export type Choice = Omit<Pack, "old" | "rate" | "rule">;

function flatten(groups: PackGroup[]): Pack[] {
  return groups.flatMap(({variants,...base}) => variants.map(v => ({...base,...v})));
}

async function resolveGroups(key: string, signal: AbortSignal) {
  const ids = key.split(",");
  const groups = new Map<string, PackGroup>();
  for (let i = 0; i < ids.length; i += 100) {
    const response = await fetch("/api/basket", {
      method: "POST", headers: {"Content-Type":"application/json"},
      body: JSON.stringify(ids.slice(i,i+100)), cache:"no-store", signal,
    });
    if (!response.ok) throw Error("basket");
    const part: PackGroup[] = await response.json();
    for (const group of part) groups.set(group.product,group);
  }
  const list = [...groups.values()];
  if (list.some(g => g.rule !== list[0].rule)) throw Error("rules changed");
  return flatten(list);
}

// Quantities never enter the request. Ignore late responses after edits or tab sync.
export function useSelection(ids: string[], groups: PackGroup[]) {
  const seed = flatten(groups);
  const valid = [...new Set(ids.filter(id => typeof id === "string" && /^[a-f0-9-]{36}$/i.test(id)))];
  const [last, setLast] = useState<{key:string; packs:Pack[]}>();
  // Switching size or removing a line reuses the already validated product group.
  const known = new Set([...seed, ...(last?.packs ?? [])].map(pack => pack.id));
  const key = valid.every(id => known.has(id)) ? "" : valid.sort().join(",");
  const [failed, fail] = useState("");
  const [attempt, retry] = useState(0);
  const [recent, remember] = useState<Pack[]>([]);
  useEffect(() => {
    if (!key) return;
    const ctrl = new AbortController();
    resolveGroups(key, ctrl.signal).then(packs => {
      if (!ctrl.signal.aborted) {
        setLast({key, packs});
        remember([]);
        fail("");
      }
    }).catch(() => { if (!ctrl.signal.aborted) fail(key); });
    return () => ctrl.abort();
  }, [key,attempt]);
  const pending = !!key && last?.key !== key;
  // A product page always has its own options, even with an empty basket.
  const byId = new Map<string,Pack>();
  if (pending) for (const pack of recent) byId.set(pack.id,pack);
  for (const pack of seed) byId.set(pack.id,pack);
  for (const pack of last?.packs ?? []) byId.set(pack.id,pack);
  return {
    packs: [...byId.values()], pending, error: pending && failed === key,
    retry: () => { fail(""); retry(n=>n+1); },
    remember: (pack:Pack) => remember(prev => [...prev.filter(p=>p.id!==pack.id), pack]),
  };
}
