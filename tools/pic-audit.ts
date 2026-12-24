// [24.12] Every picture the game asks for over bot games, against a pack: what was asked, what the pack shows, what differs.
//   npx tsx tools/pic-audit.ts stems.txt out.json [days=30] [seeds=2]
// Unlike pack-coverage.ts: plays her games too (the husband of play-probe.ts, with her items and some power), keeps the scene's own
// type beside the drawn one (aliases), and writes every asked key with its stand-in so axes can be studied afterwards.
import { readFileSync, writeFileSync } from "node:fs";
import { baseMod, bs, findPicture, packIndex, packLayout, pictureFrames } from "../packages/base/src";
import { createEngine, sceneKey } from "../packages/core/src";
import type { Action, GameState } from "../packages/core/src";
import { awayStrategy, lovingStrategy, ownerStrategy, randomStrategy, snoopStrategy } from "../packages/bots/src";
const [file, out, days = "30", seeds = "2"] = process.argv.slice(2);
const stems = readFileSync(file!, "utf8").replace(/^﻿/, "").split(/\r?\n/).filter(Boolean);
const index = packIndex(stems);
const engine = createEngine([baseMod]);
const of = (a: Action[], type: string, pred: (p: Record<string, unknown>) => boolean = () => true) => a.filter((x) => x.type === type && pred((x.payload ?? {}) as Record<string, unknown>));
const player = (actions: Action[], s: GameState, r: () => number) => {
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
  const tied = of(actions, "base/tied"); if (tied.length && r() < 0.15) return tied[0]!;
  const hole = of(actions, "base/hole"); if (hole.length) return r() < 0.7 ? hole[0]! : hole[hole.length - 1]!;
  const buy = of(actions, "base/buy", (p) => p.kind === "item"); if (buy.length && r() < 0.5) return buy[0]!;
  return lovingStrategy(actions, s, r);
};
const DOMME = { preset: "hungry", latents: ["cruel_streak"], traits: { confidence: 90, openness: 85, libido: 80, fidelity: 35 }, tastes: { rough: 85 } };
const bots: Record<string, typeof randomStrategy> = { random: randomStrategy, owner: ownerStrategy, away: awayStrategy, loving: lovingStrategy, snoop: snoopStrategy, player: player as never };
type Row = { n: number; scene: string; type: string; roles: string; key: string; res: string; got?: string; cost?: number; diff?: string; ex: string };
const rows = new Map<string, Row>();
const dets = new Map<string, Row>();
const used = new Set<string>();
const diffOf = (asked: Record<string, string>, loc: string, e: { room: string; tags: Record<string, string> }) => {
  const d: string[] = [];
  if (e.room !== loc) d.push(`room:${loc}>${e.room}`);
  for (const k of new Set([...Object.keys(asked), ...Object.keys(e.tags)])) if (asked[k] !== e.tags[k]) d.push(`${k}:${asked[k] ?? "-"}>${e.tags[k] ?? "-"}`);
  return d.sort().join(" ");
};
const entry = (stem: string) => { for (const l of index.values()) for (const e of l) if (e.stem === stem) return e; return null; };
const byStem = new Map<string, { room: string; tags: Record<string, string> }>(); for (const l of index.values()) for (const e of l) byStem.set(e.stem, e);
let last = "", games = 0;
for (const [bot, strat] of Object.entries(bots)) for (const preset of bot === "player" ? ["shy_curious", "curious", "domme"] : ["shy_curious", "curious", "hungry"]) for (const mode of ["hidden", "open"]) for (let seed = 1; seed <= +seeds; seed++) {
  let s: GameState = engine.init(seed * 13 + 3, { base: { ...(preset === "domme" ? DOMME : { preset }), mode } as never }); let moves = 0; games++;
  if (bot === "player") { s = structuredClone(s); (bs(s) as any).items = { sleeping_pills: 6, enhancer_gel: 4, arousal_drops: 4 }; if (seed % 2 === 0) (bs(s) as any).power = 40; }
  let x = seed * 7919; const roll = () => ((x = (x * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  while (s.time.day <= +days && moves++ < 60000) {
    const a = engine.listActions(s); if (!a.length) break;
    s = engine.dispatch(s, strat(a, s, roll) ?? a[0]!);
    const all = { ...s, mods: { ...s.mods, base: { ...bs(s), viewAll: true } } } as GameState;
    const sc = engine.currentScene(all); if (!sc) continue;
    const fr = pictureFrames(all, sc);
    const roles = [...new Set(fr.full.participants.map((p) => p.role))].sort().join("+") || "none";
    const key = sceneKey(fr.full);
    const sig = key + fr.details.map((d) => sceneKey(d)).join();
    if (sig === last) continue; last = sig;
    const ex = `${bot}/${preset}/${mode}/${seed} d${s.time.day} ${s.time.phase} ${String(s.time.hour).padStart(2, "0")}:${String(s.time.minute).padStart(2, "0")}`;
    const got = packLayout(index, fr);
    let r = rows.get(key);
    if (!r) {
      r = { n: 0, scene: sc.type, type: fr.full.type, roles, key, res: "", ex };
      if (!got) r.res = "none";
      else if (fr.splitOnly) r.res = "split-by-design";
      else if (got.split) { r.res = "portrait"; r.got = got.main.key; }
      else if (got.main.exact) r.res = "exact";
      else { r.res = "near"; r.got = got.main.key; r.cost = Math.round(got.main.cost * 10) / 10; const e = byStem.get(got.main.stem); if (e) r.diff = diffOf(fr.full.tags ?? {}, fr.full.location, e); }
      rows.set(key, r);
    }
    r.n++;
    if (got) { used.add(got.main.stem); for (const i of got.inserts) used.add(i.stem); }
    for (const d of fr.details) {
      const dk = sceneKey(d); let dr = dets.get(dk);
      if (!dr) {
        const f = findPicture(index, d);
        dr = { n: 0, scene: d.type, type: d.type, roles: "", key: dk, res: !f ? "none" : f.exact ? "exact" : "near", ex };
        if (f && !f.exact) { dr.got = f.key; dr.cost = Math.round(f.cost * 10) / 10; const e = byStem.get(f.stem); if (e) dr.diff = diffOf(d.tags ?? {}, d.location, e); }
        dets.set(dk, dr);
      }
      dr.n++;
      const f2 = findPicture(index, d); if (f2) used.add(f2.stem);
    }
  }
}
writeFileSync(out!, JSON.stringify({ games, stems: stems.length, rows: [...rows.values()], details: [...dets.values()], used: [...used] }));
console.log(`${games} games; ${rows.size} scene keys, ${dets.size} close-up keys asked; pack stems shown ${used.size} of ${new Set(stems).size}`);
