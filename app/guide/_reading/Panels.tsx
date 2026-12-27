"use client";
import { useHydrated } from "./hydrated";
import { Children, useState, type ReactNode } from "react";

type Props = { children: ReactNode } & (
  { art: ReactNode; choices?: never } | { choices: string[]; art?: never }
);

export function Panels({ children, art, choices }: Props) {
  const interactive = useHydrated();
  const [index, select] = useState(0);
  const panels = Children.toArray(children);
  const count = panels.length;
  const items = (
    <div aria-live="polite" aria-atomic="true">
      {panels.map((panel, i) => (
        <div
          key={i}
          className={choices ? "advice" : "panel"}
          hidden={interactive && index !== i}
        >
          {panel}
        </div>
      ))}
    </div>
  );
  if (choices)
    return (
      <div className="lab check">
        <div
          hidden={!interactive}
          role="group"
          aria-label="Выберите отдушку"
          className="choices"
        >
          {choices.map((name, i) => (
            <button
              type="button"
              key={name}
              aria-pressed={i === index}
              onClick={() => select(i)}
            >
              {name}
            </button>
          ))}
        </div>
        {items}
      </div>
    );
  return (
    <div className="lab deck factors">
      <div className="deckArt" data-view={index}>
        {art}
      </div>
      <div>
        {items}
        <div className="arrows" hidden={!interactive}>
          <button
            type="button"
            value="-1"
            aria-label="Предыдущий вариант"
            onClick={() => select((index + count - 1) % count)}
          >
            ‹
          </button>
          <output>
            {index + 1} / {count}
          </output>
          <button
            type="button"
            value="1"
            aria-label="Следующий вариант"
            onClick={() => select((index + 1) % count)}
          >
            ›
          </button>
        </div>
      </div>
    </div>
  );
}
