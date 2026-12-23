"use client";
import { useState } from "react";
import { properties } from "./properties";
export function Scales() {
  const [index, set] = useState(0);
  const { unit, values, note } = properties[index];
  return (
    <div className="basePanel">
      <div className="measureTabs" role="group" aria-label="Свойство">
        {properties.map(({ name }, i) => (
          <button
            type="button"
            key={name}
            aria-pressed={i === index}
            onClick={() => set(i)}
          >
            {name}
          </button>
        ))}
        <span>20 °C · {unit}</span>
      </div>
      {["MMB", "DPM", "DPG"].map((name, i) => (
        <div className="baseRow" key={name}>
          <b>{name}</b>
          <b>
            {!index && i < 2 ? "≈" : ""}
            {values[i].toLocaleString("ru-RU")} {unit}
          </b>
          <div>
            <span
              style={{ width: (100 * values[i]) / Math.max(...values) + "%" }}
            />
          </div>
        </div>
      ))}
      <p aria-live="polite">{note}</p>
      <small>Шкала от нуля до максимума выбранной группы.</small>
    </div>
  );
}
function result(fields: string[]) {
  if (fields.some((v) => !v.trim())) return "Введите обе массы и число дней";
  const [a, b, n] = fields.map((v) => Number(v.replace(",", ".")));
  if (
    fields.some((v) => !/^\d+([.,]\d+)?$/.test(v.trim())) ||
    ![a, b, n].every((x) => Number.isFinite(x) && x > 0) ||
    !Number.isSafeInteger(n)
  )
    return "Укажите положительные массы и целое число суток";
  if (b > a) return "Масса выросла. Проверьте условия и повторите взвешивание.";
  return (
    "В среднем " +
    ((a - b) / n).toLocaleString("ru-RU", { maximumFractionDigits: 3 }) +
    " г в сутки"
  );
}
export function Consumption() {
  const [fields, set] = useState(["", "", "7"]);
  return (
    <div className="baseFields">
      {["В начале, г", "В конце, г", "Прошло суток"].map((name, i) => (
        <label key={name}>
          {name}
          <input
            inputMode={i === 2 ? "numeric" : "decimal"}
            value={fields[i]}
            placeholder={["Например, 185", "178", "7"][i]}
            onChange={(e) =>
              set(fields.map((v, j) => (i === j ? e.target.value : v)))
            }
          />
        </label>
      ))}
      <output>{result(fields)}</output>
    </div>
  );
}
