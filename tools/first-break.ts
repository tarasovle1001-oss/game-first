// When she first goes how far (01.12 playtest 70: the first break came on day 2, wanted on day 5-6 for a shy curious wife).
//   npx tsx tools/first-break.ts [preset=shy_curious] [days=14] [seeds=6]   -> per seed: the day of the first act of each tier with a guest; stretch at the end
import { actById, baseMod, bs } from "../packages/base/src";
import { createEngine } from "../packages/core/src";
import type { GameState } from "../packages/core/src";
import { ownerStrategy, lovingStrategy } from "../packages/bots/src";
const [preset = "shy_curious", days = "14", seeds = "6"] = process.argv.slice(2);
const engine = createEngine([baseMod]);
const sum: Record<string, number[]> = {};
for (const bot of ["owner", "loving"] as const) for (let seed = 1; seed <= +seeds; seed++) {
  let s: GameState = engine.init(seed * 31 + 5, { base: { preset, mode: "hidden" } as never });
  const first: Record<number, number> = {}; let came = 0, solo = 0, moves = 0;
  while (s.time.day <= +days && moves++ < 60000) {
    const a = engine.listActions(s); if (!a.length) break;
    s = engine.dispatch(s, (bot === "owner" ? ownerStrategy : lovingStrategy)(a, s, Math.random) ?? a[0]!);
    const e = bs(s).encounter as { act: string } | null;
    if (e) { const t = actById(e.act).tier; first[t] ??= s.time.day; }
    for (const l of s.log) if (l.turn === s.turn) { if (l.key.startsWith("log.came")) came++; if (l.key.startsWith("log.solo.goes")) solo++; }
  }
  const h = bs(s).heroine as any; const fit = (z: string) => (z === "vagina" ? 12.5 : 8) + h.body[z].stretch * 0.355;
  console.log(`${bot} #${seed}: первый раз по ступеням ${[3, 4, 5, 6].map((t) => `t${t}:д${first[t] ?? "-"}`).join(" ")} | кончила с гостем ${came} | одна ${solo} | берёт спереди ${fit("vagina").toFixed(1)} см, сзади ${fit("anus").toFixed(1)} | игрушки ${bs(s).toys.join(",")} | подозр ${Math.round((bs(s) as any).suspicion ?? 0)}`);
  for (const t of [3, 4, 5, 6]) (sum[`t${t}`] ??= []).push(first[t] ?? 99);
  (sum.fitV ??= []).push(fit("vagina")); (sum.came ??= []).push(came);
}
const med = (x: number[]) => [...x].sort((a, b) => a - b)[Math.floor(x.length / 2)];
console.log("медианы:", Object.entries(sum).map(([k, v]) => `${k} ${typeof med(v) === "number" ? +med(v)!.toFixed(1) : "-"}`).join(" | "));
