// How her body opens up over a month (01.12, Alexey: "anal never shows - the stretching, look at it with graphs").
// Per preset and day: what each zone takes comfortably (cm), the guests' sizes she meets, how tries with size end, toys at home.
//   pnpm tsx tools/stretch-probe.ts [days=30] [seeds=4]  ->  stretch-probe.html
import { writeFileSync } from "node:fs";
import { baseMod, bs, fitOf } from "../packages/base/src";
import { createEngine } from "../packages/core/src";
import type { Action, GameState } from "../packages/core/src";
import { lovingStrategy, ownerStrategy } from "../packages/bots/src";

const [days = "30", seeds = "4"] = process.argv.slice(2);
const engine = createEngine([baseMod]);
const DOMME = { preset: "hungry", latents: ["cruel_streak"], traits: { confidence: 90, openness: 85, libido: 80, fidelity: 35 }, tastes: { rough: 85 } };
const PRESETS: Record<string, Record<string, unknown>> = { ordinary: { preset: "ordinary" }, curious: { preset: "curious" }, shy_curious: { preset: "shy_curious" }, hungry: { preset: "hungry" }, domme: DOMME };
type Day = { v: number; a: number; m: number; guest: number[]; took: number; partial: number; failed: number; never: number; anal: number; sex: number; oral: number; toyV: number; toyA: number; toys: number };
const out: Record<string, Day[]> = {};
const keys: Record<string, number> = {};
for (const [pid, setup] of Object.entries(PRESETS)) {
  const sum: Day[] = [];
  for (let seed = 1; seed <= Number(seeds); seed++) {
    let s: GameState = engine.init(seed * 13 + 1, { base: setup as never });
    let day = 1, moves = 0;
    let d: Day = { v: 0, a: 0, m: 0, guest: [], took: 0, partial: 0, failed: 0, never: 0, anal: 0, sex: 0, oral: 0, toyV: 0, toyA: 0, toys: 0 };
    let lastEnc = "";
    const flush = () => {
      d.v = fitOf(s, "vagina"); d.a = fitOf(s, "anus"); d.m = fitOf(s, "mouth"); d.toys = bs(s).toys.length;
      const t = (sum[day - 1] ??= { v: 0, a: 0, m: 0, guest: [], took: 0, partial: 0, failed: 0, never: 0, anal: 0, sex: 0, oral: 0, toyV: 0, toyA: 0, toys: 0 });
      for (const k of ["v", "a", "m", "took", "partial", "failed", "never", "anal", "sex", "oral", "toyV", "toyA", "toys"] as const) t[k] += d[k] / Number(seeds);
      t.guest.push(...d.guest);
      d = { v: 0, a: 0, m: 0, guest: [], took: 0, partial: 0, failed: 0, never: 0, anal: 0, sex: 0, oral: 0, toyV: 0, toyA: 0, toys: 0 };
    };
    while (s.time.day <= Number(days) && moves++ < 400000) {
      const actions = engine.listActions(s); if (!actions.length) break;
      const play = s.time.phase === "night" ? lovingStrategy : ownerStrategy;
      let a: Action; try { a = play(actions, s, Math.random) ?? actions[0]!; } catch { a = actions[0]!; }
      const prev = s;
      try { s = engine.dispatch(s, a); } catch { break; }
      for (const e of s.log.slice(prev.log.length > s.log.length ? 0 : prev.log.length)) {
        const k = e.key;
        if (/^log\.take\.(took|partial|failed|never)/.test(k)) { const w = k.split(".")[2] as "took"; d[w]++; keys[k.split(".").slice(0, 3).join(".")] = (keys[k.split(".").slice(0, 3).join(".")] ?? 0) + 1; }
        if (/^log\.solo\..*toy|^log\.solo\.toy/.test(k)) keys[k.split(".").slice(0, 3).join(".")] = (keys[k.split(".").slice(0, 3).join(".")] ?? 0) + 1;
      }
      const enc = bs(s).encounter;
      const id = enc ? `${enc.patron}:${enc.act}:${enc.startTick}` : "";
      if (enc && id !== lastEnc) {
        const p = bs(s).patrons[enc.patron];
        if (enc.act === "anal") d.anal++;
        if (["sex", "riding", "standing_sex"].includes(enc.act)) { d.sex++; if (p) d.guest.push(p.size); }
        if (["blowjob", "deepthroat"].includes(enc.act)) d.oral++;
      }
      lastEnc = id;
      const det = bs(s).details;
      if (det && det.turn === s.turn) for (const x of det.list) { if (x.id === "toy_v") d.toyV++; if (x.id === "toy_a") d.toyA++; }
      if (s.time.day !== day) { flush(); day = s.time.day; }
    }
  }
  out[pid] = sum;
  process.stderr.write(`${pid} done\n`);
}
// ---- report
const W = 640, H = 220;
const line = (vals: number[], max: number, color: string) => `<polyline fill=none stroke="${color}" stroke-width=2 points="${vals.map((v, i) => `${(i / Math.max(1, vals.length - 1)) * W},${H - (v / max) * H}`).join(" ")}"/>`;
const html = `<!doctype html><meta charset=utf-8><title>Растяжение</title><style>body{font:13px sans-serif;margin:16px}svg{background:#fafafa;border:1px solid #ddd}td,th{border:1px solid #ccc;padding:2px 6px;text-align:right}table{border-collapse:collapse}</style>
<h2>Растяжение за ${days} дней (${seeds} сида, хозяин в кафе, ночью любящий)</h2>
<p>Линии: <b style=color:#c33>влагалище</b>, <b style=color:#36c>анал</b>, <b style=color:#393>рот</b> - сколько см берёт без проб; серая - средний размер гостей, с которыми у неё был секс в этот день; пунктир 20 см - самый маленький гость.</p>
${Object.entries(out).map(([pid, ds]) => {
  const g = ds.map((d) => (d.guest.length ? d.guest.reduce((a, b) => a + b, 0) / d.guest.length : 0));
  const max = 40;
  return `<h3>${pid}</h3><svg width=${W} height=${H}><line x1=0 x2=${W} y1=${H - (20 / max) * H} y2=${H - (20 / max) * H} stroke=#999 stroke-dasharray=4 />${line(ds.map((d) => d.v), max, "#c33")}${line(ds.map((d) => d.a), max, "#36c")}${line(ds.map((d) => d.m), max, "#393")}${line(g, max, "#aaa")}</svg>
