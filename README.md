# WORLD OF SAMOLЁTIKS

Задача - уничтожить все самолёты пока они не уничтожат тебя

"пробел" - выстрел

"F" - форсаж

## Разработка

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # статический экспорт в ./out
```

## Деплой на GitHub Pages

Игра собирается как статический сайт (`output: 'export'`) и публикуется автоматически
через GitHub Actions — `.github/workflows/deploy.yml` при пуше в `main`.

Живая версия: https://maltsevnikita.github.io/plane/

Так как сайт живёт в подкаталоге `/plane/`, при сборке задаётся
`NEXT_PUBLIC_BASE_PATH=/plane` (иначе ассеты из `/_next/...` не найдутся).
Если репозиторий будет переименован — поправь эту переменную в workflow.

Одноразовая настройка в репозитории:
**Settings → Pages → Source: GitHub Actions**.
