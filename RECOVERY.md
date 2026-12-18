# Восстановление scent-gallery

## Новый чат или новая среда

1. Выбери среду Codex Cloud с подключённым репозиторием `totenotik/scent-gallery`. В этой среде проект находился в `/workspace/scent-gallery`. Проверь путь командой `git rev-parse --show-toplevel`. Если рабочая копия сохранилась, используй её. Прочти AGENTS.md и остальные документы проекта.
2. Если среда потеряна, проверь наличие другой рабочей копии и резервных копий. GitHub содержит только отправленные коммиты. Выбери нужную ветку при подключении репозитория. При отсутствии копии клонируй в новый свободный каталог и перейди в него.

```sh
git clone https://github.com/totenotik/scent-gallery.git scent-gallery-recovered
cd scent-gallery-recovered
```

3. В корне проверь состояние до установки или записи.

```sh
git status -sb
git log -1 --oneline
git branch -vv
git remote get-url origin
git ls-remote origin HEAD 'refs/heads/*'
git diff --stat
git diff --cached --stat
git ls-files --deleted
wc -c package*.json app/* components/* scripts/check-integrity.mjs
node scripts/check-integrity.mjs
```

Не публикуй URL с учётными данными. В старом коммите скрипта может ещё не быть. Если пропали файлы или .git, останови изменения в этой копии до выяснения причин.

## Сохранение локальной работы

Перед восстановлением создай защищённую резервную копию вне дерева проекта и вне временной среды. Сохрани отдельно индекс, рабочие изменения и локальные коммиты. Пример для Bash при заданном пути BACKUP к приватному хранилищу с достаточным местом.

```sh
umask 077
backup_dir=$(mktemp -d "${BACKUP:?}/scent.XXXXXXXX") || exit 1
git bundle create "$backup_dir/history.bundle" --all HEAD
git bundle verify "$backup_dir/history.bundle"
git diff --binary --cached > "$backup_dir/index.patch"
git diff --binary > "$backup_dir/work.patch"
git ls-files --others --exclude-standard -z > "$backup_dir/new.list"
tar -cf "$backup_dir/new.tar" --null -T "$backup_dir/new.list"
tar -tf "$backup_dir/new.tar"
```

Проверь успешность каждого шага и содержимое копии. Отдельно сохрани нужные игнорируемые файлы, секреты и данные тома БД в защищённом хранилище. История содержит пароль из Compose. Не прикладывай архивы к публичным отчётам. При повреждении Git сначала сохрани полную копию каталога с метаданными. Для обычной передачи между средами проверь diff, добавь только выбранные безопасные файлы, создай коммит и после согласования отправь рабочую ветку в GitHub. Сверь SHA с удалённым.

## Ветка и диагностика

После сохранения данных проверь origin, затем выполни `git fetch origin` и `git branch -avv`. Для сравнения с main используй `git rev-list --left-right --count HEAD...origin/main`. Первое число показывает локальные уникальные коммиты, второе — удалённые. Для своей опубликованной ветки подставь её вместо main. При отсутствии upstream проверь имя ветки явно. В чистой копии для нужной ветки допустимо `git merge --ff-only origin/main`, если цель именно main. При расхождении изучи `git log --left-right --oneline HEAD...origin/main` и согласуй объединение.

Для подозрительного файла сравни рабочую копию, индекс и подтверждённый коммит, например

```sh
wc -c app/page.tsx
git cat-file -s :app/page.tsx
git cat-file -s HEAD:app/page.tsx
git diff -- app/page.tsx
git diff --cached -- app/page.tsx
git log --oneline -- app/page.tsx
git fsck --full
```

Проверь также пробельные файлы, путь, ветку и ошибки чтения. При необходимости сравни с `git show origin/main:app/page.tsx`. Для проверки используй отдельное дерево `git worktree add --detach ../scent-review origin/main` в свободном пути. Переноси только согласованные файлы после сравнения и резервирования. Для восстановления патчей в отдельной чистой копии на исходном коммите примени сначала `git apply --check --index` и `git apply --index` к непустому index.patch, затем `git apply --check` и `git apply` к непустому work.patch. Распакуй new.tar отдельно, проверь совпадения имён перед переносом. При конфликте остановись и сравни версии вручную.

## Зависимости и запуск

Используй Node.js 24 и npm как в CI. Проверь `node -v`, `npm -v`, манифест, lock-файл и скрипты установки. Для доверенной чистой копии с доступом к registry.npmjs.org по HTTPS выполни `npm ci`. Команда заменяет node_modules. В существующей среде сначала проверь `npm ls --depth=0`. При несовпадении lock-файла сверь оба файла с нужным коммитом, не обновляй версии автоматически.

Для загрузки Geist при сборке и первой компиляции страницы нужен исходящий HTTPS (TCP 443) к fonts.googleapis.com для CSS и fonts.gstatic.com для файлов шрифтов. При сбое проверь разрешения, прокси и доверенные сертификаты. Не отключай проверку TLS.

