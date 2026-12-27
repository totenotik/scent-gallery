import atlas from "@/components/atlas.json";
import "./notes.css";

type Note = keyof typeof atlas.note | "coniferous";

export function NoteIcons({ notes }: { notes: Note[] }) {
  return (
    <span className="guideNoteIcons" aria-hidden="true">
      {notes.map((note) => {
        const index =
          note === "coniferous" ? atlas.family.coniferous : atlas.note[note];
        return (
          <i
            key={note}
            style={{
              backgroundPosition:
                ((index % 15) * 100) / 14 +
                "% " +
                (Math.floor(index / 15) * 100) / 11 +
                "%",
            }}
          />
        );
      })}
    </span>
  );
}
