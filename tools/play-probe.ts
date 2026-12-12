// Her games with him (12.12, play.yaml): how often each happens, by wife and marriage, over bot games.
//   npx tsx tools/play-probe.ts [days=30] [seeds=2] [items=1] [power=0] [off=0]   (power: her power over him at the start; off=1: the new switches turned off, to compare)
// Counts log lines of the new scenes (games, her answers, the morning, the evening, the shops). items=1: she starts with the pills and the gel.
import { baseMod, bs, isPlayKind } from "../packages/base/src";
import { createEngine } from "../packages/core/src";
import type { Action, GameState } from "../packages/core/src";
import { lovingStrategy } from "../packages/bots/src";
const [days = "30", seeds = "2", items = "1", power = "0", off = "0"] = process.argv.slice(2);
const engine = createEngine([baseMod]);
const DOMME = { preset: "hungry", latents: ["cruel_streak"], traits: { confidence: 90, openness: 85, libido: 80, fidelity: 35 }, tastes: { rough: 85 } };
const PRESETS: Record<string, Record<string, unknown>> = { shy_curious: { preset: "shy_curious" }, curious: { preset: "curious" }, domme: DOMME };
const of = (a: Action[], type: string, pred: (p: Record<string, unknown>) => boolean = () => true) => a.filter((x) => x.type === type && pred((x.payload ?? {}) as Record<string, unknown>));
let seedR = 7;
const rnd = () => ((seedR = (seedR * 1103515245 + 12345) & 0x7fffffff), seedR / 0x7fffffff);
/** A husband who lives the evening: sometimes sits with her, sometimes asks for sex, lets her games run, sleeps by the hour. */
const husband = (actions: Action[], s: GameState, r: () => number) => {
  const n = bs(s).night as any;
  if (s.time.phase === "night" && n) {
    const w = of(actions, "base/night-wait", (p) => p.minutes === 5);
    if (n.her && w.length) return w[0]!;
    if (n.sex || n.wants || actions.some((x) => ["base/answer", "base/answer-her", "base/permit", "base/hear", "base/rest", "base/watch", "base/bath-answer"].includes(x.type))) return lovingStrategy(actions, s, r);
    const tg = of(actions, "base/together");
    if (tg.length && r() < 0.5) return tg[Math.floor(r() * tg.length)]!;
    const use = of(actions, "base/use-item");
    if (use.length && r() < 0.3) return use[0]!;
    const ask = of(actions, "base/night-act", (p) => ["sex", "riding", "handjob"].includes(String(p.act)));
    if (ask.length && (n.asks ?? 0) < 1 && !n.asked && (n.minute ?? 0) > 110 && r() < 0.5) return ask[0]!;
    const w15 = of(actions, "base/night-wait", (p) => p.minutes === 15);
    if (!n.herAsleep && w15.length) return w15[0]!;
    const sl = of(actions, "base/sleep", (p) => p.hours === 1);
    if (sl.length) return sl[0]!;
  }
  const ask = of(actions, "base/tied");
  if (ask.length && r() < 0.15) return ask[0]!;
  const hole = of(actions, "base/hole");
  if (hole.length) return r() < 0.7 ? hole[0]! : hole[hole.length - 1]!;
  const buy = of(actions, "base/buy", (p) => p.kind === "item");
  if (buy.length && r() < 0.5) return buy[0]!;
  return lovingStrategy(actions, s, r);
};
const ev: Record<string, Record<string, number>> = {};
const add = (row: string, k: string, n = 1) => ((ev[row] ??= {})[k] = (ev[row]![k] ?? 0) + n);
const bad: string[] = [];
for (const [pid, setup] of Object.entries(PRESETS)) for (const mode of ["hidden", "open"]) for (let seed = 1; seed <= +seeds; seed++) {
  let s: GameState = engine.init(seed * 13 + 5, { base: { ...setup, mode } as never });
  if (+items) {
    s = structuredClone(s);
    (bs(s) as any).items = { sleeping_pills: 6, enhancer_gel: 4, arousal_drops: 4 };
  }
  if (+off) s = engine.dispatch(s, { type: "base/kinks", payload: { off: ["sph", "limp_react", "one_stroke", "sleep_use", "denial", "chastity"] } });
  if (+power) {
    s = structuredClone(s);
    (bs(s) as any).power = +power;
  }
  let moves = 0;
  const row = `${pid}/${mode}`;
  while (s.time.day <= +days && moves++ < 60000) {
    const a = engine.listActions(s);
    if (!a.length) break;
    const before = s.log.length;
    const rolled0 = !!(bs(s) as any).night?.play?.rolled;
    s = engine.dispatch(s, husband(a, s, rnd) ?? a[0]!);
    {
      // why an evening went without a game of hers: what was in the way at the minute she would have started one
      const b1 = bs(s) as any;
      const n1 = b1.night;
      if (n1?.play?.rolled && !rolled0) add(row, `вечер: ${n1.her ? "игра" : n1.asked ? "ночь уже занята (её ночь / он просил)" : n1.wants ? "она хочет его" : n1.herAsleep !== undefined ? "она уснула" : n1.himAsleep ? "он уснул" : b1.power < 30 ? "власть < 30" : "не выпало"}`);
    }
    void before;
    for (const l of s.log) if (l.turn === s.turn) {
      const k = l.key.replace(/#\d+$/, "");
      const m0 = /^log\.lead\.(\w+)\.(start|end)$/.exec(k);
      const m = m0 && isPlayKind(m0[1]) ? m0 : null; // every game of play.yaml, whatever its name
      if (m) add(row, `${m[2] === "start" ? "игра" : "конец"}:${m[1]}`);
      else if (/^log\.(limp|one_stroke|sleepuse|pills|drops|pump|use|together|buy\.item|her\.buys\.item)\./.test(k) || /^log\.morning\.(wood|cage_check|report|hint\.used)/.test(k) || k.startsWith("log.dayoff") || k.startsWith("log.huge.") || k.startsWith("log.hole.") || k.startsWith("log.tied.") || k.startsWith("log.lodger.") || k.startsWith("log.morning.found")) add(row, k.replace(/^log\./, "").replace(/\.\d+$/, ""));
      else if (k.startsWith("log.eve.")) add(row, `eve.${k.split(".")[2]}${k.includes(".thought.") ? ".thought" : ""}`);
    }
    const inv = moves % 40 === 0 ? engine.checkInvariants(s) : [];
    if (inv.length && bad.length < 5) bad.push(`${row} day ${s.time.day}: ${inv.join("; ")}`);
  }
  add(row, "_власть в конце", Math.round(bs(s).power));
}
for (const row of Object.keys(ev).sort()) console.log(`\n== ${row}\n` + Object.entries(ev[row]!).sort((x, y) => x[0].localeCompare(y[0])).map(([k, v]) => `  ${k}: ${v}`).join("\n"));
console.log(bad.length ? `\nINVARIANTS:\n${bad.join("\n")}` : "\ninvariants ok");
