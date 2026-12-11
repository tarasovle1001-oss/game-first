// castle-128 (Alexey 10.12: "how many scenes do bots reach and how often - and the same from my game, by builds; otherwise we go blind").
// Bots of three kinds play the castle; what they saw (S.seen: acts, scripts, finishes, pictures, moments, line families; S.seenEv: the sheet's ideas)
// is set against the catalog of what exists. Player reports (castle-notes-*.txt with "=== coverage ===") are read and shown beside the bots.
//   npx tsx packages/castle/test/cover.ts [days=30] [seeds=2] [report.txt ...] > cover.md
import { readFileSync, writeFileSync } from "node:fs";
import { createEngine, type Action, type GameState } from "@tc/core";
import { ACTS, castleMod, castleRu, cs, EVENTS, HERO, lineFamily, PIC_HAVE, SCRIPTS, stepToward } from "../src/index";
import { POTIONS, SPELLS } from "../src/systems/alchemy";

const engine = createEngine([castleMod]);
const days = +(process.argv[2] ?? 30), seeds = +(process.argv[3] ?? 2), reports = process.argv.slice(4);
type Count = Record<string, number>;
const find = (as: Action[], type: string, test?: (a: Action) => boolean) => as.find((a) => a.type === type && (!test || test(a)));

/** plain: works by day, yields to visits, sleeps at night. curious: like a player - says yes, wanders, shows himself, picks scene moves at random. random: any move. */
function pick(kind: string, s: GameState, as: Action[], rng: () => number): Action {
  const S = cs(s), hour = Math.floor(s.time.minute / 60), any = () => as[Math.floor(rng() * as.length)]!;
  const first = find(as, "castle/ok") ?? find(as, "castle/case") ?? find(as, "castle/council", (x) => x.payload!.how === (kind === "plain" ? "yes" : rng() < 0.7 ? "yes" : "no"));
  if (first) return first;
  if (kind === "random") return find(as, "castle/answer", (x) => x.payload!.how === "yield") ?? any();
  if (S.scene) {
    const done = find(as, "castle/scene", (x) => x.payload!.do === "done");
    if (done) return done;
    const moves = as.filter((x) => x.type === "castle/scene" || x.type === "castle/offer");
    return kind === "plain" ? find(as, "castle/scene", (x) => x.payload!.do === "go") ?? moves[0] ?? any() : moves[Math.floor(rng() * moves.length)] ?? any();
  }
  const sign = find(as, "castle/offer", (x) => x.payload!.how === (kind === "plain" || rng() < 0.75 ? "sign" : "decline")) ?? find(as, "castle/answer", (x) => x.payload!.how === "yield") ?? find(as, "castle/continue", (x) => x.payload!.how === "continue");
  if (sign) return sign;
  if (hour >= 23 || hour < 6) return find(as, "castle/sleep") ?? find(as, "castle/go", (x) => x.payload!.to === stepToward(S.eco.chambers, s.where[HERO]!, "bedchamber")) ?? any();
  if (kind === "curious" && rng() < 0.35) {
    const social = as.filter((x) => ["castle/show", "castle/talk", "castle/visit", "castle/game", "castle/dinner", "castle/chamber", "castle/go", "castle/solo", "castle/brew", "castle/drink", "castle/cast"].includes(x.type));
    if (social.length) return social[Math.floor(rng() * social.length)]!;
  }
  return find(as, "castle/work", (x) => x.payload!.task !== "rest") ?? (s.where[HERO] !== "study" ? find(as, "castle/go", (x) => x.payload!.to === stepToward(S.eco.chambers, s.where[HERO]!, "study")) : undefined) ?? find(as, "castle/wait", (x) => x.payload!.minutes === 60) ?? any();
}

function run(kind: string, seed: number): { seen: Count; days: number } {
  let s = engine.init(seed, kind === "random" ? { contract: "living" } : kind === "curious" ? { contract: "clean" } : {});
  let r = seed * 9301 + 49297; const rng = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < 400000 && s.time.day <= days; i++) {
    const as = engine.listActions(s);
    if (!as.length) break;
    s = engine.dispatch(s, pick(kind, s, as, rng));
  }
  const S = cs(s);
  return { seen: { ...(S.seen ?? {}), ...Object.fromEntries(Object.entries(S.seenEv).map(([n, c]) => [`ev:${n}`, c])) }, days: s.time.day };
}

const bots: Record<string, Count> = {};
let botDays = 0;
for (const kind of ["plain", "curious", "random"]) for (let seed = 1; seed <= seeds; seed++) {
  const t0 = Date.now(), { seen, days: d } = run(kind, seed * 17 + 3);
  botDays += d;
  for (const [k, v] of Object.entries(seen)) (bots[k] ??= {})[kind] = ((bots[k] ??= {})[kind] ?? 0) + v;
  console.error(`${kind} seed ${seed}: ${d} days, ${Object.keys(seen).length} kinds seen, ${Math.round((Date.now() - t0) / 1000)}s`);
}
const per100 = (k: string): number => k.includes("|") ? k.split("|").reduce((a, x) => a + per100(x), 0) : Object.values(bots[k] ?? {}).reduce((a, b) => a + b, 0) * 100 / Math.max(1, botDays);

// the player's reports
const players: { name: string; build: string; day: number; all: Count; thisBuild: Count }[] = [];
for (const f of reports) {
  const txt = readFileSync(f, "utf8"), m = txt.match(/=== coverage ===\n(.+)\n/);
  if (m) players.push({ name: f.split("/").pop()!, ...JSON.parse(m[1]!) });
}
const you = (k: string) => players.map((p) => k.split("|").reduce((a, x) => a + (p.all[x] ?? 0), 0));

