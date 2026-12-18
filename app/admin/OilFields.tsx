import { useState } from "react";
import {
  terms,
  levels,
  categories,
  keys,
  files,
  applications,
  normalize,
} from "@/lib/oil";
import type { Product } from "@/lib/catalog";
type Props = {
  p: Product;
  change: (patch: Partial<Product>) => void;
  tab: string;
};
type Dose = NonNullable<Product["uses"]>[number];
function Picker({
  options,
  list,
  set,
  title,
}: {
  options: Record<string, string>;
  list: string[];
  set: (v: string[]) => void;
  title: string;
}) {
  const [q, query] = useState("");
  const choices = Object.entries(options)
    .filter(
      ([id, name]) =>
        !list.includes(id) && normalize(name + " " + id).includes(normalize(q)),
    )
    .sort((a, b) => a[1].localeCompare(b[1], "ru"));
  return (
    <section>
      <h3>{title}</h3>
      <div className="chips">
        {list.map((id) => (
          <button
            type="button"
            aria-pressed
            key={id}
            onClick={() => set(list.filter((x) => x !== id))}
          >
            {options[id]} ×
          </button>
        ))}
      </div>
      {Object.keys(options).length > 20 && (
        <input
          aria-label={"Поиск · " + title}
          placeholder="Поиск по справочнику"
          value={q}
          onChange={(e) => query(e.target.value)}
        />
      )}
      <select
        aria-label={title}
        value=""
        onChange={(e) => {
          set([...list, e.target.value]);
          query("");
        }}
      >
        <option value="" disabled>
          {choices.length ? "Добавить из справочника" : "Нет совпадений"}
        </option>
        {choices.map(([id, n]) => (
          <option key={id} value={id}>
            {n}
          </option>
        ))}
      </select>
    </section>
  );
}
export function OilFields({ p, change, tab }: Props) {
  const uses = p.uses || [];
  const put = (v: Dose[]) => change({ uses: v });
  const patch = (i: number, d: Partial<Dose>) =>
    put(uses.map((u, j) => (j === i ? { ...u, ...d } : u)));
  return (
    <div className="oil-fields">
      {tab === "Документы" ? (
        keys(files).map((k) => (
          <label key={k}>
            {files[k]}
            <input
              type="url"
              placeholder="https://…selstorage.ru/…pdf"
              value={p.docs?.[k] || ""}
              onChange={(e) =>
                change({ docs: { ...p.docs, [k]: e.target.value.trim() } })
              }
            />
            {p.docs?.[k]?.startsWith("https://") && (
              <a target="_blank" rel="noopener noreferrer" href={p.docs[k]}>
                Открыть документ ↗
              </a>
            )}
          </label>
        ))
      ) : tab === "Пирамида нот" ? (
        keys(levels).map((k) => (
          <Picker
            key={k}
            title={levels[k]}
            options={terms.note}
            list={p[k] || []}
            set={(v) => change({ [k]: v })}
          />
        ))
      ) : tab === "Характеристики" ? (
        keys(categories).map((k) => (
          <Picker
            key={k}
            title={categories[k]}
            options={terms[k]}
            list={p[k] || []}
            set={(v) => change({ [k]: v })}
          />
        ))
      ) : (
        <>
          <h3>Рекомендуемые концентрации</h3>
          <p>
            Сверьте с производителем. Пределы IFRA проверяйте отдельно. Для «до»
            оставьте нижнюю границу пустой.
          </p>
          <label>
            Страница производителя
            <input
              type="url"
              value={p.manufacturer || ""}
              onChange={(e) => change({ manufacturer: e.target.value })}
            />
          </label>
          <label>
            Дата проверки
            <input
              type="date"
              value={p.checked || ""}
              onChange={(e) => change({ checked: e.target.value || undefined })}
            />
          </label>
          <label>
            Предел IFRA 10A, %
            <input
              type="number"
              step=".01"
              min="0"
              max="100"
              value={p.ifra10a ?? ""}
              onChange={(e) =>
                change({ ifra10a: e.target.value ? +e.target.value : null })
              }
            />
          </label>
          <label>
            Дата сертификата IFRA
            <input
              type="date"
              value={p.ifraDate || ""}
              onChange={(e) =>
                change({ ifraDate: e.target.value || undefined })
              }
            />
          </label>
          <label>
            Ограничение производителя для палочковых диффузоров
            <textarea
              value={p.reedWarning || ""}
              onChange={(e) => change({ reedWarning: e.target.value })}
              placeholder="Если заполнено, заменяет общую рекомендацию"
            />
          </label>
          {uses.map((u, i) => (
            <section key={u.kind}>
              <div className="line">
                <b>{applications[u.kind]}</b>
                <button
                  type="button"
                  onClick={() => put(uses.filter((x) => x !== u))}
                >
                  Убрать
                </button>
              </div>
              <select
                aria-label={"Диапазон · " + applications[u.kind]}
                value={u.high === null ? "no" : ""}
                onChange={(e) => {
                  const [a, b] = e.target.value.split("/");
                  patch(
                    i,
                    a === "no"
                      ? { low: null, high: null }
                      : { low: a ? +a : null, high: +b },
                  );
                }}
              >
                <option value="" disabled>
                  Выбрать диапазон или ввести ниже
                </option>
                {[
                  "3/10",
                  "5/25",
                  "2/6",
                  "0.5/6",
                  "0.5/2",
                  "0.5/10",
                  "10/25",
                  "/25",
                ].map((x) => (
                  <option key={x} value={x}>
                    {x
                      .replace(/^\//, "до ")
                      .replace("/", "–")
                      .replace(".", ",")}
                    %
                  </option>
                ))}
                <option value="no">Не одобрено</option>
              </select>
              <div className="fields">
                {(["low", "high"] as const).map((k) => (
                  <label key={k}>
                    {k === "low" ? "От, %" : "До, %"}
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max="100"
                      value={u[k] ?? ""}
                      onChange={(e) =>
                        patch(i, {
                          [k]: e.target.value ? +e.target.value : null,
                        })
                      }
                    />
                  </label>
                ))}
              </div>
            </section>
          ))}
          <select
            aria-label="Добавить применение"
            value=""
            onChange={(e) =>
              put([
                ...uses,
                { kind: e.target.value as Dose["kind"], low: null, high: null },
              ])
            }
          >
            <option value="" disabled>
              + Добавить применение
            </option>
            {keys(applications)
              .filter((k) => !uses.some((u) => u.kind === k))
              .map((k) => (
                <option key={k} value={k}>
                  {applications[k]}
                </option>
              ))}
          </select>
        </>
      )}
    </div>
  );
}
