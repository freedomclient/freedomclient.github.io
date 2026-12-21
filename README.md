# FreedomClient: сайт

Сайт [freedomclient.github.io](https://freedomclient.github.io): функции клиента, лидерборд, титулы и аккаунты.
Сделан на [Astro](https://astro.build) и TypeScript. Данные берёт из API на Cloudflare Worker (`freedom-client.snngsneg.workers.dev`).

## Запуск у себя

Нужен Node.js 22 или новее.

```sh
npm install
npm run dev      # http://localhost:4321
npm run build    # проверка типов и сборка в dist/
npm run preview  # посмотреть собранный dist/
```

Другой адрес API можно задать в файле `.env`:

```
PUBLIC_API=http://localhost:8787
```

## Публикация

Каждый пуш в `main` запускает `.github/workflows/deploy.yml`: он ставит зависимости, проверяет типы, собирает сайт и выкладывает его на GitHub Pages.

Один раз нужно включить: **Settings → Pages → Source → GitHub Actions**.
Адрес API для сборки можно поменять без правки кода: **Settings → Secrets and variables → Actions → Variables → `PUBLIC_API`**.

## Где что лежит

| Файл | Что там |
| --- | --- |
| `src/pages/index.astro` | шапка, подвал и место для страниц |
| `src/layouts/Base.astro` | `<head>`, шрифты, мета-теги |
| `src/styles/global.css` | весь стиль |
| `src/scripts/app.ts` | страницы (`#/features`, `#/top`, `#/titles`, аккаунт) и переходы между ними |
| `src/scripts/tee.ts` | тии на холсте и моушн блюр в шапке |
| `src/scripts/motion.ts` | появление блоков при прокрутке, сферы, блик на кнопках |
| `src/scripts/config.ts` | ссылки, титулы, тексты ошибок, версия |
| `src/scripts/features.ts` | список функций |
| `src/scripts/skins.ts` | скины тиев из клиента |
| `src/scripts/types.ts` | типы ответов API |

Страницы переключаются через `#/...`, поэтому ссылки из писем (`#/verify`, `#/reset`) работают на GitHub Pages без настройки сервера, а при обновлении страницы открывается главная.
