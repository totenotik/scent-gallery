import { execFileSync } from "node:child_process";
import { lstatSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const required = new Set([
  "package.json", "package-lock.json", "tsconfig.json", "next.config.ts",
  "eslint.config.mjs", "app/layout.tsx", "app/page.tsx", "app/globals.css",
  "components/ProductCard.tsx", "scripts/check-integrity.mjs",
  "AGENTS.md", "PROJECT_CONTEXT.md", "PROGRESS.md", "TODO.md",
  "RECOVERY.md", "CHANGELOG.md",
]);
const errors = new Set();
const git = (...args) => execFileSync("git", ["--no-optional-locks", "-c", "diff.autoRefreshIndex=false", ...args], {
  cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"],
  env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
});

function inspectGit() {
  const head = git("rev-parse", "--verify", "HEAD").trim();
  console.log("HEAD", head);
  const status = git("status", "--short", "--branch", "--no-renames").trimEnd();
  console.log(status);
  // Compare both index and working tree, including staged deletions.
  for (const args of [[], ["--cached", "HEAD"]]) {
    const deleted = git("diff", "--no-ext-diff", "--no-renames",
      "--diff-filter=D", "--name-only", "-z", ...args, "--");
    for (const path of deleted.split("\0").filter(Boolean)) {
      errors.add("Удалён отслеживаемый файл " + path);
    }
  }
  if (git("ls-files", "-u")) errors.add("Есть конфликты Git");
}

function collect(dir = "") {
  for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
    const path = dir ? dir + "/" + entry.name : entry.name;
    if (entry.isDirectory()) {
      if (![".git", ".next", "node_modules", "coverage", "out", "build", ".vercel"].includes(entry.name)) {
        collect(path);
      }
    } else if (entry.isFile() && /\.(?:[cm]?[jt]sx?|css|scss|sass|less|mdx|json)$/i.test(path)) {
      required.add(path);
    }
  }
}

function inspect(path) {
  const file = join(root, path);
  try {
    if (!lstatSync(file).isFile()) return errors.add("Ожидался файл " + path);
    const content = readFileSync(file, "utf8");
    if (!content.trim()) return errors.add("Пустой файл " + path);
    if (!/\.json$/i.test(path)) return;
    let data;
    try {
      data = JSON.parse(content);
    } catch {
      return errors.add("Некорректный JSON " + path);
    }
    if (path === "package.json" || path === "package-lock.json") {
      if (!data?.name || !data.version) errors.add("Нет имени или версии в " + path);
      if (path === "package.json") console.log(data.name, data.version);
      else if (!data.lockfileVersion) errors.add("Нет lockfileVersion в " + path);
    }
  } catch (error) {
    errors.add("Не удалось прочитать " + path + " (" + error.code + ")");
  }
}

try {
  // A standalone Docker build context can lack both Git and its metadata.
  if (readdirSync(root).includes(".git")) inspectGit();
  else if (process.env.SCENT_DOCKER_BUILD === "1") console.warn("Docker без .git, проверка Git пропущена");
  else errors.add("Отсутствует .git в корне проекта");
} catch (error) {
  errors.add("Не удалось проверить Git (" + (error.code ?? error.status) + ")");
}
try {
  collect();
} catch (error) {
  errors.add("Ошибка обхода каталогов " + error.message);
}
for (const path of required) inspect(path);
for (const message of errors) console.error(message);
if (errors.size) process.exitCode = 1;
else console.log("Целостность файлов проверена");
