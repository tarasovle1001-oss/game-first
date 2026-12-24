// [24.12] The mechanics outside her evening games, read as the player reads them: a few games with a wife far enough gone, and from
// their logs - the first episodes of each family of lines (tied, the hole, under the table, the toy on the shift, Sundays, hypnosis in
// the hall, mornings, pills, lodgers...) with the lines around them, the clock and the picture asked.
//   npx tsx tools/episodes.ts [days=21] [seeds=2] [per=3] [lang=ru] [families=regex] > episodes.txt
import { baseLocales, baseMod, bs, clockText, pictureFrames, renderLog } from "../packages/base/src";
import { createEngine, createTranslator, sceneKey } from "../packages/core/src";
import type { Action, GameState } from "../packages/core/src";
import { lovingStrategy } from "../packages/bots/src";
const [days = "21", seeds = "2", per = "3", lang = "ru", fam = ""] = process.argv.slice(2);
const engine = createEngine([baseMod]);
const t = createTranslator({ en: [baseLocales.en!], ru: [baseLocales.ru!] }, lang);
const FAMILIES = /^(log|thought)\.(tied|hole|under|plug|sunday|hypno|limp|one_stroke|huge|lodger|pills|drops|reward|phone|pump|use|dilator|towels|sauna|gym|sexshop|cage|byhand|dayoff|table|loan|deal|buyout|send_up|room_door|door|solo|alone|join|group|crowd|dare|bare|wish|nerve|owes|promise|press|stance|about|tell|morning\.(wood|cage_check|report|reward|found|hint)|eve\.(power|dayoff)|chat\.(power|size|open|money)|night\.(slips_out|toy|watch|empty_bed|counter)|her\.(buys|gigolo|compare|his|fit|stretch)|bed\.(cage|compare|soft|slipping|loose|third|watched|report|say_mine))(\.|$)/;
const famOf = (key: string) => { const m = FAMILIES.exec(key); if (!m) return null; const p = key.split("."); return (p[1] === "morning" || p[1] === "eve" || p[1] === "chat" || p[1] === "night" || p[1] === "her" || p[1] === "bed") ? `${p[1]}.${p[2]}` : p[1]!; };
const of = (a: Action[], type: string, pred: (p: Record<string, unknown>) => boolean = () => true) => a.filter((x) => x.type === type && pred((x.payload ?? {}) as Record<string, unknown>));
let seedR = 7; const rnd = () => ((seedR = (seedR * 1103515245 + 12345) & 0x7fffffff), seedR / 0x7fffffff);
const husband = (actions: Action[], s: GameState, r: () => number) => {
  const n = bs(s).night as any;
  if (s.time.phase === "night" && n) {
    const w = of(actions, "base/night-wait", (p) => p.minutes === 5);
    if (n.her && w.length) return w[0]!;
    if (n.sex || n.wants || actions.some((x) => ["base/answer", "base/answer-her", "base/permit", "base/hear", "base/rest", "base/watch", "base/bath-answer"].includes(x.type))) return lovingStrategy(actions, s, r);
    const tg = of(actions, "base/together"); if (tg.length && r() < 0.5) return tg[Math.floor(r() * tg.length)]!;
    const use = of(actions, "base/use-item"); if (use.length && r() < 0.3) return use[0]!;
    const ask = of(actions, "base/night-act", (p) => ["sex", "riding", "handjob"].includes(String(p.act)));
    if (ask.length && (n.asks ?? 0) < 1 && !n.asked && (n.minute ?? 0) > 110 && r() < 0.5) return ask[0]!;
    const w15 = of(actions, "base/night-wait", (p) => p.minutes === 15); if (!n.herAsleep && w15.length) return w15[0]!;
    const sl = of(actions, "base/sleep", (p) => p.hours === 1); if (sl.length) return sl[0]!;
  }
  const ask = of(actions, "base/tied"); if (ask.length && r() < 0.15) return ask[0]!;
  const und = of(actions, "base/under", (p) => p.do === "go" || p.do === "no"); if (und.length) return r() < 0.8 ? und[0]! : und[1]!;
  const hole = of(actions, "base/hole"); if (hole.length) return r() < 0.7 ? hole[0]! : hole[hole.length - 1]!;
  const buy = of(actions, "base/buy", (p) => p.kind === "item"); if (buy.length && r() < 0.5) return buy[0]!;
  return lovingStrategy(actions, s, r);
};
type Line = { day: number; minute: number; text: string; key: string; fam: string | null; pic: string; game: string };
const eps = new Map<string, Line[][]>(); const counts = new Map<string, number>(); const keysSeen = new Map<string, number>();
const SETUPS: [string, Record<string, unknown>, Record<string, number>][] = [
  ["open/power70", { preset: "hungry", mode: "open" }, { power: 70, openness: 80, fidelity: 25 }],
  ["hidden/power50", { preset: "hungry", mode: "hidden" }, { power: 50, openness: 75, fidelity: 30 }],
  ["open/power35", { preset: "curious", mode: "open" }, { power: 35, openness: 60, fidelity: 50 }],
];
const bad: string[] = [];
for (const [name, setup, st] of SETUPS) for (let seed = 1; seed <= +seeds; seed++) {
  let s: GameState = structuredClone(engine.init(seed * 17 + 3, { base: setup as never }));
  const b0 = bs(s) as any;
  b0.power = st.power; b0.heroine.traits.openness = st.openness; b0.heroine.traits.fidelity = st.fidelity;
  b0.items = { sleeping_pills: 6, enhancer_gel: 4, arousal_drops: 4, dilator_set: 1, hypno_book: 1 }; b0.husband.trance = 3; b0.money += 600;
  const lines: Line[] = []; let lastTurn = s.turn; let moves = 0; const game = `${name}#${seed}`;
  while (s.time.day <= +days && moves++ < 60000) {
    const a = engine.listActions(s); if (!a.length) { bad.push(`${game}: no actions d${s.time.day} ${s.time.phase}`); break; }
    try { s = engine.dispatch(s, husband(a, s, rnd) ?? a[0]!); } catch (e) { bad.push(`${game}: THROW d${s.time.day} ${(e as Error).message}`); break; }
    const fresh = s.log.filter((e) => e.turn > lastTurn); lastTurn = s.turn;
    if (!fresh.length) continue;
    let pic = "";
    if (fresh.some((e) => famOf(e.key))) { const all = { ...s, mods: { ...s.mods, base: { ...bs(s), viewAll: true } } } as GameState; const sc = engine.currentScene(all); if (sc) { const fr = pictureFrames(all, sc); pic = `${sc.type}${sc.type !== fr.full.type ? "->" + fr.full.type : ""} [${sceneKey(fr.full).split("/").slice(1).join("/")}]`; } else pic = "(no scene)"; }
    for (const e of fresh) { const f = famOf(e.key); keysSeen.set(e.key, (keysSeen.get(e.key) ?? 0) + 1); lines.push({ day: e.day, minute: e.minute, text: `${e.tags?.includes("unseen") ? "*" : " "}${e.tags?.includes("thought") ? "~" : " "} ${renderLog(e, t, lang)}  [${e.key}]`, key: e.key, fam: f, pic, game }); }
    const inv = engine.checkInvariants(s); if (inv.length) { bad.push(`${game}: INVARIANT d${s.time.day} ${inv.join("; ")}`); break; }
  }
  for (let i = 0; i < lines.length; i++) {
    const f = lines[i]!.fam; if (!f) continue;
    counts.set(f, (counts.get(f) ?? 0) + 1);
    const list = eps.get(f) ?? []; eps.set(f, list);
    // an episode: the flagged line with what stood around it; lines of the same family close by belong to it
    const sub = lines[i]!.key.split(".").slice(0, 3).join(".");
    if (list.length >= +per * 4 || list.filter((ep) => ep.some((l) => l.key.split(".").slice(0, 3).join(".") === sub && l.fam === f)).length >= +per) continue;
    if (list.some((ep) => ep.includes(lines[i]!))) continue;
    let end = i; for (let j = i + 1; j < Math.min(lines.length, i + 40); j++) if (lines[j]!.fam === f && lines[j]!.day === lines[i]!.day && j - end <= 8) end = j;
    list.push(lines.slice(Math.max(0, i - 2), Math.min(lines.length, end + 3)));
  }
}
const re = fam ? new RegExp(fam) : null;
console.log(`families seen: ${[...counts.entries()].sort((x, y) => y[1] - x[1]).map(([k, n]) => `${k} ${n}`).join(", ")}`);
if (bad.length) console.log("\nPROBLEMS:\n" + bad.join("\n"));
for (const [f, list] of [...eps.entries()].sort()) {
  if (re && !re.test(f)) continue;
  console.log(`\n################ ${f}  (${counts.get(f)} lines in all)`);
  list.forEach((ep, n) => { console.log(`--- ${ep[0]!.game}, day ${ep[0]!.day}`); let lastPic = ""; for (const l of ep) { console.log(`  ${clockText(l.minute)} ${l.text}`); if (l.fam === f && l.pic && l.pic !== lastPic) { console.log(`        # ${l.pic}`); lastPic = l.pic; } } void n; });
}
