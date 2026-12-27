"use client";

import "./notes.css";

// The guide sheet has five columns and three rows, in this exact order.
const tiles = [
  "n001", "n002", "n003", "n004", "n005",
  "n006", "n007", "n008", "n009", "n010",
  "n011", "n012", "n013", "n014", "coniferous",
] as const;
type Note = (typeof tiles)[number];

export function NoteIcons({ notes }: { notes: Note[] }) {
  return (
    <span className="guideNoteIcons" aria-hidden="true">
      {notes.map(note => {
        const i = tiles.indexOf(note);
        return (
          <i
            key={note}
            onPointerDown={event => {
              if (event.pointerType !== "mouse") event.currentTarget.classList.add("peek");
            }}
            onPointerCancel={event => event.currentTarget.classList.remove("peek")}
            onAnimationEnd={event => event.currentTarget.classList.remove("peek")}
            style={{ backgroundPosition: `${(i % 5) * 25}% ${Math.floor(i / 5) * 50}%` }}
          />
        );
      })}
    </span>
  );
}
