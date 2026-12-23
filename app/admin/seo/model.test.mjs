import assert from "node:assert/strict";
import { empty, merge, parse } from "./model.ts";

const site = "first.example";
const batch = parse("Новый запрос");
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
