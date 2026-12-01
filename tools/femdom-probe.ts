// What she does to him when it is hers to decide (01.12 Alexey: "femdom is all cunnilingus and the like - look into it").
//   npx tsx tools/femdom-probe.ts [days=30] [seeds=2]
// Counts bed minutes by act while she leads, the acts she starts with, her counter-offers, sessions and nights - by wife and by her power.
import { baseMod, bs } from "../packages/base/src";
import { createEngine } from "../packages/core/src";
import type { Action, GameState } from "../packages/core/src";
import { lovingStrategy } from "../packages/bots/src";
const [days = "30", seeds = "2"] = process.argv.slice(2);
const engine = createEngine([baseMod]);
const DOMME = { preset: "hungry", latents: ["cruel_streak"], traits: { confidence: 90, openness: 85, libido: 80, fidelity: 35 }, tastes: { rough: 85 } };
const PRESETS: Record<string, Record<string, unknown>> = { shy_curious: { preset: "shy_curious" }, curious: { preset: "curious" }, hungry: { preset: "hungry" }, domme: DOMME };
const of = (a: Action[], type: string, pred: (p: Record<string, unknown>) => boolean = () => true) => a.filter((x) => x.type === type && pred((x.payload ?? {}) as Record<string, unknown>));
/** He lets her: gives the lead, follows, says yes to what she offers. */
const follower = (actions: Action[], s: GameState, r: () => number) => {
  const n = bs(s).night as any;
  const ask = of(actions, "base/night-act");
  if (ask.length && (n?.asks ?? 0) < 1) return n?.counter ? (ask.find((a) => a.payload?.act === n.counter) ?? ask[0]!) : (ask.find((a) => ["sex", "riding"].includes(String(a.payload?.act))) ?? ask[0]!);
  if (n?.sex) { const g = of(actions, "base/bed", (p) => p.do === "give_lead"); if (g.length && !n.sex.lead) return g[0]!; const k = of(actions, "base/bed", (p) => p.do === "follow"); if (n.sex.lead && k.length) return k[0]!; }
  const w = of(actions, "base/night-wait", (p) => p.minutes === 1 || p.minutes === 5); if (n?.her && w.length) return w[w.length - 1]!;
  return lovingStrategy(actions, s, r);
};
const picks: Record<string, Record<string, number>> = {}; const lead: Record<string, Record<string, number>> = {}, ev: Record<string, Record<string, number>> = {};
const add = (m: Record<string, Record<string, number>>, row: string, k: string, n = 1) => ((m[row] ??= {})[k] = (m[row]![k] ?? 0) + n);
for (const [pid, setup] of Object.entries(PRESETS)) for (const mode of ["hidden", "open"]) for (let seed = 1; seed <= +seeds; seed++) {
  let s: GameState = engine.init(seed * 17 + 2, { base: { ...setup, mode } as never }); let moves = 0; let prev = "";
  while (s.time.day <= +days && moves++ < 80000) {
    const a = engine.listActions(s); if (!a.length) break;
    s = engine.dispatch(s, follower(a, s, Math.random) ?? a[0]!);
    const b = bs(s) as any; const sex = b.night?.sex;
    const row = `${pid}/${b.power < 25 ? "власть<25" : b.power < 50 ? "25-50" : "50+"}`;
    if (sex?.lead) add(lead, row, sex.act);
    const cur = sex?.lead ? String(sex.act) : ""; if (cur && cur !== prev) add(picks, row, cur); prev = cur;
    for (const l of s.log) if (l.turn === s.turn) {
      const k = l.key.replace(/[.#]\d+$/, "");
      if (k.startsWith("log.her.starts")) add(ev, row, `начала:${k.split(".")[3]}`);
      else if (k.startsWith("log.lead.session.")) add(ev, row, `сеанс:${k.split(".")[3]}`);
      else if (/^log\.lead\.fd_\w+\.start/.test(k)) add(ev, row, `ночь:${k.split(".")[2]}`);
      else if (k === "log.bed.lead.takes") add(ev, row, "забрала ведение");
      else if (k.startsWith("log.bed.lead.end.")) add(ev, row, `конец:${k.split(".")[4]}`);
    }
    if (b.night?.counter && s.time.phase === "night" && (b.night.minute ?? 0) === 0 && !sex) add(ev, row, `встречное:${b.night.counter}`);
  }
}
const show = (title: string, m: Record<string, Record<string, number>>) => { console.log(`\n== ${title}`); for (const row of Object.keys(m).sort()) { const t = Object.values(m[row]!).reduce((x, y) => x + y, 0); console.log(`${row} (${t}): ${Object.entries(m[row]!).sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${Math.round((v / t) * 100)}%`).join(", ")}`); } };
show("сколько раз она выбрала акт, когда ведёт (не минуты)", picks);
show("минуты в постели, когда ведёт она, по актам", lead);
show("что она решает сама", ev);
