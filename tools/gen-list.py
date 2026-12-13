"""The generation list for the tavern's new scenes (13.12, builds 81-92): every scene that still shows somebody else's frames
(look.yaml alias) or a mannequin, with its group, who is in it, its fallback, its pose, which finish it is, and the axes to draw it on.
Usage: python3 tools/gen-list.py [out.csv]   - also prints a short summary by group.
The axis plan follows Alexey's rules (13.12): the outfit axis is cut; sleeping scenes naked only (to save keys); the guest's size
as an axis where a guest is in the frame (ordinary / huge, 34 cm and up); about 4 frames a key for the first round."""
import csv, sys, pathlib, yaml, re

root = pathlib.Path(__file__).resolve().parent.parent / "packages/base"
load = lambda p: yaml.safe_load((root / p).read_text(encoding="utf-8"))
scenes = {s["id"]: s for s in load("content/scenes.yaml")}
alias = load("content/look.yaml")["alias"]
poses = load("content/prompt.yaml")["poses"]
ru = load("locales/ru.yaml")
play = load("content/play.yaml")
kinds = {k["id"]: k for k in play["kinds"] + play.get("nightKinds", [])}
OLD = {"patron_moment_sit_on_lap", "join_mouth", "detail_join_ruined"}  # the three aliases from before build 81 (not this list)

def finOf(sid: str) -> tuple[str, str]:
    """(the scene it is the finish of, "cum" / "her") - or (sid, "") when it is not a finish frame."""
    m = re.match(r"(.*)_(cum|her)$", sid)
    if m and sid not in kinds and (m.group(1) in kinds or m.group(1) in scenes): return m.group(1), m.group(2)
    return sid, ""

def group(sid: str) -> str:
    base = finOf(sid)[0]
    k = kinds.get(base)
    if base.startswith(("night_", "lodger_")) or (k and k.get("when") == "sleep"): return "ночь со спящим"
    if base.startswith(("tied_", "tie_")): return "привязан"
    if base.startswith(("sph_", "limp_", "one_stroke")): return "маленький член / вялый"
    if base.startswith(("cum_", "own_")): return "сперма"
    if base.startswith("hole_"): return "дыра в стене"
    if base.startswith("hypno_"): return "гипноз"
    if base.startswith(("under_table", "serve_toy", "apron_")): return "кафе"
    if base.startswith("reward_"): return "награды"
    if base.startswith(("oil_", "bath_", "sauna_", "dilator_")): return "масло / ванна / курс"
    if base.startswith(("feet_", "kneel_", "chore_")): return "ноги и быт"
    if base.startswith("phone_"): return "телефон"
    if base.startswith(("morning_", "cage_", "evening_", "after_")): return "утро / вечер"
    if base.startswith("huge_") or "big" in base: return "большой гость"
    return "прочее"

def axes(sid: str, g: str, roles: list[str]) -> tuple[str, int]:
    """What to vary and how many keys that makes (before the 4 frames a key)."""
    if g == "ночь со спящим": return "она голая", 1
    guest = "patron" in roles
    size = guest and not sid.startswith("hole_")
    if g in ("кафе", "дыра в стене") or sid.startswith(("tied_chair", "tied_watch", "tied_blind")) or sid == "hypno_snap_hall":
        o = "рабочее: облегающее / дерзкое"
        return (o + (" x размер гостя: обычный / огромный" if size else ""), 2 * (2 if size else 1))
    if sid.startswith(("tied_bath", "bath_", "sauna_", "oil_", "reward_oil", "dilator_")) or finOf(sid)[1] == "her": return "она голая", 1
    o = "голая / белая сорочка"
    return (o + (" x размер гостя" if size else ""), 2 * (2 if size else 1))

rows = []
ids = [s for s in alias if s not in OLD] + [s for s in ("tied_left",) if s in scenes and s not in alias]
for sid in ids:
    lay = scenes.get(sid, {})
    like = lay.get("like")
    figs = lay.get("figures") or (scenes.get(like, {}).get("figures") if like else []) or []
    roles = [f["role"] for f in figs] or [r for r in ("wife", "husband", "patron") if r in poses.get(sid, {})]
    g = group(sid)
    fin = {"cum": "его оргазм", "her": "её оргазм"}.get(finOf(sid)[1], "") if not sid.startswith(("tied_watch", "tied_blind")) else "оргазм гостя" if sid.endswith("_cum") else ""
    ax, keys = axes(sid, g, roles)
    rows.append({
        "группа": g, "сцена": sid, "название": ru.get(f"scene.{sid}", ""), "кто в кадре": ", ".join({"wife": "она", "husband": "муж", "patron": "гость"}.get(r, r) for r in roles),
        "финал": fin, "сейчас показывает": alias.get(sid, "манекен"), "раскладка": "своя" if figs and not like else f"как {like}" if like else "-",
        "поза в prompt.yaml": "есть" if sid in poses else "НЕТ", "оси": ax, "ключей": keys, "кадров (по 4)": keys * 4, "статус": "нет кадров",
    })
rows.sort(key=lambda r: (r["группа"], r["сцена"]))
out = sys.argv[1] if len(sys.argv) > 1 else "gen-list.csv"
with open(out, "w", newline="", encoding="utf-8") as f:
    w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
    w.writeheader()
    w.writerows(rows)
by: dict[str, list] = {}
for r in rows: by.setdefault(r["группа"], []).append(r)
print(f"{len(rows)} сцен, {sum(r['ключей'] for r in rows)} ключей, {sum(r['кадров (по 4)'] for r in rows)} кадров по 4 на ключ; без позы: {[r['сцена'] for r in rows if r['поза в prompt.yaml'] == 'НЕТ']}")
for g, rs in sorted(by.items(), key=lambda x: -len(x[1])):
    print(f"  {g}: {len(rs)} сцен ({sum(1 for r in rs if r['финал'])} финалов), {sum(r['ключей'] for r in rs)} ключей")
