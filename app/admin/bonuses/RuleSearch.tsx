"use client";
import { useState, type ReactNode } from "react";
import { Search } from "lucide-react";
import "./search.css";

function normalize(text: string) {
  return text
    .toLowerCase()
    .replaceAll("ё", "е")
    .replace(/[^a-zа-я0-9]+/g, " ")
    .trim();
}

type Row = { id: string; text: string; fields: ReactNode };

export function RuleSearch({ rows }: { rows: Row[] }) {
  const [query, setQuery] = useState("");
  const terms = normalize(query).split(" ");
  const matches = rows.map((row) => {
    const value = normalize(row.text);
    return terms.every((term) => value.includes(term));
  });
  const count = matches.filter(Boolean).length;
  return (
    <>
      <div className="ruleSearch">
        <Search size={18} aria-hidden />
        <input
          type="search"
          aria-label="Поиск по названию или артикулу"
          placeholder="Название или артикул"
          value={query}
          autoComplete="off"
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.preventDefault();
          }}
        />
        <span aria-live="polite">
          {count} из {rows.length}
        </span>
      </div>
      {!count && (
        <p>Товары не найдены. Попробуйте другое название или артикул.</p>
      )}
      {/* Hidden rows stay mounted so every rule is included in FormData. */}
      {rows.map(({ id, fields }, i) => (
        <div
          key={id}
          className="ruleRow"
          hidden={!matches[i]}
          onInvalidCapture={() => setQuery("")}
        >
          {fields}
        </div>
      ))}
    </>
  );
}
