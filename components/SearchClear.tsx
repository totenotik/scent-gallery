import { X } from "lucide-react";

export function SearchClear({ clear, label = "Очистить поиск" }: { clear: () => void; label?: string }) {
  return <button type="button" className="searchClear" title={label} aria-label={label}
    onMouseDown={event => event.preventDefault()}
    onClick={event => {
      event.currentTarget.parentElement?.querySelector("input")?.focus({ preventScroll: true });
      clear();
    }}><X aria-hidden size={18}/></button>;
}
