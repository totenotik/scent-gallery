export type Phrase = {
  query: string;
  topic: string;
  count: number | null;
  positions: Record<string, number>;
  source?: string;
  reference?: string;
  target?: string;
  start?: string;
  sample?: boolean;
};
export type Report = {
  dates: string[];
  rows: Phrase[];
  region?: string;
  latest?: string[];
  top205?: string[];
};
export const empty: Report = { dates: [], rows: [] };
export const key = (s: string) =>
  s
    .toLowerCase()
    .replace(/ё/g, "е")
    .trim()
    .replace(/\s+/gu, " ")
    .replace(/(\d) мл(?![а-яa-z])/gu, "$1мл");
export function domainName(value: string) {
  const input = value
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/$/, "");
  if (!/^[a-zа-яё0-9.-]+$/u.test(input) || input.length > 253)
    throw Error("Введите домен без пути и порта");
  const host = new URL("https://" + input).hostname;
  if (
    !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{1,62}$/.test(
      host,
    ) ||
    host.length > 253
  )
    throw Error("Проверьте домен");
  return host;
}
function matrix(text: string) {
  const first = text.split(/\r?\n/, 1)[0];
  const sep = first.includes("\t")
    ? "\t"
    : first.includes(";")
      ? ";"
      : /^(?:")?(запрос|фраза|query)/i.test(first) && first.includes(",")
        ? ","
        : "";
  const rows: string[][] = [];
  let cell = "",
    row: string[] = [],
    quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"' && (quoted || !cell)) {
      if (quoted && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && (c === sep || c === "\n")) {
      row.push(cell.trim());
      cell = "";
      if (c === "\n") {
        if (row.some(Boolean)) rows.push(row);
        row = [];
      }
    } else cell += c;
  }
  if (quoted) throw Error("Незакрытые кавычки");
  if (row.length || cell.trim()) rows.push([...row, cell.trim()]);
  return rows;
}
function numeric(s: string, max: number) {
  if (!s || s === "—" || s === "-") return null;
  if (!/^\d+$/.test(s) || Number(s) > max)
    throw Error("Недопустимое число в файле");
  return Number(s);
}
export function parse(input: string, domain?: string) {
  const text = input.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  if (text.includes("\u0000") || text.includes("�"))
    throw Error("Сохраните файл в UTF-8");
  let lines: string[][];
  if (text.trimStart().startsWith("{")) {
    const data = JSON.parse(text);
    if (!Array.isArray(data.rows)) throw Error("Нет строк в JSON");
    lines = [
      ["Запрос", "Группа", "Частотность"],
      ...data.rows.map((r: Phrase) => [
        String(r.query ?? ""),
        String(r.topic ?? ""),
        String(r.count ?? ""),
      ]),
    ];
  } else lines = matrix(text);
  // The curated file selects existing rows only. Its numbers are not measurements.
  if (lines[0]?.[0] === "№" && lines[0]?.[1] === "Приоритет") {
    if (domain !== "scentory.ru") throw Error("Подборка только для scentory.ru");
    const header = lines.shift()!;
    const query = header.indexOf("Запрос");
    const target = header.indexOf("Целевая страница");
    const order = lines.map((row, i) => {
      if (row[0] !== String(i + 1) || !["1", "2"].includes(row[1]) ||
          !row[query] || !row[target]?.startsWith("https://scentory.ru/"))
        throw Error("Проверьте строку подборки № " + (i + 1));
      return key(row[query]);
    });
    if (order.length !== 205 || new Set(order).size !== 205)
      throw Error("Для Топ-205 нужны 205 уникальных запросов");
    return { rows: [], dates: [], top205: order };
  }
  const header = /^(запрос|запросы со словами|фраза|query|keyword)$/i.test(
    lines[0]?.[0],
  )
    ? lines.shift()!
    : ["Фраза", "Частотность", "Группа"];
  const index = (re: RegExp) => header.findIndex((c) => re.test(c));
  const col = index(
      /^вордстат|^частотность|^запросов$|^число запросов|^count$/i,
    ),
    group = index(/^(группа|тема|блок|topic)$/i);
  const project = index(/^домен$/i);
  if (project >= 0 && domain && lines.some((row) => row[project] !== domain))
    throw Error("Этот CSV относится к другому домену");
  const reference = index(/файлы вордстата|^файл и строка|^ссылка на строку/i);
  const target = index(/страница/i),
    source = index(/^источник/i),
    start = index(/^старт$/i);
  const dates = header.filter((h) => /^\d{4}-\d\d-\d\d$/.test(h));
  if (
    dates.some((d) => new Date(d).toISOString().slice(0, 10) !== d) ||
    new Set(dates).size !== dates.length
  )
    throw Error("Проверьте даты");
  if (!lines.length || lines.length > 10000 || dates.length > 366)
    throw Error("Нужно от 1 до 10 000 строк и до 366 дат");
  const fields = dates.map((d) => header.indexOf(d));
  const rows = lines.map((l, i) => {
    const query = l[0]?.trim();
    if (
      !query ||
      query.length > 400 ||
      l.some((s) => s.length > 1000) ||
      l.length > header.length ||
      (dates.length && l.length !== header.length)
    )
      throw Error("Проверьте строку данных № " + (i + 1));
    const positions: Record<string, number> = {};
    dates.forEach((d, j) => {
      const s = l[fields[j]],
        n = s === "100+" ? 0 : numeric(s, 100);
      if (n === 0 && s !== "100+")
        throw Error("Вне сотни обозначайте как 100+");
      if (n !== null) positions[d] = n;
    });
    return {
      query,
      topic: l[group] || "",
      count: numeric(l[col], 2147483647),
      positions,
      source: l[source] || (reference >= 0 ? "Вордстат CSV" : undefined),
      reference: l[reference],
      target: l[target],
      start: l[start],
    };
  });
  return { rows, dates };
}
export function merge(current: Report, batch: Report) {
  const rows = current.rows.slice(),
    map = new Map(rows.map((r, i) => [key(r.query), i]));
  if (batch.top205) {
    const selection = new Set(batch.top205);
    const missing = batch.top205.filter((q) => !map.has(q));
    if (missing.length) throw Error("В проекте отсутствуют запросы: " + missing.length);
    return {
      report: { ...current, top205: batch.top205 },
      added: 0, filled: 0, conflicts: 0, matched: selection.size, selection,
      changed: batch.top205.some((q, i) => current.top205?.[i] !== q),
      curated: true,
    };
  }
  const dates = [...new Set([...current.dates, ...batch.dates])]
    .sort()
    .reverse();
  let added = 0,
    matched = 0,
    conflicts = 0,
    filled = 0;
  const selection = new Set<string>();
  for (const p of batch.rows) {
    const k = key(p.query),
      idx = map.get(k);
    selection.add(k);
    if (idx === undefined) {
      map.set(k, rows.length);
      rows.push(p);
      added++;
      continue;
    }
    matched++;
    const prev = rows[idx],
      positions = { ...prev.positions };
    for (const [d, n] of Object.entries(p.positions)) {
      if (positions[d] === undefined) {
        positions[d] = n;
        filled++;
      } else if (n !== positions[d]) conflicts++;
    }
    if (p.count !== null && p.count !== prev.count) {
      if (prev.count === null) filled++;
      else conflicts++;
    }
    rows[idx] = {
      ...prev,
      positions,
      count: prev.count ?? p.count,
      ...(prev.count === null && p.count !== null
        ? {
            source: p.source ?? prev.source,
            reference: p.reference ?? prev.reference,
          }
        : {}),
    };
  }
  if (
    rows.length > 20000 ||
    dates.length > 366 ||
    dates.length * rows.length > 1500000
  )
    throw Error("Слишком большой отчёт");
  return {
    curated: false,
    report: { ...current, rows, dates, latest: Array.from(selection) },
    added,
    matched,
    filled,
    conflicts,
    selection,
    changed: !!(added || filled || current.dates.length !== dates.length),
  };
}
export function csv(rows: Phrase[], dates: string[], domain: string) {
  const cell = (value: string | number | null | undefined) => {
    let s = String(value ?? "—");
    if (/^\s*[=+@-]/.test(s)) s = "'" + s;
    return /[;"\r\n]/.test(s) ? '"' + s.replaceAll('"', '""') + '"' : s;
  };
  return (
    "\uFEFF" +
    [
      [
        "Запрос",
        "Группа",
        "Вордстат CSV",
        "Источник",
        "Страница",
        "Старт",
        "Ссылка на строку",
        "Домен",
        ...dates,
      ],
      ...rows.map((r) => [
        r.query,
        r.topic,
        r.count,
        r.source ?? "",
        r.target ?? "",
        r.start ?? "",
        r.reference ?? "",
        domain,
        ...dates.map((d) => (r.positions[d] === 0 ? "100+" : r.positions[d])),
      ]),
    ]
      .map((line) => line.map(cell).join(";"))
      .join("\r\n") +
    "\r\n"
  );
}
