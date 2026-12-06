# Где что лежит на ПК (с 02.12)

Всё по test-city собрано в `C:\Users\stk01\Documents\disc\test-city\` (README.txt внутри).

| Было | Стало |
|---|---|
| `Documents\gf-pics` (git worktree старого клона game-first) | `disc\test-city\repo` - теперь самостоятельный репо со своим `.git` (HEAD `5ee1148`, origin = github game-first). Пуш - отсюда |
| `Documents\gf-pics-night\test-city-NN.html` | `disc\test-city\builds\` (оставлены 78-80) |
| `Documents\gf-pics-night\release\` | `disc\test-city\release\` (zip, папка test-city-0.1.0, pack-job.ps1 - пути внутри переписаны) |
| `Documents\moss-ds` | `disc\test-city\moss-ds` (gen, gen2, moss_gen2, alpha2, датасеты и отборы). Абсолютные пути в 125 скриптах переписаны |
| `Documents\pack4-review` | `disc\test-city\moss-ds\pack4-review` (его context.json читают gen.mjs, blocks.mjs, round.mjs) |
| `Documents\disc\test-city-0.1.0` | `disc\test-city\release\test-city-0.1.0` |

`disc\test-city\_to_delete\` (31 ГБ, ничего не удалено, ждёт слова Алексея): старые паки и пробы moss-ds (alpha1, cov1/2, pk*, pack26, packall, pilot55, moss_t*, r1-r5, *_out, trial*, gape4, p2...), россыпь файлов из корня moss-ds, старые сборки 56-77 и патчи, старый клон `game-first` (с prompt-lab и паками эпохи Illustrious), game-first-outfit, pack4, pack4-hold, tc-review, tc_sheets, `C:\out`, `C:\Claude outputs`, 12 лор из `C:\ComfyUI\models\loras` (tc_femdom, tc_femdom-1000, tc_groups, tc_hisclose, tc_sixtynine, tc_xray, AfrobullIXL, ashikokistep, Chastity_Cage, povFSExt, ProstateMilking, rmjb - ни один конфиг Wayward их не упоминает), дубль папки релиза.
Альфа-паки собирались жёсткими ссылками - удаление старых паков освободит меньше, чем показывает размер папки.

Не переносилось: `C:\ComfyUI` (общий с Wayward, venv с абсолютными путями; оставлены tc_anima_v2, matte-skin, sora*, lightning, dmd2, Technobrake), `Documents\Codex` (Wayward), `disc\Wayward`, `disc\dataset_prep`.

## Процедура пуша из песочницы (обновлено)
Патч и сборку класть: `C:\Users\stk01\Documents\disc\test-city\repo\X.patch` и `...\disc\test-city\builds\test-city-NN.html`; применять и коммитить в `disc\test-city\repo` (HEAD отсоединён - `git push origin HEAD:main`, как раньше). Доступ к папке `disc` для сессии надо запрашивать заново, если его нет.
