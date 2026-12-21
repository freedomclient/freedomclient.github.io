# Почему в корне лежат index.html и _astro/

Пока в Settings → Pages стоит «Deploy from a branch», GitHub Pages отдаёт файлы прямо из корня ветки main.
Поэтому в корне лежит копия собранного сайта (`npm run build`, потом `dist/index.html` и `dist/_astro/` в корень).

Когда в Settings → Pages будет выбрано **Source: GitHub Actions**, сайт будет собирать workflow, а `index.html`, `_astro/`, `.nojekyll` и этот файл в корне можно удалить.