<table><tr><th>день</th>${ds.map((_, i) => `<th>${i + 1}</th>`).join("")}</tr>
${[["влаг. см", (d: Day) => d.v.toFixed(1)], ["анал см", (d: Day) => d.a.toFixed(1)], ["рот см", (d: Day) => d.m.toFixed(1)], ["секс с гостем", (d: Day) => d.sex.toFixed(1)], ["анал с гостем", (d: Day) => d.anal.toFixed(1)], ["минет", (d: Day) => d.oral.toFixed(1)], ["вошёл", (d: Day) => d.took.toFixed(1)], ["частично", (d: Day) => d.partial.toFixed(1)], ["не вошёл", (d: Day) => d.failed.toFixed(1)], ["даже не пробуют", (d: Day) => d.never.toFixed(1)], ["игрушка спереди", (d: Day) => d.toyV.toFixed(1)], ["игрушка сзади", (d: Day) => d.toyA.toFixed(1)], ["игрушек у неё", (d: Day) => d.toys.toFixed(1)]].map(([n, f]) => `<tr><td>${n}</td>${ds.map((d) => `<td>${(f as (d: Day) => string)(d)}</td>`).join("")}</tr>`).join("")}</table>`;
}).join("")}
<h3>Ключи</h3><pre>${Object.entries(keys).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}: ${v}`).join("\n")}</pre>`;
writeFileSync("stretch-probe.html", html);
for (const [pid, ds] of Object.entries(out)) {
  const at = (i: number) => ds[Math.min(ds.length - 1, i)]!;
  const tot = (k: keyof Day) => ds.reduce((a, d) => a + (d[k] as number), 0).toFixed(1);
  console.log(`${pid.padEnd(12)} vag ${at(0).v.toFixed(1)}->${at(13).v.toFixed(1)}->${at(29).v.toFixed(1)} anal ${at(0).a.toFixed(1)}->${at(13).a.toFixed(1)}->${at(29).a.toFixed(1)} mouth ${at(29).m.toFixed(1)} | sex ${tot("sex")} anal ${tot("anal")} took ${tot("took")} partial ${tot("partial")} failed ${tot("failed")} never ${tot("never")} toyV ${tot("toyV")} toyA ${tot("toyA")} toys ${at(29).toys.toFixed(1)}`);
}
