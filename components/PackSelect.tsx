import { packLabel } from "./packLabel";

export function PackSelect<
  T extends { mg: number; ml?: number; price: number; stock: number | null },
>({
  rows,
  value,
  identify,
  onPick,
  label,
  disabled,
}: {
  rows: T[];
  value: string;
  identify: (row: T) => string;
  onPick: (row: T) => void;
  label: string;
  disabled?: (row: T) => boolean;
}) {
  return (
    <select
      className="packSelect"
      title={label}
      aria-label={label}
      value={value}
      onChange={(event) => {
        const row = rows.find((v) => identify(v) === event.target.value);
        if (row) onPick(row);
      }}
    >
      {rows.map((v) => (
        <option key={identify(v)} value={identify(v)} disabled={disabled?.(v)}>
          {packLabel(v)} · {(v.price / 100).toLocaleString("ru-RU")} ₽
          {v.stock === 0 ? " · нет в наличии" : ""}
        </option>
      ))}
    </select>
  );
}
