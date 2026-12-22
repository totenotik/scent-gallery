"use client";
import Transfer from "./Transfer";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Download, Plus, Upload, Search } from "lucide-react";
import {
  csv,
  domainName,
  key,
  merge,
  parse,
  type Report,
  type Phrase,
} from "./model";

type Snapshot = {
  domain: string;
  domains: string[];
  report: Report;
  revision: number;
};
const endpoint = "/admin/seo/data";
async function api(domain: string, body?: object) {
  const response = await fetch(
    endpoint + (domain ? "?domain=" + encodeURIComponent(domain) : ""),
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-SEO": "1" },
          body: JSON.stringify(body),
        }
      : { cache: "no-store" },
  );
  const result = await response.json();
  if (!response.ok) throw Error(result.error || "Ошибка загрузки");
  return result;
}
function message(e: unknown) {
  return e instanceof Error ? e.message : "Не удалось загрузить данные";
}
function date(v: string) {
  return v.split("-").reverse().join(".");
}
function band(n: number) {
  return n === undefined
    ? "missing"
    : n === 0
      ? "outside"
      : n <= 3
        ? "three"
        : n <= 10
          ? "ten"
          : n <= 30
            ? "middle"
            : n <= 50
              ? "fifty"
              : "hundred";
}
function change(n: number, b: number) {
  if (n === undefined || b === undefined || n === b) return "";
  if (!b) return "↑";
  if (!n) return "↓";
  return n < b ? "↑" + (b - n) : "↓" + (n - b);
}
const ranges = [
  ["three", "1–3"],
  ["ten", "4–10"],
  ["middle", "11–30"],
  ["fifty", "31–50"],
  ["hundred", "51–100"],
  ["outside", "100+"],
];
function save(domain: string, name: string, rows: Phrase[], dates: string[]) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([csv(rows, dates, domain)], { type: "text/csv;charset=utf-8" }),
  );
  a.download = name + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
