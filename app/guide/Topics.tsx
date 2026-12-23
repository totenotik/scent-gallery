"use client";
import { useState, type ReactNode } from "react";
export function Topics({
  feature,
  entries,
}: {
  feature: ReactNode;
  entries: { topic: string; content: ReactNode }[];
}) {
  const [selected, select] = useState("Все материалы");
  const base = "Основы и добавки";
  const all = selected === "Все материалы";
  return (
    <>
      <div className="guideTabs" role="group" aria-label="Темы Гида">
        {[
          "Все материалы",
          "Свечи",
          "Диффузоры",
          base,
          "Библиотека ароматов",
          "Калькуляторы",
        ].map((t) => (
          <button
            type="button"
            key={t}
            aria-pressed={selected === t}
            onClick={() => select(t)}
          >
            {t}
          </button>
        ))}
      </div>
      {(all || selected === base) && feature}
      {selected !== base && (
        <article className="guideEntries">
          {entries.map(
            ({ topic, content }, i) =>
              (all || topic === selected) && <div key={i}>{content}</div>,
          )}
        </article>
      )}
    </>
  );
}
