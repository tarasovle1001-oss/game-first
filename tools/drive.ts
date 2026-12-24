// [24.12] Playing by hand from a shell: the state lives in a save file between calls.
//   npx tsx tools/drive.ts <file> new <preset> <mode> <seed> ['{"json":"setup"}']
//   npx tsx tools/drive.ts <file> ls [substring]          the actions on offer, numbered
//   npx tsx tools/drive.ts <file> do <n|type> ['{payload}'] [xTimes]   dispatch; prints the new log lines, the scene and its picture key
//   npx tsx tools/drive.ts <file> set path=value ...       write into state.mods.base (JSON values)
//   npx tsx tools/drive.ts <file> rset path=value ...      write into the state itself (where.husband="home.bedroom")
//   npx tsx tools/drive.ts <file> get path ...             print from state.mods.base
//   npx tsx tools/drive.ts <file> auto <loving|away|owner|snoop|random> <moves> [until: phase=night | day=5 | has=path]
//   npx tsx tools/drive.ts <file> cheat <type> ['{payload}']   an action that is not offered (cheats mod)
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { baseLocales, baseMod, bs, clockText, pictureFrames, renderLog, renderParams } from "../packages/base/src";
import { createEngine, createTranslator, loadGame, saveGame, sceneKey } from "../packages/core/src";
import type { Action, GameState } from "../packages/core/src";
import { cheatsMod } from "../packages/mods/cheats/src";
import { awayStrategy, lovingStrategy, ownerStrategy, randomStrategy, snoopStrategy } from "../packages/bots/src";
const [file, cmd, ...args] = process.argv.slice(2);
const lang = process.env.LANG2 ?? "ru";
const mods = [baseMod, cheatsMod];
const engine = createEngine(mods);
const t = createTranslator({ en: [baseLocales.en!], ru: [baseLocales.ru!] }, lang);
let s: GameState = cmd === "new" ? engine.init(Number(args[2] ?? 1), { base: { preset: args[0] ?? "curious", mode: args[1] ?? "hidden", ...(args[3] ? JSON.parse(args[3]) : {}) } as never }) : loadGame(readFileSync(file!, "utf8"), mods).state;
const seenFile = file + ".seen";
let seen = cmd !== "new" && existsSync(seenFile) ? Number(readFileSync(seenFile, "utf8")) : 0;
const path = (o: any, p: string) => p.split(".").reduce((x, k) => x?.[k], o);
const show = () => {
  const fresh = s.log.filter((e) => e.turn > seen);
  for (const e of fresh) { if (/log\.patron\.(arrives|returns)/.test(e.key)) continue; console.log(`  d${e.day} ${clockText(e.minute)} ${e.tags?.includes("unseen") ? "*" : " "} ${renderLog(e, t, lang)}   [${e.key}]`); }
  seen = s.turn;
  const b = bs(s) as any;
  const all = { ...s, mods: { ...s.mods, base: { ...b, viewAll: true } } } as GameState;
  const sc = engine.currentScene(all);
  let pic = "-";
  if (sc) { const fr = pictureFrames(all, sc); pic = `${sc.type}${sc.type !== fr.full.type ? "->" + fr.full.type : ""} | ${sceneKey(fr.full)}${fr.details.length ? " | +" + fr.details.map((d) => d.type.replace("detail_", "")).join(",") : ""}`; }
  console.log(`== d${s.time.day} ${s.time.phase} turn ${s.turn} | him@${s.where.husband} her@${s.where.wife} | money ${b.money} debt ${b.debt} power ${Math.round(b.power ?? 0)} | her mood ${Math.round(b.heroine.mood)} ar ${Math.round(b.heroine.arousal)} en ${Math.round(b.heroine.energy)} | him ar ${Math.round(b.husband.arousal)} en ${Math.round(b.husband.energy)}`);
  console.log(`   scene: ${pic}`);
  const bad = engine.checkInvariants(s); if (bad.length) console.log("   INVARIANT: " + bad.join("; "));
};
const list = () => engine.listActions(s);
const lab = (a: Action) => { try { const def = engine.actionDef(a.type)!; const d = def.describe?.(a); return d ? t(d.key, renderParams(d.params, t, lang)) : t(def.labelKey); } catch { return "?"; } };
if (cmd === "new") { seen = 0; show(); }
else if (cmd === "ls") { list().forEach((a, i) => { const line = `${String(i).padStart(3)} ${a.type} ${a.payload ? JSON.stringify(a.payload) : ""}  "${lab(a)}"`; if (!args[0] || line.includes(args[0])) console.log(line); }); }
else if (cmd === "do") {
  const times = Number(args[2] ?? (args[1] && /^\d+$/.test(args[1]) ? args[1] : 1));
  for (let i = 0; i < times; i++) {
    const acts = list();
    const pl = args[1] && !/^\d+$/.test(args[1]) ? JSON.parse(args[1]) : undefined;
    const a = /^\d+$/.test(args[0]!) ? acts[Number(args[0])] : acts.find((x) => x.type === args[0] && (!pl || Object.entries(pl).every(([k, v]) => JSON.stringify((x.payload as any)?.[k]) === JSON.stringify(v))));
    if (!a) { console.log(`no such action now: ${args[0]} ${args[1] ?? ""}`); break; }
    console.log(`> ${a.type} ${JSON.stringify(a.payload ?? {})} "${lab(a)}"`);
    s = engine.dispatch(s, a); show();
  }
}
else if (cmd === "cheat") { s = engine.dispatch(s, { type: args[0]!, ...(args[1] ? { payload: JSON.parse(args[1]) } : {}) } as Action); show(); }
else if (cmd === "set") { s = structuredClone(s); for (const kv of args) { const [p, v] = [kv.slice(0, kv.indexOf("=")), kv.slice(kv.indexOf("=") + 1)]; const keys = p.split("."); const last = keys.pop()!; const o = keys.reduce((x: any, k) => (x[k] ??= {}), bs(s) as any); o[last] = JSON.parse(v); } show(); }
else if (cmd === "rset") { s = structuredClone(s); for (const kv of args) { const [p, v] = [kv.slice(0, kv.indexOf("=")), kv.slice(kv.indexOf("=") + 1)]; const keys = p.split("."); const last = keys.pop()!; const o = keys.reduce((x: any, k) => (x[k] ??= {}), s as any); o[last] = JSON.parse(v); } show(); }
else if (cmd === "get") { for (const p of args) console.log(p, "=", JSON.stringify(path(bs(s), p))); }
else if (cmd === "auto") {
  const strat = { loving: lovingStrategy, away: awayStrategy, owner: ownerStrategy, snoop: snoopStrategy, random: randomStrategy }[args[0]!] ?? lovingStrategy;
  let x = 7919; const roll = () => ((x = (x * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const until = args[2]; const quiet = process.env.QUIET;
  for (let i = 0; i < Number(args[1] ?? 10); i++) {
    const a = list(); if (!a.length) break;
    s = engine.dispatch(s, strat(a, s, roll) ?? a[0]!);
    if (!quiet) show();
    if (until) { const [k, v] = until.split("="); if ((k === "phase" && s.time.phase === v) || (k === "day" && s.time.day >= Number(v)) || (k === "has" && path(bs(s), v!) != null)) break; }
  }
  if (quiet) show();
}
writeFileSync(file!, saveGame(s, engine)); writeFileSync(seenFile, String(seen));
