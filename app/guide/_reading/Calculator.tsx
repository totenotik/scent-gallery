"use client";
import { useHydrated } from "./hydrated";
import { useState } from "react";

const example = { given: "wax", basis: "wax", mass: "100", part: "6" };
const parse = (s: string) =>
  /^\d+(?:[,.]\d+)?$/.test(s.trim()) ? Number(s.trim().replace(",", ".")) : NaN;
const fmt = (x: number, digits = 4) =>
  x.toLocaleString("ru-RU", { maximumFractionDigits: digits });

export function Calculator() {
  const interactive = useHydrated();
  const [values, set] = useState(example);
  function field(key: keyof typeof example) {
    return {
      value: values[key],
      onChange: ({ target }: { target: { value: string } }) =>
        set({ ...values, [key]: target.value }),
    };
  }
  const m = parse(values.mass),
    r = parse(values.part) / 100;
  const validMass = m > 0 && m <= 1000000,
    validRate = r > 0 && r < 1;
  const error = !validMass
    ? "Введите массу больше нуля и не более 1 000 000 г."
    : !validRate
      ? "Введите процент больше 0 и меньше 100. Допустимую дозировку проверьте отдельно."
      : "";
  // Convert both conventions to a fraction of the finished candle before rounding.
  const fraction = values.basis === "wax" ? r / (1 + r) : r;
  const total = values.given === "wax" ? m / (1 - fraction) : m;
  const wax = values.given === "wax" ? m : total * (1 - fraction),
    oil = total * fraction;
  const smaller = Math.min(wax, oil);
  const grams = (x: number) =>
    (x < 0.0001 ? "< 0,0001" : fmt(x, smaller < 1 ? 4 : 2)) + " г";
  return (
    <div className="lab calculator">
      <div className="fields" hidden={!interactive}>
        <label>
          Что взвешиваем
          <select {...field("given")}>
            <option value="wax">Только воск</option>
            <option value="mix">Готовую смесь</option>
          </select>
        </label>
        <label>
          От чего считаем процент
          <select {...field("basis")}>
            <option value="wax">От воска</option>
            <option value="mix">От готовой смеси</option>
          </select>
        </label>
        <label>
          Масса, г
          <input
            {...field("mass")}
            inputMode="decimal"
            maxLength={12}
            aria-invalid={!validMass}
            aria-describedby="calculation"
          />
        </label>
        <label>
          Отдушка, %
          <input
            {...field("part")}
            inputMode="decimal"
            maxLength={8}
            aria-invalid={!validRate}
            aria-describedby="calculation"
          />
        </label>
      </div>
      <div aria-live="polite" aria-atomic="true">
        <div className="numbers" hidden={!!error}>
          <div>
            Воск<b>{!error && grams(wax)}</b>
          </div>
          <div>
            Отдушка<b>{!error && grams(oil)}</b>
          </div>
          <div>
            Смесь<b>{!error && grams(total)}</b>
          </div>
        </div>
        <div aria-hidden="true" className="rail" hidden={!!error}>
          <span
            className="fill"
            style={{ width: error ? "0%" : 100 * fraction + "%" }}
          />
        </div>
        <p className="result" id="calculation">
          {error || (
            <>
              Доля отдушки в смеси — {fmt(fraction * 100)}%. От массы воска —{" "}
              {fmt((oil / wax) * 100)}%.{" "}
              {smaller < 0.01
                ? "Проверьте точность весов для малой навески. "
                : ""}
              Показания округлены. Калькулятор не проверяет ограничения сырья.
            </>
          )}
        </p>
      </div>
      <button hidden={!interactive} type="button" onClick={() => set(example)}>
        Вернуть пример
      </button>
      <noscript>
        Для пересчёта включите JavaScript или используйте таблицу ниже.
      </noscript>
    </div>
  );
}
