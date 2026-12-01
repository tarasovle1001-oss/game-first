# Сборка для тестеров

1. `VITE_RELEASE=1 pnpm build` - английский по умолчанию, экран 18+, версия на экране, без панели разработчика и без текста промптов.
2. `node tools/release/obfuscate.cjs dist/index.html out/test-city.html` - код и тексты в кодированную таблицу строк (нужен `javascript-obfuscator`, ставится отдельно: `npm i javascript-obfuscator puppeteer-core` в любой папке вне репозитория).
3. `node tools/release/smoke.cjs /abs/out/test-city.html /tmp/shot` - headless Chrome: экран 18+, новая игра, 250 нажатий, ошибки консоли, скриншоты.

Панель разработчика в такой сборке: в консоли `localStorage.setItem("test-city.dev","1")` и перезагрузить.
Это защита от "открыл файл и скопировал", не от человека, который сел разбирать: всё, что исполняется в браузере, достать можно.
