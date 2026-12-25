// [24.12] The month in numbers: her power over him, who she becomes, and the money - day by day, by wife, marriage and husband.
//   npx tsx tools/curve.ts [days=30] [seeds=3] [out.json]
// One row per (preset, mode): the average over husbands (loving, owner, away, "player") and seeds on days 1, 4, 7, 10, 14, 21, 30.
import { writeFileSync } from "node:fs";
import { baseMod, bs } from "../packages/base/src";
import { createEngine } from "../packages/core/src";
import type { Action, GameState } from "../packages/core/src";
import { awayStrategy, lovingStrategy, ownerStrategy } from "../packages/bots/src";
const [days = "30", seeds = "3", outFile = ""] = process.argv.slice(2);
const engine = createEngine([baseMod]);
const of = (a: Action[], type: string, pred: (p: Record<string, unknown>) => boolean = () => true) => a.filter((x) => x.type === type && pred((x.payload ?? {}) as Record<string, unknown>));
let seedR = 11; const rnd = () => ((seedR = (seedR * 1103515245 + 12345) & 0x7fffffff), seedR / 0x7fffffff);
const player = (actions: Action[], s: GameState, r: () => number) => {
  const n = bs(s).night as any;
  if (s.time.phase === "night" && n) {
    const w = of(actions, "base/night-wait", (p) => p.minutes === 5);
    if (n.her && w.length) return w[0]!;
    if (n.sex || n.wants || actions.some((x) => ["base/answer", "base/answer-her", "base/permit", "base/hear", "base/rest", "base/watch", "base/bath-answer"].includes(x.type))) return lovingStrategy(actions, s, r);
    const tg = of(actions, "base/together"); if (tg.length && r() < 0.5) return tg[Math.floor(r() * tg.length)]!;
    const ask = of(actions, "base/night-act", (p) => ["sex", "riding", "handjob"].includes(String(p.act)));
    if (ask.length && (n.asks ?? 0) < 1 && !n.asked && (n.minute ?? 0) > 110 && r() < 0.5) return ask[0]!;
    const w15 = of(actions, "base/night-wait", (p) => p.minutes === 15); if (!n.herAsleep && w15.length) return w15[0]!;
    const sl = of(actions, "base/sleep", (p) => p.hours === 1); if (sl.length) return sl[0]!;
  }
  const und = of(actions, "base/under", (p) => p.do === "go" || p.do === "no"); if (und.length) return r() < 0.8 ? und[0]! : und[1]!;
  const hole = of(actions, "base/hole"); if (hole.length) return r() < 0.7 ? hole[0]! : hole[hole.length - 1]!;
  return lovingStrategy(actions, s, r);
};
const BOTS: Record<string, typeof lovingStrategy> = { loving: lovingStrategy, owner: ownerStrategy, away: awayStrategy, player };
const MARKS = [1, 4, 7, 10, 14, 21, 30].filter((d) => d <= +days);
type Snap = Record<string, number>;
const rows: Record<string, Record<number, Snap[]>> = {}; const perBot: Record<string, Record<number, Snap[]>> = {};
const totals: Record<string, Record<string, number[]>> = {};
const bad: string[] = [];
for (const preset of ["ordinary", "shy_curious", "curious", "hungry"]) for (const mode of ["hidden", "open"]) for (const [bot, strat] of Object.entries(BOTS)) for (let seed = 1; seed <= +seeds; seed++) {
  let s: GameState = engine.init(seed * 31 + 7, { base: { preset, mode, ...(process.env.PACE ? { pace: Number(process.env.PACE) } : {}) } as never });
  const row = `${preset}/${mode}`; let moves = 0; let seenDay = 0; let lastLog = 0;
  const sum: Record<string, number> = { income: 0, tips: 0, rent: 0, interest: 0, supplies: 0, zeroDays: 0, repaid: 0, herGames: 0, guestTier5Days: 0, hisCame: 0, herCame: 0 };
  let zeroToday = false;
  while (s.time.day <= +days && moves++ < 80000) {
    const b = bs(s) as any;
    if (s.time.day !== seenDay && s.time.phase === "prep") {
      seenDay = s.time.day;
      if (MARKS.includes(seenDay)) {
        const h = b.heroine;
        const snap: Snap = { power: b.power ?? 0, money: b.money, debt: b.debt, purse: b.purse ?? 0, openness: h.traits.openness, fidelity: h.traits.fidelity, desire: h.marriage.desire, resent: h.marriage.resent, mood: h.mood, conf: b.husband.confidence ?? NaN, rep: b.reputation ?? NaN, sizeTaste: h.sizeTaste ?? 0, suspicion: b.suspicion ?? 0, maxTier: Math.max(0, ...Object.values(b.patrons).map((p: any) => p.memory.tier)) };
        ((rows[row] ??= {})[seenDay] ??= []).push(snap); ((perBot[`${row}/${bot}`] ??= {})[seenDay] ??= []).push(snap);
      }
      if (zeroToday) sum.zeroDays! += 1; zeroToday = false;
    }
    const a = engine.listActions(s); if (!a.length) { bad.push(`${row}/${bot}#${seed}: no actions d${s.time.day} ${s.time.phase}`); break; }
    // [25.12] SPEND=1: he also buys what there is to buy (the later upgrades, the guitarist, the dear date), keeping a reserve
    const m = (bs(s) as any).money as number;
    const spendPick = !process.env.SPEND ? undefined : a.find((x) => x.type === "base/buy" && x.payload?.kind === "upgrade" && m >= (x.payload.cost as number) + 800) ?? a.find((x) => x.type === "base/day" && (x.payload?.do === "date_sea" && m >= 6000 || x.payload?.do === "date_fine" && m >= 1200)) ?? a.find((x) => x.type === "base/day" && x.payload?.do === "musician" && m >= 1500);
    try { s = engine.dispatch(s, spendPick ?? strat(a, s, rnd) ?? a[0]!); } catch (e) { bad.push(`${row}/${bot}#${seed}: THROW d${s.time.day} ${(e as Error).message.slice(0, 120)}`); break; }
    if ((bs(s) as any).money <= 0) zeroToday = true;
    for (; lastLog < s.log.length; lastLog++) {
      const e = s.log[lastLog]!; const p = (e.params ?? {}) as Record<string, number>;
      if (e.key === "log.summary") { sum.income! += p.income ?? 0; sum.tips! += p.tips ?? 0; sum.rent! += p.rent ?? 0; sum.interest! += p.interest ?? 0; }
      else if (e.key === "log.repay") sum.repaid! += 100;
      else if (/^log\.lead\.\w+\.start$/.test(e.key)) sum.herGames! += 1;
      else if (e.key === "log.supplies") sum.supplies! += 60;
    }
    if (moves % 50 === 0) { const inv = engine.checkInvariants(s); if (inv.length) { bad.push(`${row}/${bot}#${seed}: INVARIANT d${s.time.day} ${inv.join("; ")}`); break; } }
  }
  const b = bs(s) as any;
  sum.endMoney = b.money; sum.endDebt = b.debt; sum.owns = b.ownsPlace ? 1 : 0; sum.herOrgasms = b.heroine.orgasms ?? 0; sum.logCap = s.log.length;
  for (const [k, v] of Object.entries(sum)) ((totals[row] ??= {})[k] ??= []).push(v);
  for (const [k, v] of Object.entries(sum)) ((totals[`bot:${bot}`] ??= {})[k] ??= []).push(v);
}
const avg = (xs: number[]) => { const v = xs.filter((x) => !Number.isNaN(x)); return v.length ? v.reduce((p, c) => p + c, 0) / v.length : NaN; };
const f = (x: number) => (Number.isNaN(x) ? "  -" : String(Math.round(x)).padStart(6));
const show = (title: string, src: Record<string, Record<number, Snap[]>>, keys: string[]) => {
  console.log(`\n=== ${title} (days ${MARKS.join(", ")})`);
  for (const [row, byDay] of Object.entries(src)) { console.log(row); for (const k of keys) console.log(`  ${k.padEnd(10)}${MARKS.map((d) => f(avg((byDay[d] ?? []).map((s) => s[k]!)))).join("")}`); }
};
show("her power, who she is, the marriage", rows, ["power", "openness", "fidelity", "desire", "resent", "mood", "conf", "maxTier", "suspicion"]);
show("the money", rows, ["money", "debt", "purse", "rep"]);
console.log(`\n=== per game, average over ${days} days`);
for (const [row, t] of Object.entries(totals)) console.log(`${row.padEnd(22)} ${Object.entries(t).map(([k, v]) => `${k} ${Math.round(avg(v))}`).join("  ")}`);
console.log(bad.length ? `\nPROBLEMS:\n${bad.join("\n")}` : "\nno problems");
if (outFile) writeFileSync(outFile, JSON.stringify({ rows, perBot, totals }, null, 1));