export default function Analyst() {
  const [snapshot, set] = useState<Snapshot>(),
    [busy, lock] = useState(false),
    [error, fail] = useState("");
  useEffect(() => {
    let alive = true;
    api("")
      .then((s) => {
        if (alive) set(s);
      })
      .catch((e) => {
        if (alive) fail(message(e));
      });
    return () => {
      alive = false;
    };
  }, []);
  async function open(domain: string, create = false) {
    lock(true);
    fail("");
    try {
      const name = domainName(domain);
      if (create) await api("", { action: "create", domain: name });
      set(await api(name));
    } catch (e) {
      fail(message(e));
    } finally {
      lock(false);
    }
  }
  return (
    <main className="analyst">
      {error && <p role="alert">{error}</p>}
      {snapshot && !snapshot.domains.length && (
        <Transfer
          restore={async (input) => {
            await api("", { action: "restore", input });
            set(await api(""));
          }}
        />
      )}
      {snapshot ? (
        <Dashboard
          key={snapshot.domain}
          data={snapshot}
          busy={busy}
          open={open}
          refresh={set}
        />
      ) : (
        <p>
          <a href="/admin/orders">← Назад в меню</a>{" "}
          {!error && "Загружаем проекты…"}
        </p>
      )}
    </main>
  );
}
function Dashboard({
  data,
  busy,
  open,
  refresh,
}: {
  data: Snapshot;
  busy: boolean;
  open: (name: string, create?: boolean) => Promise<void>;
  refresh: (data: Snapshot) => void;
}) {
  const { domains, domain, report, revision } = data;
  const { dates, rows } = report;
  const [create, showCreate] = useState(!domain),
    [importing, showImport] = useState(false),
    [input, edit] = useState(""),
    [selection, select] = useState<Set<string>>(),
    [notice, notify] = useState(""),
    [saving, lock] = useState(false);
  const [query, search] = useState(""),
    [filter, filterBy] = useState("all"),
    [group, groupBy] = useState(""),
    [demand, sort] = useState(0),
    [period, limit] = useState(0),
    [page, paginate] = useState(0);
  const preview = useMemo(() => {
    if (!input.trim()) return;
    try {
      return merge(report, parse(input, domain));
    } catch (e) {
      return message(e);
    }
  }, [input, report, domain]);
  const stats = useMemo(() => {
    const values = rows
      .map((r) => r.positions[dates[0]])
      .filter((n) => n !== undefined);
    const count = (min: number, max: number) =>
      values.filter((n) => n >= min && n <= max).length;
    return [
      values.length,
      count(1, 3),
      count(1, 10),
      count(11, 30),
      count(31, 100),
      count(0, 0),
    ];
  }, [dates, rows]);
  const groups = useMemo(
    () => Array.from(new Set(rows.map((r) => r.topic).filter(Boolean))).sort(),
    [rows],
  );
  const last = useMemo(() => new Set(report.latest), [report.latest]);
  function matches(r: Phrase, f: string) {
    const n = r.positions[dates[0]],
      b = r.positions[dates[1]];
    const both = n !== undefined && b !== undefined;
    switch (f) {
      case "latest":
        return last.has(key(r.query));
      case "molecules":
        return /молекул/i.test(r.query);
      case "essential":
        return /эфирн/i.test(r.query);
      case "sample":
        return r.sample;
      case "selection":
        return selection?.has(key(r.query));
      case "fresh":
        return !Object.keys(r.positions).length;
      case "missing":
        return n === undefined;
      case "lost":
        return both && b > 0 && b <= 10 && (n === 0 || n > 10);
      case "entered":
        return both && n > 0 && n <= 10 && (b === 0 || b > 10);
      case "up":
        return both && (n || 101) < (b || 101);
      case "drop":
        return both && (n || 101) > (b || 101);
      case "near":
        return n >= 11 && n <= 20;
      case "top":
        return n > 0 && n <= 10;
      case "outside":
        return n === 0;
      default:
        return true;
    }
  }
  const filtered = rows.filter(
    (r) =>
      (!group || r.topic === group) &&
      key(r.query).includes(key(query)) &&
      matches(r, filter),
  );
  if (demand) filtered.sort((a, b) => (b.count ?? -1) - (a.count ?? -1));
  const result = demand > 0 ? filtered.slice(0, demand) : filtered;
  const shown = period ? dates.slice(0, period) : dates;
  const pages = Math.max(1, Math.ceil(result.length / 100));
  const current = Math.min(pages - 1, page);
  const active = result.slice(current * 100, current * 100 + 100);
  async function submit() {
    if (!preview || typeof preview === "string") return;
    lock(true);
    try {
      const saved = await api("", {
        domain,
        action: "import",
        revision,
        input,
      });
      refresh(await api(domain));
      select(preview.selection);
      filterBy("selection");
      groupBy("");
      search("");
      sort(0);
      paginate(0);
      notify(
        "Добавлено " +
          saved.added +
          " · Совпало " +
          saved.matched +
          " · Заполнено значений " +
          saved.filled +
          " · Конфликтов " +
          saved.conflicts,
      );
      edit("");
      showImport(false);
    } catch (e) {
      notify(message(e));
    } finally {
      lock(false);
    }
  }
  return (
    <>
      <div className="seoBar">
        <a href="/admin/orders" className="solid">
          <ArrowLeft />
          Назад в меню
        </a>
        {domain && (
          <select
            aria-label="Проект"
            value={domain}
            disabled={busy || saving}
            onChange={(e) => open(e.target.value)}
          >
            {domains.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
        )}
        <button disabled={busy || saving} onClick={() => showCreate(!create)}>
          <Plus />
          Домен
        </button>
        {domain && (
          <>
            <button
              disabled={busy || saving}
              onClick={() => showImport(!importing)}
            >
              <Upload />
              Загрузить подборку
            </button>
            {(selection || filter === "sample") && (
              <button
                onClick={() => {
                  select(undefined);
                  filterBy("all");
                  notify("");
                  paginate(0);
                }}
              >
                Убрать подборку
              </button>
            )}
            <button
              className="allCsv"
              disabled={!rows.length}
              onClick={() => save(domain, domain + "-all", rows, dates)}
            >
              <Download />
              Скачать всё · {rows.length} (CSV)
            </button>
          </>
        )}
      </div>
      {create && (
        <form
          className="seoBar"
          onSubmit={async (e) => {
            e.preventDefault();
            await open(
              String(new FormData(e.currentTarget).get("domain")),
              true,
            );
          }}
        >
          <input
            required
            name="domain"
            placeholder="example.ru"
            aria-label="Новый домен"
          />
          <button className="solid" disabled={busy || saving}>
            Добавить проект
          </button>
        </form>
      )}
      {notice && <p role="status">{notice}</p>}
      {importing && (
        <section className="seoImport">
          <strong>Импорт в {domain} · Яндекс</strong>
          <p>
            Одна фраза в строке или CSV в UTF-8. Для истории используйте
            заголовок «Запрос;Группа;Вордстат CSV;2026-12-10». Загружайте только
            данные выбранного домена и региона.
          </p>
          <input
            aria-label="Файл запросов"
            disabled={saving}
            type="file"
            accept=".csv,.txt,.json,.tsv"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              edit("");
              notify("");
              if (f.size > 3000000) {
                notify("Размер файла до 3 МБ");
                return;
              }
              lock(true);
              try {
                edit(await f.text());
              } catch {
                notify("Файл не прочитан");
              } finally {
                lock(false);
              }
            }}
          />
          <textarea
            disabled={saving}
            value={input}
            placeholder="Вставьте запросы"
            onChange={(e) => edit(e.target.value)}
          />
          {typeof preview === "string" ? (
            <p role="alert">{preview}</p>
          ) : (
            preview && (
              <p>
                Новых фраз {preview.added} · Совпадений {preview.matched} ·
                Новых значений {preview.filled} · Конфликтов {preview.conflicts}
                . Существующие значения сохранятся.
              </p>
            )
          )}
          <button
            className="solid"
            disabled={!preview || typeof preview === "string" || saving || busy}
            onClick={submit}
          >
            Подтвердить импорт
          </button>
        </section>
      )}
      {domain && (
        <>
          <div className="seoTitle">
            <div>
              <h1>AI-аналитик</h1>
              <p>
                Позиции {domain} · {report.region || "Регион не указан"} ·
                ТОП-100
              </p>
            </div>
            <div>
              <button className="solid" aria-pressed="true">
                Яндекс
              </button>{" "}
              <button disabled title="Нет данных Google">
                Google
              </button>
            </div>
          </div>
          <p>
            {dates.length
              ? date(dates[0]) +
                (dates[1] ? " / сравнение с " + date(dates[1]) : "") +
                " · Дат " +
                dates.length
              : "Замеров пока нет"}{" "}
            {dates.length > 0 && (
              <>· Без замера на последнюю дату {rows.length - stats[0]}</>
            )}
          </p>
          {dates.length > 0 ? (
            <div className="seoStats">
              {[
                "Проверено",
                "ТОП-3",
                "ТОП-10",
                "11–30",
                "31–100",
                "За ТОП-100",
              ].map((s, i) => (
                <div key={s}>
                  {s}
                  <b>{stats[i]}</b>
                  {!i
                    ? "из " + rows.length
                    : stats[0]
                      ? ((100 * stats[i]) / stats[0]).toFixed(1) + "%"
                      : "—"}
                </div>
              ))}
            </div>
          ) : (
            <aside>
              <strong>Семантика · {rows.length} фраз</strong>Из них с
              частотностью — {rows.filter((r) => r.count !== null).length}.
              Позиции появятся после импорта замеров.
            </aside>
          )}
          {dates.length > 1 && (
            <aside>
              <strong>Что проверить</strong>Вышли из ТОП-10 —{" "}
              {rows.filter((r) => matches(r, "lost")).length}, вошли —{" "}
              {rows.filter((r) => matches(r, "entered")).length}. На местах
              11–20 — {rows.filter((r) => matches(r, "near")).length}. Проверьте
              страницы и CTR в Вебмастере.
            </aside>
          )}
          <p>
            Вордстат · регион и период выгрузки неизвестны. Прочерк означает
            отсутствие данных.
          </p>
          <div className="seoFilters" onChange={() => paginate(0)}>
            <label>
              <Search />
              <input
                placeholder="Поиск по запросам"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </label>
            <select
              aria-label="Позиции"
              value={filter}
              onChange={(e) => filterBy(e.target.value)}
            >
              <option value="all">Все позиции</option>
              {selection && (
                <option value="selection">Загруженная подборка</option>
              )}
              {rows.some((r) => r.sample) && (
                <option value="sample">
                  Подборка · {rows.filter((r) => r.sample).length}
                </option>
              )}
              {last.size > 0 && (
                <option value="latest">Последняя загрузка · {last.size}</option>
              )}
              {Object.entries({
                molecules: "Молекулы",
                essential: "Эфирные масла",
                fresh: "Без замеров за все даты",
                drop: "Падение",
                lost: "Вышли из ТОП-10",
                entered: "Вошли в ТОП-10",
                up: "Рост",
                near: "На местах 11–20",
                top: "В ТОП-10",
                outside: "За ТОП-100",
                missing: "Нет данных",
              }).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
            <select
              aria-label="Группа"
              value={group}
              onChange={(e) => groupBy(e.target.value)}
            >
              <option value="">Все группы</option>
              {groups.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
            <select
              aria-label="Спрос"
              value={demand}
              onChange={(e) => sort(+e.target.value)}
            >
              <option value={0}>Все запросы</option>
              <option value={-1}>По убыванию спроса</option>
              <option value={100}>ТОП-100 по спросу</option>
              <option value={200}>ТОП-200 по спросу</option>
            </select>
            <select
              aria-label="Даты"
              value={period}
              onChange={(e) => limit(+e.target.value)}
            >
              <option value={0}>Все даты</option>
              <option value={4}>4 замера</option>
              <option value={12}>12 замеров</option>
            </select>
            <button
              disabled={!result.length}
              onClick={() => save(domain, domain + "-filtered", result, shown)}
            >
              Скачать выборку
            </button>
          </div>
          <div className="seoKey">
            {ranges.map(([k, t]) => (
              <span className={k} key={k}>
                {t}
              </span>
            ))}{" "}
            — нет замера
            <div>
              <button
                aria-label="Назад"
                disabled={!current}
                onClick={() => paginate(current - 1)}
              >
                ‹
              </button>{" "}
              {current + 1} / {pages}{" "}
              <button
                aria-label="Вперёд"
                disabled={current + 1 >= pages}
                onClick={() => paginate(current + 1)}
              >
                ›
              </button>
            </div>
          </div>
          <div
            className={"seoGrid" + (dates.length ? " measured" : "")}
            key={
              current +
              "-" +
              filter +
              "-" +
              group +
              "-" +
              query +
              "-" +
              period +
              "-" +
              demand
            }
            tabIndex={0}
          >
            <table>
              <thead>
                <tr>
                  <th>Запросы · {result.length}</th>
                  <th>Группа</th>
                  <th>Вордстат · CSV</th>
                  {shown.map((d) => (
                    <th key={d}>{date(d)}</th>
                  ))}
                  {!dates.length && (
                    <>
                      <th>Источник</th>
                      <th>Страница</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {active.map((r) => (
                  <tr key={r.query}>
                    <th scope="row">{r.query}</th>
                    <td>{r.topic || "—"}</td>
                    <td>{r.count ?? "—"}</td>
                    {shown.map((d, i) => {
                      const n = r.positions[d],
                        delta = change(n, r.positions[shown[i + 1]]);
                      return (
                        <td key={d} className={band(n)}>
                          {n === 0 ? "100+" : (n ?? "—")}
                          {delta && (
                            <sup
                              className={
                                delta.startsWith("↑") ? "rise" : "fall"
                              }
                            >
                              {delta}
                            </sup>
                          )}
                        </td>
                      );
                    })}
                    {!dates.length && (
                      <>
                        <td>{r.source || "—"}</td>
                        <td>{r.target || "—"}</td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            {!active.length && (
              <p>
                {rows.length
                  ? "Нет совпадений"
                  : "Загрузите первую подборку фраз"}
              </p>
            )}
          </div>
        </>
      )}
    </>
  );
}
