"use client";
import { useState } from "react";
import { useHydrated } from "../_reading/hydrated";
import { fragrances } from "./scents";
const bases = [
  [
    "MMB Kuraray",
    "У MMB слабый собственный запах. Сравните чистую основу и пробу с отдушкой на отдельных блоттерах.",
  ],
  [
    "DOWANOL DPM",
    "Проверьте, заметен ли собственный запах DOWANOL DPM в пробе с отдушкой.",
  ],
];
function status(text: string, limit: number) {
  const raw = text.trim().replace(",", ".");
  if (!raw) return "Введите долю отдушки в готовой смеси.";
  if (!/^\d+(?:\.\d{1,4})?$/.test(raw) || +raw <= 0 || +raw >= 100)
    return "Укажите долю больше 0 и меньше 100% с точностью до четырёх знаков.";
  if (+raw > limit)
    return "Предел IFRA 10A превышен. Такую долю использовать нельзя.";
  return "Предел IFRA 10A не превышен. Совместимость с основой нужно подтвердить отдельно.";
}
export function BlendCheck() {
  const ready = useHydrated();
  const [chosen, setChosen] = useState(0);
  const [base, setBase] = useState(0);
  const [percent, setPercent] = useState("");
  const { limit, warning } = fragrances[chosen];
  return (
    <div className="lab ownCheck">
      <div hidden={!ready}>
        <div className="choices" role="group" aria-label="Основа">
          {bases.map(([label], i) => (
            <button
              type="button"
              key={label}
              aria-pressed={i === base}
              onClick={() => setBase(i)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="choices" role="group" aria-label="Отдушка">
          {fragrances.map(({ name, limit, warning }, i) => (
            <button
              type="button"
              key={name}
              data-limit={limit}
              data-warning={warning}
              aria-pressed={i === chosen}
              onClick={() => setChosen(i)}
            >
              {name}
            </button>
          ))}
        </div>
        <div className="sgchart">
          <div>
            <span>Предел IFRA 10A</span>
            <b>{limit.toLocaleString("ru-RU")}%</b>
            <div className="rail">
              <div className="fill" style={{ width: limit + "%" }} />
            </div>
          </div>
          <label>
            Доля отдушки, %
            <input
              inputMode="decimal"
              placeholder="Введите число"
              value={percent}
              onChange={(e) => setPercent(e.target.value)}
            />
          </label>
        </div>
        <div aria-live="polite">
          <p className="limitStatus">{status(percent, limit)}</p>
          <p hidden={!warning} className="blendWarning">
            {warning}
          </p>
        </div>
      </div>
      {bases.map(([name, tip], i) => (
        <p
          key={name}
          className="baseHint"
          hidden={ready && (i !== base || !!warning)}
        >
          {tip}
        </p>
      ))}
    </div>
  );
}
