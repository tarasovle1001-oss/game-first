# Доки проекта "Игрушка" (копия из claude.ai, 06.12)

Копия доков проекта на случай, если подписки не будет. Игра 2 (замок) - всё здесь:
- game2-design.md - главный: дизайн и журнал сборок castle-01..65.
- game2-handoff.md, game2-plan.md, game2-castle-femdom.md (идея), game2-scenes-reuse.md, game2-night*.md.
- pics-rules-game2.md, pics-cards-game2.md, pics-cosmetics.md, pics-quality-for-game2.md - картинки.
- backlog.md, pc-layout.md - test-city.
Остальные доки test-city (история генерации, плейтесты) - в test-city/ (докладываются).

Тексты игры: tools/castle-texts/*.py -> `python3 tools/castle-texts/gen.py` из корня репо -> packages/castle/src/locale/voice.ts. Файлы грузятся по алфавиту, последний побеждает (zz_night2.py - последним).
