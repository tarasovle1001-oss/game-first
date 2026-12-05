// pnpm exec tsx packages/castle/test/leaks.ts [days=6] [seeds=3]: a random player; every button label and every written line is rendered,
// and keys whose text keeps a "{...}" or a raw "name." are printed (06.12: Alexey saw {name} in names of potions, spells and states).
import { createEngine, makeRng, type Action, type GameState } from "@tc/core";
import { castleMod, castleRu, cs } from "../src/index";
const engine = createEngine([castleMod]);
const R = castleRu as Record<string, string>;
const days = +(process.argv[2] ?? 6), seeds = +(process.argv[3] ?? 3);
const t = (k: string, p?: Record<string, unknown>) => (R[k] ?? "??" + k).replace(/\{(\w+?)([GDA]?)\}/g, (m, n: string, c: string) => { const v = p?.[n] ?? p?.[n + c]; if (v === undefined) return m; return typeof v === "string" && v in R ? R[c ? `${v}.${c}` : v] ?? R[v]! : typeof v === "string" && /^name\.$/.test(v) ? "{EMPTY}" : String(v); });
const types = new Set<string>();
const bad = new Map<string, string>();
const check = (key: string, params?: Record<string, unknown>, where = "") => { const s = t(key, params); if (/\{[A-Za-z]+\}|\?\?|\bname\.\b/.test(s) && !bad.has(key)) bad.set(key, `${where}: ${s.slice(0, 110)}`); };
for (let seed = 1; seed <= seeds; seed++) {
  let s: GameState = engine.init(seed, { contract: seed === 1 ? "clean" : "full", name: "Иван", red: "", start: "fresh" });
  const rng = makeRng({ rng: seed * 31 });
  let guard = 0, logAt = 0;
  while (s.time.day <= days && guard++ < 20000) {
    const as = engine.listActions(s);
    for (const a of as) { const d = engine.actionDef(a.type)!; const got = d.describe?.(a); if (got) check(got.key, got.params as Record<string, unknown>, "button"); }
    const S = cs(s);
    if (S.prompt && "lines" in S.prompt) for (const l of (S.prompt as { lines: { key: string; params?: Record<string, unknown> }[] }).lines) check(l.key, l.params, "report");
    if (S.scene) for (const l of S.scene.lines) check(l.key, l.params as Record<string, unknown>, "scene");
    for (const l of s.log.slice(logAt)) check(l.key, l.params as Record<string, unknown>, "log");
    const pref = as.filter((a) => !["castle/ask", "castle/strike", "castle/eco", "castle/go"].includes(a.type));
    const a: Action = rng.chance(0.15) ? rng.pick(as) : rng.pick(pref.length ? pref : as);
    types.add(a.type);
    s = engine.dispatch(s, a);
    logAt = Math.max(0, s.log.length - 30);
  }
}
if (!/\{name\}/.test(t("spell.word"))) throw new Error("the check itself is broken");
for (const [k, v] of bad) console.log(k, "|", v);
console.log(bad.size, "keys with leaks;", types.size, "action types used:", [...types].join(" "));
