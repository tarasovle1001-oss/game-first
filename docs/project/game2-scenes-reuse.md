# Игра 2: что берём из сцен test-city (сверка 04.12)

Сверено по репо `tarasovle1001-oss/game-first`, main `5ee1148` (02.12): `packages/base/content/scenes.yaml` (148 сцен), `prompt.yaml` (позы на все 148, 102 детали-вставки, 47 негативов, 20 LoRA), `acts.yaml` (46 актов), `body.yaml` (растяжение). Дополняет `claude/game2-design.md`.

## Счёт
- 148 сцен: 46 про гостей и группы с гостями (patron_*, join_*, group_*, crowd_*) - не берём. Остаётся 102.
- Из 102 примерно 75 ложатся на нашу таблицу контента (роли те же: она + он), ещё около 10 - быт кафе и NTR, не нужны.

## Берём почти как есть (манекен + поза в промпте готовы)
- Его зад: prostate, dildo_him, fisting_him, pegging, rimming_him - и пары came_* к каждой.
- Фемдом: facesitting, edging, tease_denial, chastity, footjob, spank_him, ignore_handjob, cleanup, lead_ruined, lead_snowball, lead_lick_clean - и came_* к ним.
- Обычное: kissing, handjob, blowjob, by_hand, cunnilingus, sixty_nine, titfuck, thigh_ride, grinding, mutual_touching, breast_play, fingering, sex, riding, anal, rimming_her.
- Концовки: fin_face, fin_mouth, fin_chest, fin_belly, fin_back, fin_inside.
- Сам с собой и "застала": her_solo, masturbate_show, caught_him_surprised / pity / playful (три реакции уже есть).
- Ночь и быт: fd_tease, fd_facesit, fd_ignore, cold_back, sleeping, night_awake, wants_him, talk, her_rest, her_dress, bath_together, bath_walkin, her_shower, striptease, flash.
- Сбои: went_soft, premature_finish, came_too_soon_foreplay.

## Чего не было в таблице контента - добавить строками
- wants_him - "пришла и хочет": сцена прихода, нужна каждой из пяти.
- talk - разговор: торг за уговор, совет.
- sit_on_lap, lap_dance (акты) - села на колени посреди дела; родное для Лиссы.
- him_hug, him_kiss, him_grope, him_grab_ass, him_under_skirt, him_guide_hand - его касания между делом.
- toy_on_her - игрушка на ней (не в фокусе, но сцена готова).
- left_wanting, finishing_herself - ей не хватило, доводит себя сама.

## Детали-вставки, которые переносятся на ГГ
- him_cage, cage.1, cage.leak - клетка; him_bulge, him_soft, him_ruined, him_alone, him_came_alone, wet_sheet.
- him_cum_pants, him_cum_early - это и есть вставка для "кончил без касаний".
- toy_him, toy_him+who.her; лестница размеров игрушек tsize.0 - tsize.8; размер члена size.0 - size.4 (у нас нужны три ступени).
- marks.* (следы спермы по зонам), leak, wet.

## Растяжение (body.yaml) - переносим на ГГ
- Лестница размеров для механики: 12 ступеней (8, 11, 14, 17, 20, 23, 26, 30, 34, 38, 43 см); для картинок игрушек - 8 классов (tsize 1-8).
- Есть: прирост за акт сверх привычного размера, доля "навсегда" (0.6 от пика), откат без практики.
- Предложение Claude: S-3 "растянутость" считать по этим же ступеням, а в картинках показывать 8 классов игрушек - промпты под них уже есть. В доке S-3 записано как "ступени 1-6", поправить после ответа.

## LoRA
- В prompt.yaml есть привязки LoRA к сценам: prostate, fisting_him, dildo_him, pegging, spank_him и их came_*, sixty_nine, группы, детали him_* / touch_* / xray_*.
- Не проверено: под какую модель они обучены (Illustrious или Anima) и работают ли на текущей схеме генерации. Для игры 2 это главные сцены, проверить первым делом на пробе.

## Что упростить (замечание Алексея 04.12: "слишком много параметров передавали")
- В test-city в промпт шли: теги (168), детали (102), негативы (47), правила penis_when / her_nude_when, наряд, комната, следы. Ключ картинки складывался из многих осей.
- В игре 2 оси фиксируем: сцена + героиня, наряд и комната заданы сценой, следы и игрушки - вставками. Окончательно - на шаге "схема ключа".

## Что не переносится без переделки
- Все позы писались под пару "жена + муж", муж меньше ростом. У нас пять разных героинь - описание её внешности в промпте меняется, поза остаётся.
- Сцен на троих "две героини + он" в test-city нет: были "она + два-три мужчины". 24 групповых варианта игры 2 - новые, без готовых промптов.
- Нет сцен: связан / оставлен привязанным, пояс с ключом у неё, под столом, осмотр у травницы, купальня замка, изменения тела, футанари.