// the catalog
const actIds = ACTS.filter((a) => a.cond !== "never").map((a) => a.id);
const NOT_LINES = new Set(["ui", "clause", "act", "name", "room", "doing", "fxdesc", "fx", "ach", "diary", "eco", "chamber", "season", "weather", "decor", "rules", "comp", "title", "job", "pmom", "setting", "cheat", "red", "comp", "building", "upgrade", "holding", "task", "case", "potion", "spellname", "first", "hint"]);
const famAll = [...new Set(Object.keys(castleRu).filter((k) => !NOT_LINES.has(k.split(".")[0]!) && (castleRu[k] ?? "").length > 25).map(lineFamily))];
const picBase = [...new Set(Object.keys(PIC_HAVE).map((k) => k.split("~")[0]!))].filter((k) => !/^(marta|ingrid|lissa|isolde|veda)_/.test(k));
const sections: [string, string[], (k: string) => string][] = [
  ["Акты", actIds, (k) => `act:${k}`],
  ["Идеи сцен (таблица)", EVENTS.map((e) => String(e.n)), (k) => `ev:${k}`],
  ["Сценарии", SCRIPTS.map((x) => x.id), (k) => `script:${k}`],
  ["Зелья (выпито / дано ей)", POTIONS.map((x) => x.id), (k) => `potion:${k}`],
  ["Заклинания", SPELLS.map((x) => x.id), (k) => `spell:${k}`],
  ["Гипноз", ["session", "resist", "snap_hard", "sleep_snap", "phantom", "trance_lick", "trance_stroke", "trance_ride", "snap_cum", "sug_tiny", "sug_lick", "word", "word_free", "fake"], (k) => `hypno:${k}`],
  ["Картинки (ключи пака)", picBase, (k) => `pic:${k}|moment:${k}`],
];
const out: string[] = [`# Охват сцен (боты: ${botDays} игровых дней - plain/curious/random x ${seeds}; игрок: ${players.map((p) => `${p.build} д${p.day}`).join(", ") || "отчётов с охватом нет"})`, ""];
out.push("| Что | всего | боты видели | не видели боты | у тебя видел |", "|---|---|---|---|---|");
for (const [title, ids, key] of sections) {
  const seenB = ids.filter((k) => per100(key(k)) > 0).length, seenY = players.length ? ids.filter((k) => you(key(k)).some((v) => v > 0)).length : NaN;
  out.push(`| ${title} | ${ids.length} | ${seenB} | ${ids.length - seenB} | ${Number.isNaN(seenY) ? "-" : seenY} |`);
}
const famSeen = famAll.filter((f) => per100(`line:${f}`) > 0).length;
out.push(`| Семейства текстов | ${famAll.length} | ${famSeen} | ${famAll.length - famSeen} | ${players.length ? famAll.filter((f) => you(`line:${f}`).some((v) => v > 0)).length : "-"} |`, "");
{ const by: Record<string, [number, number, number]> = {};
  for (const f of famAll) { const p = f.split(".")[0]!, r = (by[p] ??= [0, 0, 0]); r[0]++; if (per100(`line:${f}`) > 0) r[1]++; if (you(`line:${f}`).some((v) => v > 0)) r[2]++; }
  out.push("## Тексты по разделам (семейство = ключ без героини и номера варианта)", "", "| раздел | всего | боты видели | у тебя |", "|---|---|---|---|", ...Object.entries(by).sort((a, b) => b[1][0] - a[1][0]).map(([p, [n, b, y]]) => `| ${p} | ${n} | ${b} | ${players.length ? y : "-"} |`), ""); }
for (const [title, ids, key] of sections) {
  out.push(`## ${title}`, "", `| id | ботам на 100 дней | plain/curious/random | у тебя |`, "|---|---|---|---|");
  const rows = ids.map((k) => ({ k, f: per100(key(k)) })).sort((a, b) => a.f - b.f);
  for (const { k, f } of rows) {
    const b = key(k).split("|").reduce((m, x) => { for (const [kk, v] of Object.entries(bots[x] ?? {})) m[kk] = (m[kk] ?? 0) + v; return m; }, {} as Count), ev = title.startsWith("Идеи") ? EVENTS.find((e) => String(e.n) === k) : undefined;
    out.push(`| ${k}${ev ? ` (${ev.who}, ${ev.kind}${ev.needs ? `, нужно: ${ev.needs.join("+")}` : ""})` : ""} | ${f ? f.toFixed(1) : "**0**"} | ${b.plain ?? 0}/${b.curious ?? 0}/${b.random ?? 0} | ${players.length ? you(key(k)).join("/") : "-"} |`);
  }
  out.push("");
}
const miss = Object.entries(bots).filter(([k]) => k.startsWith("picmiss:")).map(([k]) => [k.slice(8), per100(k)] as const).sort((a, b) => b[1] - a[1]);
out.push("## Картинка просилась, а кадров нет (сцена показала запасной)", "", ...miss.slice(0, 40).map(([k, f]) => `- ${k}: ${f.toFixed(1)} на 100 дней`), "");
const wants = Object.keys(bots).filter((k) => k.startsWith("picwant:")).map((k) => [k.slice(8), per100(k)] as const).sort((a, b) => b[1] - a[1]);
out.push("## Самая точная картинка, которой у героини нет (что догенерировать первым)", "", "| ключ@героиня | ботам на 100 дней | у тебя |", "|---|---|---|", ...wants.slice(0, 120).map(([k, f]) => `| ${k} | ${f.toFixed(1)} | ${players.length ? you(`picwant:${k}`).join("/") : "-"} |`), "");
writeFileSync("/tmp/picwant.json", JSON.stringify(wants));
console.log(out.join("\n"));
