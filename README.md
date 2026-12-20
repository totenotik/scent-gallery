# SCENTORY

[Кабинет владельца и снимки интерфейса](docs/studio/README.md)

This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Заявки и кабинеты

Клиент входит через /account. Заказы привязаны к серверной сессии. Гостевые заявки видны только владельцу через /admin/orders. Совпадение почты не открывает чужую историю. На полке показаны оплаченные покупки без отменённых заказов. Восстановление пароля и проверка адреса электронной почты пока не подключены.

До переключения сайта выполнить резервное копирование по OPERATIONS.md и применить ops/orders.sql владельцем базы SCENTORY с ролью приложения scentory_app. Миграция добавляет схему shop. При откате приложения сохранить таблицы. Без миграции оформление не заработает. Не использовать автоматическое переключение версии при изменении Compose и схемы.

Для справочника СДЭК в окружении сервера задать CDEK_ENABLED=true и CDEK_MODE=live. Подключить только CDEK_CLIENT_ID и CDEK_CLIENT_SECRET общего договора из хранилища секретов. Тестовая среда требует отдельной пары. Проверить выдачу и выбор ПВЗ без отправки заказа. Кеш на 12 часов, при ошибке допускается сверка до 24 часов. Ручной адрес требует проверки. Карта открывается по ссылке на Яндекс Карты.

### Автоматизация после оплаты

CDEK_CREATE_ENABLED по умолчанию false. Оставить CDEK_AUTO_FROM пустым до подключения банка. Серверный обработчик банка должен проверить подлинность события и полное зачисление, в одной транзакции записать shop.payment_events с уникальным receipt, order_id, amount в копейках, currency RUB, confirmed_at и отметить заказ paid. При отмене платежа требуется revoked. У роли сайта нет права записи платёжных событий. Одна отметка администратора не создаёт отправление.

Перед включением сверить применимость договорных тарифов, объявленной стоимости 100 ₽ и упаковки 1 кг для ассортимента. Пункт приёма в Перми на Солдатова, 29/2 должен однозначно находиться в справочнике. CDEK_SHIPMENT_POINT дополнительно ограничивает выбор по коду. Установить CDEK_AUTO_FROM в ISO 8601 с часовым поясом и CDEK_CREATE_ENABLED=true только после проверки банка и тестовой отправки в учебной среде. На сервере требуется отдельный периодический запуск без перекрытий, например раз в минуту через планировщик.

    docker compose exec -T scentory-app node --import ./scripts/database-url.mjs ./scripts/cdek.mjs

Задание повторно сверяет пункт, выбирает минимальную цену среди тарифов склад–склад, регистрирует одно место, получает трек по UUID на следующем запуске. Цена перевозчика не меняет уже оплаченную клиентом сумму. При состоянии review или зависшем posting сверить SCENTORY-номер в кабинете перевозчика. Не повторять POST. При сбое до регистрации убедиться в наличии тарифа, прав договора и действительности ПВЗ.

### Локальные проверки

После npm run verify применить ops/orders.sql на одноразовой локальной базе PostgreSQL. Указать PGHOST с абсолютным путём к Unix-сокету, PGPORT, PGDATABASE, PGUSER без DATABASE_URL. Для tests/orders.mjs нужна роль приложения и Chromium. Для tests/shipment.mjs нужен владелец тестовой схемы. Обе проверки запускаются с SC_TEST_DB=1 и имитируют ответы СДЭК. Вторая проверка откатывает транзакцию.

### Накладная из заказа администратора

В «Заказы» откройте нужную заявку с проверенным ПВЗ. Сначала сохраните правки. «Создать трек» сразу регистрирует отправление по сохранённым данным, в том числе до оплаты. Для этого действия нужны CDEK_ENABLED и ключи договора. CDEK_CREATE_ENABLED управляет только автоматическим заданием. Нет наложенного платежа. Один пакет 18 × 17 × 16 см, начальный вес 1 кг для всех фасовок, объявленная стоимость 100 ₽. Перед передачей перевозчику сверьте фактический вес, размеры, содержимое, стоимость и итоговый тариф. Стоимость доставки в заказе не перезаписывается.

«Проверить трек» запрашивает номер по UUID. При неопределённом результате регистрации сверьте SCENTORY-номер в СДЭК вручную. Не запускайте повторное создание и не удаляйте запись отправления.
