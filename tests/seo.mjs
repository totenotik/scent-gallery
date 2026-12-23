import assert from "node:assert/strict";
import {
  csv,
  domainName,
  empty,
  merge,
  parse,
} from "../app/admin/seo/model.ts";

const site = "first.example";
assert.equal(domainName("HTTPS://FIRST.EXAMPLE/"), site);
assert.throws(() => domainName("first.example/path"));
const batch = parse(
  "Запрос;Группа;Вордстат CSV;2026-03-10;2026-03-01\nЁлка 10 мл;А;0;100+;—\nелка 10мл;А;0;100+;—\nВторая;Б;—;1;2",
);
const result = merge(empty, batch);
assert.equal(result.matched, 1);
assert.equal(result.added, 2);
assert.equal(merge(result.report, batch).changed, false);
const exported = csv(result.report.rows, result.report.dates, site);
assert.throws(() => parse(exported, "second.example"));
const saved = parse(exported, site);
assert.equal(saved.rows[0].count, 0);
assert.equal(saved.rows[1].count, null);
assert.deepEqual(saved.rows[0].positions, { "2026-03-10": 0 });
const updated = merge(saved, parse("Запрос;2026-03-11;2026-03-10\nВторая;3;5"));
assert.equal(updated.conflicts, 1);
assert.deepEqual(updated.report.rows[1].positions, {
  "2026-03-01": 2,
  "2026-03-10": 1,
  "2026-03-11": 3,
});
assert.deepEqual(saved.rows[1].positions, { "2026-03-01": 2, "2026-03-10": 1 });
assert.throws(() => parse("Запрос;2026-03-11\nТест;0"));
assert.equal(merge(empty, parse("Первый второй\nвторой первый")).added, 2);
assert.match(csv(parse("=SUM(1)").rows, [], site), /'=SUM/);

const sample = Array.from({ length: 205 }, (_, i) => "Фраза " + i);
const curatedFile = [
  "№;Приоритет;Вордстат CSV;Запрос;Группа;Целевая страница",
  ...sample.map((q, i) => [i + 1, 1, 32, q, "А", "https://scentory.ru/"].join(";")),
].join("\n");
const curated = parse(curatedFile, "scentory.ru");
assert.throws(() => parse(curatedFile, site));
assert.throws(() => parse(curatedFile.replace("Фраза 204", "Фраза 0"), "scentory.ru"));
assert.throws(() => merge(empty, curated));
const original = parse([...sample].reverse().join("\n"));
const pinned = merge(original, curated);
assert.equal(pinned.changed, true);
assert.deepEqual(pinned.report.rows, original.rows);
assert.equal(pinned.report.top205[0], "фраза 0");
assert.equal(merge(pinned.report, curated).changed, false);
assert.deepEqual(merge(pinned.report, batch).report.top205, pinned.report.top205);
console.log("SEO OK");