```sh
npm run check:integrity
npm run verify
npm run dev
```

verify последовательно запускает проверку файлов, typecheck, lint и build. Перед build проверка файлов повторяется. В другом терминале проверь `curl -fsS http://localhost:3000/` и заголовок «Галерея Ароматов», три карточки и цены. Уточни порт по выводу dev. Для Docker без .git проверяются только файлы. Для локальной работы с галереей Compose не требуется.

Если npm сообщает ENOENT или EACCES для домашнего кэша, укажи доступный временный каталог только на время установки, например `npm ci --cache /workspace/work/npm-cache` в данной среде. Не отключай проверку контрольных сумм.

При отсутствии .git скрипт завершится ошибкой, кроме шага сборки Docker с SCENT_DOCKER_BUILD=1. В обычной рабочей копии не задавай эту переменную. При намеренном удалении или переименовании файлов проверь diff и обнови список обязательных путей. До фиксации удаления проверка сообщит об отличии от HEAD. Повтори проверку после фиксации.

## Docker за облачным прокси

В этой среде npm внутри node:20-alpine сообщил SELF_SIGNED_CERT_IN_CHAIN. Для сборки без изменения конфигурации среды можно использовать временную копию Dockerfile за пределами проекта. Проверенный вариант для Linux x64 с BuildKit и доверенным системным набором сертификатов приведён ниже. Перед запуском сверь строки RUN с текущим Dockerfile. Кэш заполняется отдельно для Alpine (musl), сертификаты доступны только на этапе сборки.

```bash
(
  set -eu
  tmp=$(mktemp -d)
  cp package.json package-lock.json "$tmp/"
  (cd "$tmp" && npm ci --libc=musl --ignore-scripts --cache "$tmp/cache" --no-audit)
  sed -e 's|^RUN npm ci$|RUN --mount=type=bind,from=npmcache,target=/root/.npm,rw npm ci --offline --no-audit|' \
      -e 's|^RUN SCENT|RUN --mount=type=secret,id=proxy_ca,target=/etc/ssl/certs/ca-certificates.crt,required=true NODE_EXTRA_CA_CERTS=/etc/ssl/certs/ca-certificates.crt NEXT_TURBOPACK_EXPERIMENTAL_USE_SYSTEM_TLS_CERTS=1 SCENT|' \
      Dockerfile > "$tmp/Dockerfile.cloud"
  docker build -f "$tmp/Dockerfile.cloud" --build-context npmcache="$tmp/cache" \
    --secret id=proxy_ca,src=/etc/ssl/certs/ca-certificates.crt .
)
```

## Подготовка к обновлению Compose

- В новой установке создайте закрытый файл .env по образцу .env.example с правами 600. На существующем сервере сохраните локальные .env и docker-compose.yml в защищённом архиве и проверьте резервную копию базы. Не перезаписывайте .env шаблоном.
- После разделения ролей проверьте DB_USER, DB_NAME, DB_PASSWORD и APP_DB_PASSWORD. Дамп pg_dump не включает роли кластера. В новом кластере отдельно создайте администратора, до восстановления объектов с правами приложения создайте scentory_app по OPERATIONS.md. Для старых копий без APP_DB_PASSWORD учитывайте версию Compose и выполните переход до открытия доступа сайту. Не возвращайте скомпрометированные пароли. Для пароля с долларом используйте одинарные кавычки и сохраняйте каждый буквальный доллар один раз. Не кодируйте пароль для URL вручную. Переменные оболочки имеют приоритет над .env. Учитывайте это при проверке и запуске.
- Проверьте конфигурацию командой docker compose --env-file .env config --quiet. Полный вывод config и inspect может содержать секреты. Успешная проверка синтаксиса не подтверждает доступ к базе. До обновления сверьте подключение с действующими учётными данными через клиент PostgreSQL с запросом пароля.
- Сохраните имя проекта scent-gallery, том scent-gallery_scentory_pgdata и внешнюю сеть souwers-feedback-server_feedback. Не удаляйте том. POSTGRES_* задают начальные значения для пустого каталога данных. Изменение .env не обновляет пароль существующей роли.
- Новая команда Compose требует сборки нового образа приложения с scripts/database-url.mjs. Не применяйте её к старому образу. Для отката сохраните прежний образ вместе с соответствующей конфигурацией. Обновление действующего сервера согласуйте отдельно.

## Сервер Brenda

Порядок проверки журналов и восстановления облачной копии, расположение ручных копий и перечень данных вне архивов см. в [OPERATIONS.md](OPERATIONS.md).

## Кабинет владельца в локальной ветке

Остановите локальный сервер, сохраните папку .studio целиком вместе с catalog.json и обложками WebP отдельно от Git. Сначала проверьте копию в отдельной рабочей папке. Откат кода не восстанавливает данные. Серверные копии PostgreSQL и Selectel содержимое локальной .studio не покрывают.
