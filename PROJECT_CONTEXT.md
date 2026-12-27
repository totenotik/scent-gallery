# Галерея Ароматов

Репозиторий [totenotik/scent-gallery](https://github.com/totenotik/scent-gallery), пакет `my-scent-gallery` версии 0.1.0. Основная ветка на момент сверки — main.

- Next.js 16.4.3 с App Router и React 19.3.0. Витрина / и /candlescience читает единый справочник. Устаревшие демонстрационные карточки не выводятся. Личный кабинет читает заказы из PostgreSQL после проверки доступа.
- `app/layout.tsx` подключает локальный вариативный Manrope через `app/manrope.css` и общие стили `app/globals.css`. Tailwind CSS 4 подключён через загрузчик Turbopack. В `public/` лежат SVG.
- `next.config.ts` задаёт standalone для Docker и agentFeedback. Для актуального HTML после правок кабинета отключены cacheComponents и partialPrefetching. Dockerfile собирает проект на Node 20 Alpine и запускает server.js на порту 3000. Compose описывает приложение, PostgreSQL 15, том данных и внешнюю сеть. Витрина запрашивает правила бонусов и может показать каталог при недоступности БД.
- TypeScript 5 работает в строгом режиме. Типы маршрутов для LayoutProps генерирует Next.js. ESLint 9 использует конфигурации Next.js для TypeScript и Core Web Vitals.
- npm фиксирует дерево зависимостей в package-lock.json. Скрипт в `scripts/` проверяет рабочие файлы до запуска и сборки. GitHub Actions в `.github/workflows/` запускает проверки на Node 24.

Правила подготовки контента и замеров с растущим каталогом собраны в [PERFORMANCE.md](PERFORMANCE.md).

## PostgreSQL в Compose

Сервис db получает DB_USER, DB_PASSWORD и DB_NAME как POSTGRES_USER, POSTGRES_PASSWORD и POSTGRES_DB. Для scentory-app Compose задаёт DB_USER=scentory_app, берёт DB_PASSWORD из обязательного APP_DB_PASSWORD и передаёт DB_NAME. Порядок раздельной настройки ролей описан в OPERATIONS.md. Перед запуском server.js Node загружает scripts/database-url.mjs и формирует DATABASE_URL для db на порту 5432 с кодированием компонентов URI. Сборка Next.js не требует доступа к базе или её пароля.

## Эксплуатация

Рабочий сайт https://scentory.ru/ размещён в Selectel. Подтверждённое состояние Brenda, границы резервного копирования и восстановление описаны в [OPERATIONS.md](OPERATIONS.md). При работе с инфраструктурой прочитать этот документ и [RECOVERY.md](RECOVERY.md).

Кабинет /admin работает локально по инструкции docs/studio/README.md. Код страниц и SEO читает один справочник. Изменения .studio не попадают в Git.
- Первая загрузка масел выполняется владельцем через кабинет. Инструкция и источники в docs/studio/README.md. Внешний доступ к черновикам закрыт, начальный набор размещён в публичном Git по согласованию.
