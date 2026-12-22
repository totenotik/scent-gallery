"use client";
import { useId, useState, type ReactNode } from "react";
import { ChevronsDownUp, ChevronsUpDown, ChevronDown } from "lucide-react";

type Row = { question: string; answer: ReactNode };

export function QuestionList({ title, rows }: { title: string; rows: Row[] }) {
  const id = useId();
  const [opened, setOpened] = useState<number[]>([]);
  const all = opened.length === rows.length;
  const Icon = all ? ChevronsDownUp : ChevronsUpDown;
  return (
    <section className="storeFaq">
      <div className="faqHeading">
        <h2>{title}</h2>
        {rows.length > 1 && (
          <button
            type="button"
            aria-controls={id}
            onClick={() => setOpened(all ? [] : rows.map((_, i) => i))}
          >
            <Icon aria-hidden size={18} />
            {all ? "Свернуть все" : "Развернуть все"}
          </button>
        )}
      </div>
      <div id={id} className="faqRows">
        {rows.map(({ question, answer }, i) => {
          const open = opened.includes(i);
          const target = id + "-" + i;
          return (
            <div key={i}>
              <h3>
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={target}
                  onClick={() =>
                    setOpened((prev) =>
                      prev.includes(i)
                        ? prev.filter((n) => n !== i)
                        : [...prev, i],
                    )
                  }
                >
                  {question}
                  <ChevronDown size={20} aria-hidden />
                </button>
              </h3>
              <p id={target} hidden={!open}>
                {answer}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
