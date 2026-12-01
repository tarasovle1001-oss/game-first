// What the game asks a pack for and does not get. Bots play with everything on screen; every picture request is looked up in the list of
// pack file stems (one per line: the file name without ~N and extension).
//   npx tsx tools/pack-coverage.ts stems.txt [days=30] [seeds=2] > coverage.txt
import { readFileSync } from "node:fs";
import { baseMod, bs, findPicture, packIndex, packLayout, pictureFrames } from "../packages/base/src";
import { createEngine } from "../packages/core/src";
import type { GameState } from "../packages/core/src";
import { awayStrategy, lovingStrategy, ownerStrategy, randomStrategy, snoopStrategy } from "../packages/bots/src";
const [file, days = "30", seeds = "2"] = process.argv.slice(2);
const index = packIndex(readFileSync(file!, "utf8").replace(/^﻿/, "").split(/\r?\n/).filter(Boolean));
const engine = createEngine([baseMod]);
type Row = { asked: number; exact: number; near: number; portrait: number; none: number; ex: Record<string, number> };
const main: Record<string, Row> = {}, det: Record<string, Row> = {};
const row = (m: Record<string, Row>, k: string) => (m[k] ??= { asked: 0, exact: 0, near: 0, portrait: 0, none: 0, ex: {} });
const bots = { random: randomStrategy, owner: ownerStrategy, away: awayStrategy, loving: lovingStrategy, snoop: snoopStrategy };
let last = "";
for (const [, strat] of Object.entries(bots)) for (const preset of ["shy_curious", "curious", "hungry"]) for (const mode of ["hidden", "open"]) for (let seed = 1; seed <= +seeds; seed++) {
  let s: GameState = engine.init(seed * 13 + 3, { base: { preset, mode } as never }); let moves = 0;
  let x = seed * 7919; const roll = () => ((x = (x * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  while (s.time.day <= +days && moves++ < 60000) {
    const a = engine.listActions(s); if (!a.length) break;
    s = engine.dispatch(s, strat(a, s, roll) ?? a[0]!);
    const all = { ...s, mods: { ...s.mods, base: { ...bs(s), viewAll: true } } } as GameState;
    const sc = engine.currentScene(all); if (!sc) continue;
    const fr = pictureFrames(all, sc);
    const roles = [...new Set(fr.full.participants.map((p) => p.role))].sort().join("+") || "none";
    const key = `${fr.full.type}/${roles}`;
    const sig = key + JSON.stringify(fr.full.tags ?? {}) + fr.full.location + fr.details.map((d) => d.type).join();
    if (sig === last) continue; last = sig; // one count per scene as it stands, not per minute
    const got = packLayout(index, fr); const r = row(main, key); r.asked++;
    const tagKey = Object.entries(fr.full.tags ?? {}).filter(([k]) => ["outfit", "toy", "men", "bare"].includes(k)).map(([k, v]) => `${k}=${v}`).join(",") + "@" + fr.full.location;
    if (!got) { r.none++; r.ex[tagKey] = (r.ex[tagKey] ?? 0) + 1; }
    else if (fr.splitOnly) r.exact++; // a scene that is a portrait with close-ups by design
    else if (got.split) { r.portrait++; r.ex[tagKey] = (r.ex[tagKey] ?? 0) + 1; }
    else if (got.main.exact) r.exact++; else r.near++;
    for (const d of fr.details) {
      const dr = row(det, d.type); dr.asked++;
      const f = findPicture(index, d);
      if (!f) dr.none++; else if (f.exact) dr.exact++; else dr.near++;
    }
  }
}
const pct = (a: number, b: number) => `${Math.round((a / Math.max(1, b)) * 100)}%`;
console.log("== scenes: asked | exact | near (same scene, other tags) | her portrait instead | nothing   (worst first)");
for (const [k, r] of Object.entries(main).sort((x, y) => y[1].portrait + y[1].none - (x[1].portrait + x[1].none)))
  if (r.portrait + r.none > 0) console.log(`${k.padEnd(38)} ${String(r.asked).padStart(6)} | ${pct(r.exact, r.asked).padStart(4)} | ${pct(r.near, r.asked).padStart(4)} | ${pct(r.portrait, r.asked).padStart(4)} | ${pct(r.none, r.asked).padStart(4)}   ${Object.entries(r.ex).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([t, n]) => `${t} x${n}`).join("; ")}`);
console.log("\n== scenes fully covered (never a portrait instead): " + Object.entries(main).filter(([, r]) => r.portrait + r.none === 0).map(([k, r]) => `${k} ${pct(r.exact, r.asked)}`).join(", "));
console.log("\n== close-ups: asked | exact | near | nothing");
for (const [k, r] of Object.entries(det).sort((x, y) => y[1].none / y[1].asked - x[1].none / x[1].asked || y[1].asked - x[1].asked))
  console.log(`${k.padEnd(28)} ${String(r.asked).padStart(6)} | ${pct(r.exact, r.asked).padStart(4)} | ${pct(r.near, r.asked).padStart(4)} | ${pct(r.none, r.asked).padStart(4)}`);
