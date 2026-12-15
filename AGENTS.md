<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Работа с scent-gallery
- Перед работой с рабочим сервером прочитай OPERATIONS.md. Не путай локальную копию Codex с сервером Selectel.

- Начинай с чтения AGENTS.md, PROJECT_CONTEXT.md, PROGRESS.md, TODO.md, RECOVERY.md, CHANGELOG.md и README.md. Проверь ветку и изменения через `git status -sb`, текущий коммит через `git log -1 --oneline`.
- До записи проверь наличие и размеры основных файлов, выполни `node scripts/check-integrity.mjs`. При неожиданно пустых или отсутствующих файлах останови запись и проведи диагностику по RECOVERY.md. При отсутствии .git в рабочей копии выясни причину.
- Используй существующий репозиторий и рабочую директорию. Сохраняй функциональность и изменения пользователя, включая неотслеживаемые файлы и индекс. Не создавай проект заново поверх существующего. Не подменяй файлы пустыми или заглушками.
- Без явного разрешения запрещены очистка рабочей директории, `git reset --hard`, `git clean -fd`, принудительная отправка (включая force-with-lease) и другие разрушительные операции.
- Не сохраняй в Git пароли, токены и иные секреты. Проверяй состав изменений перед добавлением в индекс.
- После каждого значимого этапа актуализируй документы по подтверждённым фактам. Перед завершением проверь `git status -sb`, `git diff`, `git diff --cached`, новые файлы и результаты проверок. Сверь ветку с GitHub и перечисли неотправленные изменения. Если сверка недоступна, сообщи об этом.
