import { useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-react";

export type Period = 0 | 4 | 12 | [string, string];
export function periodDates(dates: string[], period: Period) {
  return Array.isArray(period)
    ? dates.filter((d) => d >= period[0] && d <= period[1])
    : period
      ? dates.slice(0, period)
      : dates;
}
const iso = (day: Date) => day.toISOString().slice(0, 10);
function shift(month: string, offset: number, day = 1) {
  const d = new Date(month.slice(0, 7) + "-01");
  d.setUTCMonth(d.getUTCMonth() + offset, day);
  return iso(d);
}
function label(p: Period) {
  return Array.isArray(p)
    ? p.map((d) => d.split("-").reverse().join(".")).join(" – ")
    : p === 4
      ? "4 замера"
      : p === 12
        ? "12 замеров"
        : "Все даты";
}
const monthName = new Intl.DateTimeFormat("ru", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
export default function Calendar({
  dates,
  value,
  apply,
}: {
  dates: string[];
  value: Period;
  apply: (v: Period) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<Period>(value);
  const [month, move] = useState(shift(dates[0], 0));
  const [anchor, start] = useState("");
  const latest = dates[0],
    earliest = dates[dates.length - 1];
  const selected = periodDates(dates, draft);
  const [from, to] = Array.isArray(draft)
    ? draft
    : [selected[selected.length - 1], selected[0]];
  const measured = new Set(dates);
  function choose(p: Period) {
    setDraft(p);
    start("");
    move(shift(Array.isArray(p) ? p[1] || latest : latest, 0));
  }
  function pick(day: string) {
    if (!anchor) {
      start(day);
      setDraft([day, day]);
    } else {
      setDraft(day < anchor ? [day, anchor] : [anchor, day]);
      start("");
    }
  }
  return (
    <>
      <button
        className="seoDate"
        aria-haspopup="dialog"
        title="Период замеров"
        onClick={() => {
          choose(value);
          dialog.current?.showModal();
        }}
      >
        <CalendarDays />
        {label(value)}
      </button>
      <dialog
        ref={dialog}
        className="seoCalendar"
        aria-label="Период замеров"
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
      >
        <div>
          <header>
            <b>Период замеров</b>
            <button
              aria-label="Закрыть календарь"
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
          </header>
          <div className="seoPresets">
            {([0, 4, 12] as const).map((n) => (
              <button
                key={n}
                aria-pressed={draft === n}
                onClick={() => choose(n)}
              >
                {label(n)}
              </button>
            ))}
            <button
              onClick={() =>
                choose([
                  iso(new Date(Date.parse(latest) - 6 * 86400000)),
                  latest,
                ])
              }
            >
              7 дней
            </button>
            <button
              onClick={() =>
                choose([
                  iso(new Date(Date.parse(latest) - 29 * 86400000)),
                  latest,
                ])
              }
            >
              30 дней
            </button>
            <button
              onClick={() => choose([shift(latest, -1), shift(latest, 0, 0)])}
            >
              Прошлый месяц
            </button>
          </div>
          <div className="seoMonths">
            <button
              aria-label="Предыдущий месяц"
              disabled={month <= shift(earliest, 0)}
              onClick={() => move(shift(month, -1))}
            >
              <ChevronLeft />
            </button>
            {[-2, -1, 0].map((offset) => {
              const first = shift(month, offset);
              const count = new Date(shift(first, 1, 0)).getUTCDate();
              return (
                <div key={first} className="seoMonth">
                  <b>{monthName.format(new Date(first))}</b>
                  {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((d) => (
                    <span key={d}>{d}</span>
                  ))}
                  {Array.from({ length: count }, (_, i) => {
                    const day = shift(first, 0, i + 1);
                    return (
                      <button
                        key={day}
                        style={
                          i === 0
                            ? {
                                gridColumn:
                                  ((new Date(first).getUTCDay() + 6) % 7) + 1,
                              }
                            : undefined
                        }
                        aria-label={day}
                        aria-pressed={day === from || day === to}
                        data-range={day > from && day < to}
                        data-measured={measured.has(day)}
                        disabled={day < earliest || day > latest}
                        onClick={() => pick(day)}
                      >
                        {i + 1}
                      </button>
                    );
                  })}
                </div>
              );
            })}
            <button
              aria-label="Следующий месяц"
              disabled={month >= shift(latest, 0)}
              onClick={() => move(shift(month, 1))}
            >
              <ChevronRight />
            </button>
          </div>
          <p>
            ● Дни с замерами · Быстрые периоды отсчитываются от последнего
            замера.
          </p>
          <div className="seoBounds">
            <label>
              Первая дата
              <input
                type="date"
                value={from}
                onChange={(e) => {
                  start("");
                  setDraft([e.target.value, to]);
                }}
              />
            </label>
            <label>
              Последняя дата
              <input
                type="date"
                value={to}
                onChange={(e) => {
                  start("");
                  setDraft([from, e.target.value]);
                }}
              />
            </label>
            <span role="status">
              {!from || !to
                ? "Укажите обе даты"
                : from > to
                  ? "Проверьте порядок дат"
                  : selected.length
                    ? "Замеров · " + selected.length
                    : "Нет замеров"}
            </span>
            <button
              className="solid"
              disabled={!from || !to || !selected.length}
              onClick={() => {
                dialog.current?.close();
                apply(draft);
              }}
            >
              Применить
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
