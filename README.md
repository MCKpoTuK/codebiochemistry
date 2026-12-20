# Биохимия — интерактивный путеводитель

Учебный сайт для студентов-медиков: путь «организм → орган → клетка → метаболический путь → реакция».
Модуль 1 «Белки» — 16 тем из Markdown с формулами в LaTeX и интерактивными схемами; модуль 2 «Углеводы» (печень) — компонент «Гликолиз».

## Что в репозитории

| Путь | Что это |
|---|---|
| `demo/` | Демоверсия сайта: HTML, CSS, JS без сборки |
| `demo/assets/` | Иллюстрации (`*.webp` — для сайта, `*-original.png` — исходники) |
| `REDESIGN.md` | **Редизайн 2.0**: Material Design 3 в цветах брендбука «Анатомия Знаний», план и новшества |
| `demo/fonts/`, `tools/fonts.py` | Фирменные шрифты Circe и TT Masters: как подключить — `demo/fonts/README.md` |
| `demo/content/<модуль>/` | **Учебный контент**: темы в Markdown + LaTeX, справочники JSON, рисунки. Как писать — `demo/content/README.md` |
| `tools/src/mol3d.js` | 3D-модели белков и синапса на three.js; сборка `npm run build:3d` → `demo/vendor/mol3d.js`, грузится только на страницах с 3D |
| `tools/build-content.mjs` | Сборка контента: `cd tools && npm install && npm run build` → `demo/content.js` (формулы KaTeX рендерятся заранее) |
| `demo/brand.css` | Логотип и медведь-маскот из брендбука (маски data URI, перекрашиваются под тему) |
| `design.md` | Дизайн-система v1: схемы, стиль формул (цвета заменены токенами M3 из `REDESIGN.md`) |
| `PLAN.md` | План разработки и бэклог MVP |
| `image-prompts.md` | Промпты для генерации иллюстраций |

## Запуск локально

```bash
npx serve demo
```

или просто откройте `demo/index.html` в браузере.

## Публикация

Сайт публикуется на GitHub Pages workflow-файлом `.github/workflows/pages.yml` при каждом пуше в `main`.
В настройках репозитория: **Settings → Pages → Source: GitHub Actions**.
