"use client";
import { useId, useState, type ReactNode } from "react";

export function Question({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const id = useId();
  const [open, toggle] = useState(false);
  return (
    <div>
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => toggle(!open)}
        >
          {title}
          <span aria-hidden>{open ? "−" : "+"}</span>
        </button>
      </h3>
      <p id={id} hidden={!open}>
        {children}
      </p>
    </div>
  );
}
