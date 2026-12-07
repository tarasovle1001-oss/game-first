# Игра 2 (замок) - передача в новый чат, 07.12

## Где что
- Репо tarasovle1001-oss/game-first, ветка castle, последний коммит 3b86f0a, сборка castle-77. packages/castle (логика), packages/castle-ui (main.tsx, style.css), packages/core (движок).
- Тексты: tools/castle-texts/*.py -> `python3 tools/castle-texts/gen.py` (из корня) -> packages/castle/src/locale/voice.ts. Грузятся по алфавиту, последний побеждает (zz_* - последние). Часть текстов прямо в packages/castle/src/locale/ru.ts.
- Команды: `npx tsc --noEmit -p tsconfig.json` (ошибка base/src/content - старая, ожидаемая); `npx vitest run packages/castle` (15 тестов, ~3 мин); `pnpm -s castle:build` -> dist-castle/index.html -> castle-NN.html. BUILD в packages/castle-ui/src/main.tsx.
- Инструменты: packages/castle/test/play.ts [дни] [сид] [clean|living|full|heel] - что видит игрок (WHY=1 - откуда возбуждение); test/feel.ts - частоты; test/leaks.ts - пропавшие ключи и {name}. Контракт heel хорошо ловит ошибки правил.
- На ПК: C:\Users\stk01\Documents\disc\castle\game\ (castle-NN.html рядом с pack - видно картинки; index.html старый, не трогать); бэкап disc\castle\backup.
- Доки: claude/game2-design.md (журнал сборок 01..77), claude/playtest-castle77.md (разбор плейтеста 77 + решения + план) - РАБОТАТЬ ПО НЕМУ.

## Правила Алексея
- По-русски, неформально, коротко; дефис "-" и прямые кавычки. Все героини взрослые.
- Честно говорить, что не проверено. Для долгих процессов - способ следить.
- Генерация картинок и аренда машин - только по его "да". Лорд на картинке как в паке 11.
- Ночью/без него - работать самому, не дёргать вопросами; вопросы копить к утру.

## Грабли
- Новый бросок rng сдвигает последовательность - тесты по нескольким сидам.
- Комментарий `//` внутри выражения в python-замене съедает остаток строки - ставить /* */.
- vary(ctx, "x.1") - набор x.1..x.8; vary(ctx, "key") - key, key.2..key.6; без повтора подряд.
- Флаг S.flags.stayHere - сцена остаётся в текущей комнате.
- device_commit_files работает только из /mnt/user-data/outputs.
