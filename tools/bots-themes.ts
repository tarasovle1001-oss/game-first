// Themed bots (30.11, Alexey): which scenes a way of playing reaches and how often, for the picture pack and for the alpha.
// Every bot plays a husband with an intent (femdom, NTS, quick finishes, curious...), against wife presets (built-in + a dominant one).
// Counted: the scene on screen after every move (as tools/pics-plan.ts does), full scenes only.
//   pnpm tsx tools/bots-themes.ts [days=30] [seeds=3]  ->  bots-themes.json, bots-themes.html (table + charts, open in a browser)
import { writeFileSync } from "node:fs";
import { readFileSync } from "node:fs";
import { actOf, baseMod, bs, content, offItems, packIndex, packLayout, pictureFrames, pictureScene } from "../packages/base/src";
import { CORE_ADVANCE, createEngine, sceneKey } from "../packages/core/src";
import type { Action, GameState } from "../packages/core/src";
import { awayStrategy, lovingStrategy, ownerStrategy, snoopStrategy } from "../packages/bots/src";
import type { Strategy } from "../packages/bots/src";

const [days = "30", seeds = "3", packFile = ""] = process.argv.slice(2);
// [30.11] with a pack (file of stems, one per line): what the game would show from it - the exact key, another picture of the scene, or her portrait
const PACK = packFile ? packIndex(readFileSync(packFile, "utf8").split(/\r?\n/).map((x) => x.replace(/^\uFEFF/, "").trim()).filter(Boolean)) : null;
const hit: Record<string, { exact: number; near: number; portrait: number; none: number }> = {}; // per scene, all bots
const hitBot: Record<string, { exact: number; near: number; portrait: number; none: number }> = {};
const want: Record<string, { n: number; kind: string }> = {}; // [01.12] keys the game asked for and the pack did not have exactly: what to draw next (gen2)
const engine = createEngine([baseMod]);
const IB = content.intimacy.bedroom as unknown as { ask: string[]; she_leads?: string[]; join: string[] };
const ASK: string[] = IB.ask;
const LEADS: string[] = (content.intimacy as unknown as { bedroom: Record<string, string[]> }).bedroom.she_leads ?? ["rimming_him", "prostate", "dildo_him", "pegging", "fisting_him", "ignore_handjob", "edging", "tease_denial", "spank_him", "chastity", "cleanup"];
let tick = 0;
const of = (actions: Action[], type: string, pred: (p: Record<string, unknown>) => boolean = () => true) => actions.filter((a) => a.type === type && pred((a.payload ?? {}) as Record<string, unknown>));
const pick = <T>(xs: T[]) => xs[tick++ % xs.length];

/** Asks for one of `acts` each night (in turn), switches to them in bed, lets her lead; otherwise the kitchen owner. */
const asker = (acts: string[], inBed: Strategy = lovingStrategy): Strategy => (actions, state, roll) => {
  const bed = of(actions, "base/bed");
  if (bed.length) {
    const sex = bs(state).night?.sex;
    const sw = of(actions, "base/bed", (p) => p.do === "switch" && acts.includes(String(p.to)));
    if (sex && !acts.includes(sex.act) && sw.length && roll() < 0.5) return pick(sw)!;
    return inBed(actions, state, roll);
  }
  const ask = of(actions, "base/night-act", (p) => acts.includes(String(p.act)));
  if (ask.length && (bs(state).night?.asks ?? 0) < 2) return pick(ask)!;
  const rest = of(actions, "base/rest");
  if (rest.length) return lovingStrategy(actions, state, roll);
  return awayStrategy(actions, state, roll);
};
/** Finishes as fast as he can: "faster" until he comes, then done. */
const quickBed: Strategy = (actions, state, roll) => {
  const f = of(actions, "base/bed", (p) => p.do === "finish")[0] ?? of(actions, "base/bed", (p) => p.do === "faster")[0];
  return f ?? lovingStrategy(actions, state, roll);
};
/** Novelty: the action (type + payload) chosen least so far, time still moves. */
const used = new Map<string, number>();
const explorer: Strategy = (actions, _state, roll) => {
  const adv = actions.find((a) => a.type === CORE_ADVANCE);
  if (adv && roll() < 0.15) return adv;
  const k = (a: Action) => a.type + JSON.stringify(a.payload ?? {});
  const best = [...actions].sort((x, y) => (used.get(k(x)) ?? 0) - (used.get(k(y)) ?? 0) || roll() - 0.5)[0]!;
  used.set(k(best), (used.get(k(best)) ?? 0) + 1);
  return best;
};
/** Open marriage, the husband joins whatever way is offered (NTS). */
const joiner: Strategy = (actions, state, roll) => {
  const j = of(actions, "base/join"); if (j.length) return pick(j)!;
  const r = of(actions, "base/react", (p) => p.how === "join" || p.how === "watch"); if (r.length) return pick(r)!;
  const night = bs(state).night;
  if (night?.third && of(actions, "base/bed").length) {
    const to = of(actions, "base/bed", (p) => p.do === "switch" && IB.join.includes(String(p.to)));
    if (to.length && !IB.join.includes(night.sex?.act ?? "")) return pick(to)!;
    return lovingStrategy(actions, state, roll);
  }
  return snoopStrategy(actions, state, roll);
};

const BOTS: Record<string, { ru: string; play: Strategy; mode?: "hidden" | "open" }> = {
  owner: { ru: "хозяин (только кафе)", play: ownerStrategy },
  away: { ru: "на кухне всю смену", play: awayStrategy },
  loving: { ru: "любящий, секс каждую ночь", play: lovingStrategy },
  snoop: { ru: "подглядывает", play: snoopStrategy },
  curious: { ru: "пробует всё в постели", play: asker(ASK) },
  femdom: { ru: "фемдом: просит, чтобы вела она", play: asker(LEADS) },
  quick: { ru: "быстрый: кончает сразу", play: asker(["sex", "blowjob", "handjob", "riding"], quickBed) },
  nts: { ru: "NTS: открытый брак, присоединяется", play: joiner, mode: "open" },
  explorer: { ru: "исследователь: всё по разу", play: explorer },
};
// KINKS=all|<ids,...>: every bot plays with those switches off (hungry and domme only), and anything off that still shows is listed
const KOFF = process.env.KINKS === "all" ? content.kinks.directions.map((d) => d.id) : process.env.KINKS ? process.env.KINKS.split(",") : null;
const ALL_PRESETS: Record<string, { ru: string; setup: Record<string, unknown> }> = {
  ...Object.fromEntries(content.presets.map((p) => [p.id, { ru: p.id, setup: { preset: p.id } }])),
  domme: { ru: "доминантная (злая жилка, уверенная, открытая)", setup: { preset: "hungry", latents: ["cruel_streak"], traits: { confidence: 90, openness: 85, libido: 80, fidelity: 35 }, tastes: { rough: 85 } } },
};
const PRESETS = KOFF ? Object.fromEntries(["hungry", "domme"].map((k) => [k, { ...ALL_PRESETS[k]!, setup: { ...ALL_PRESETS[k]!.setup, kinks: KOFF } }])) : ALL_PRESETS;
const kinkBad: Record<string, Set<string>> = {};

type Cell = { views: number; games: number };
const res: Record<string, Record<string, Record<string, Cell>>> = {}; // bot -> preset -> scene -> views (what is on screen = what the husband sees)
const real: Record<string, Record<string, Record<string, number>>> = {}; // the same for what really goes on with her (encounters behind his back)
const t0 = Date.now(); let n = 0; const total = Object.keys(BOTS).length * Object.keys(PRESETS).length * Number(seeds); const notes: string[] = [];
for (const [bot, B] of Object.entries(BOTS))
  for (const [pid, P] of Object.entries(PRESETS)) {
    const cell = ((res[bot] ??= {})[pid] ??= {}); const rc = ((real[bot] ??= {})[pid] ??= {});
    for (let seed = 1; seed <= Number(seeds); seed++) {
      let s: GameState = engine.init(seed, { base: { ...P.setup, mode: B.mode ?? "hidden" } });
      let inBed = 0, today = 0, moves = 0; const seenHere = new Set<string>();
      while (s.time.day <= Number(days)) {
        if (s.time.day !== today) [today, moves] = [s.time.day, 0];
        if (++moves > 20000) { notes.push(`${bot}/${pid}/${seed}: day ${s.time.day} does not end`); break; }
        const actions = engine.listActions(s); if (!actions.length) { notes.push(`${bot}/${pid}/${seed}: no actions day ${s.time.day}`); break; }
        const bed = of(actions, "base/bed"); inBed = bed.length ? inBed + 1 : 0;
        const out = inBed > 40 ? (bed.find((a) => a.payload?.do === "finish") ?? bed.find((a) => a.payload?.do === "stop")) : undefined;
        let a: Action; try { a = out ?? B.play(actions, s, () => Math.random()) ?? actions[0]!; } catch { a = actions[0]!; }
        try { s = engine.dispatch(s, a); } catch (e) { notes.push(`${bot}/${pid}/${seed}: ${(e as Error).message}`); break; }
        const enc = bs(s).encounter, act = enc ? actOf(enc.act) : null; if (act) rc[act.scene] = (rc[act.scene] ?? 0) + 1;
        if (KOFF) { const off = offItems(s), acts = new Set(off.flatMap((i) => i.acts ?? [])), dets = new Set(off.flatMap((i) => i.detail ?? [])), kb = (kinkBad[bot] ??= new Set()), bb = bs(s);
          if (bb.encounter && acts.has(bb.encounter.act)) kb.add(`guest act ${bb.encounter.act}`); if (bb.night?.sex && acts.has(bb.night.sex.act)) kb.add(`bed act ${bb.night.sex.act}`);
          const dd = pictureScene(engine, s); if (dd) { const act = content.acts.find((x) => x.scene === dd.type.replace(/^came_/, "")); if (act && acts.has(act.id)) kb.add(`picture ${dd.type}`); for (const x of pictureFrames(s, dd).details) if (dets.has(x.type)) kb.add(`close-up ${x.type}`); } }
        const d = pictureScene(engine, s); if (!d) continue;
        if (PACK) { const raw = engine.currentScene(s); const lay = raw ? packLayout(PACK, pictureFrames(s, raw)) : null; const kind = !lay ? "none" : lay.main.desc.type === d.type ? (lay.main.exact ? "exact" : "near") : "portrait";
          for (const m of [(hit[d.type] ??= { exact: 0, near: 0, portrait: 0, none: 0 }), (hitBot[bot] ??= { exact: 0, near: 0, portrait: 0, none: 0 })]) m[kind]++;
          if (kind !== "exact" && raw) { const k = sceneKey(pictureFrames(s, raw).full); const w = (want[k] ??= { n: 0, kind }); w.n++; if (kind === "portrait") w.kind = kind; } }
        const c = (cell[d.type] ??= { views: 0, games: 0 }); c.views++; if (!seenHere.has(d.type)) { seenHere.add(d.type); c.games++; }
      }
      n++; process.stderr.write(`\r${n}/${total} games, ${((Date.now() - t0) / 1000).toFixed(0)}s   `);
    }
  }
process.stderr.write("\n");

// ---- report
const all = content.scenes.map((l) => l.id).filter((id) => !id.startsWith("detail_") && id !== "portrait").sort();
const byBot = (bot: string) => { const m: Record<string, number> = {}; for (const pc of Object.values(res[bot]!)) for (const [sc, c] of Object.entries(pc)) m[sc] = (m[sc] ?? 0) + c.views; return m; };
const sum = (m: Record<string, number>) => Object.values(m).reduce((a, b) => a + b, 0);
const union: Record<string, number> = {}; for (const b of Object.keys(BOTS)) for (const [sc, v] of Object.entries(byBot(b))) union[sc] = (union[sc] ?? 0) + v;
const never = all.filter((sc) => !union[sc]);
if (PACK) writeFileSync("bots-want.json", JSON.stringify(Object.entries(want).sort((a, b) => b[1].n - a[1].n).map(([key, w]) => ({ key, ...w })), null, 0));
writeFileSync("bots-themes.json", JSON.stringify({ days: +days, seeds: +seeds, bots: BOTS, presets: PRESETS, res, real, never, notes, hit, hitBot, kinkBad: Object.fromEntries(Object.entries(kinkBad).map(([k, v]) => [k, [...v]])) }, (_k, v) => (typeof v === "function" ? undefined : v)));
const pct = (v: number, t: number) => (t ? ((100 * v) / t).toFixed(v / t < 0.01 ? 2 : 1) : "0");
const rows = all.filter((sc) => union[sc]).sort((a, b) => union[b]! - union[a]!);
const bots = Object.keys(BOTS);
const totals = Object.fromEntries(bots.map((b) => [b, sum(byBot(b))]));
const reach = Object.fromEntries(bots.map((b) => [b, Object.keys(byBot(b)).length]));
const presetReach = Object.fromEntries(Object.keys(PRESETS).map((p) => [p, new Set(bots.flatMap((b) => Object.keys(res[b]![p] ?? {}))).size]));
const idle = Object.fromEntries(bots.map((b) => [b, (byBot(b).idle ?? 0) / (totals[b] || 1)]));
const bar = (v: number, max: number, label: string) => `<div class=b><span>${label}</span><i style="width:${(300 * v) / max}px"></i><em>${v}</em></div>`;
const html = `<!doctype html><meta charset=utf-8><title>Боты по темам</title><style>body{font:13px sans-serif;margin:16px}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:2px 5px;text-align:right}th{background:#eee;position:sticky;top:0}td:first-child{text-align:left}.b{display:flex;gap:6px;align-items:center;margin:2px 0}.b span{width:280px}.b i{display:inline-block;height:12px;background:#6a8}.z{color:#bbb}</style>
<h2>Боты по темам: ${days} дней x ${seeds} сида x ${Object.keys(PRESETS).length} пресетов жены</h2>
<p>Полных сцен в игре ${all.length}. Хоть кто-то из ботов дошёл до ${rows.length}. Никто не дошёл до ${never.length}: ${never.join(", ")}</p>
<h3>Сколько разных сцен видит каждый бот</h3>${bots.map((b) => bar(reach[b]!, all.length, BOTS[b]!.ru)).join("")}
<h3>Доля idle (она просто стоит) в показах</h3>${bots.map((b) => bar(Math.round(100 * idle[b]!), 100, BOTS[b]!.ru)).join("")}
<h3>Сколько разных сцен по пресету жены (все боты вместе)</h3>${Object.keys(PRESETS).map((p) => bar(presetReach[p]!, all.length, PRESETS[p]!.ru)).join("")}
<h3>Что она реально делает с гостями (видит муж или нет): разных сцен по пресету</h3>${Object.keys(PRESETS).map((p) => bar(new Set(bots.flatMap((b) => Object.keys(real[b]![p] ?? {}))).size, 60, PRESETS[p]!.ru)).join("")}
<h3>Доля показов сцены у каждого бота, %</h3><table><tr><th>сцена</th>${bots.map((b) => `<th title="${BOTS[b]!.ru}">${b}</th>`).join("")}</tr>
${rows.map((sc) => `<tr><td>${sc}</td>${bots.map((b) => { const v = byBot(b)[sc] ?? 0; return `<td class=${v ? "" : "z"}>${v ? pct(v, totals[b]!) : "-"}</td>`; }).join("")}</tr>`).join("\n")}</table>
${PACK ? `<h3>Что игра покажет из пака (${packFile})</h3><p>точный ключ / другой кадр той же сцены / портрет вместо сцены / ничего</p><table><tr><th>бот</th><th>точно</th><th>сцена, не точно</th><th>портрет</th><th>ничего</th></tr>${bots.map((b) => { const h = hitBot[b] ?? { exact: 0, near: 0, portrait: 0, none: 0 }; const t = h.exact + h.near + h.portrait + h.none || 1; return `<tr><td>${BOTS[b]!.ru}</td><td>${pct(h.exact, t)}%</td><td>${pct(h.near, t)}%</td><td>${pct(h.portrait, t)}%</td><td>${pct(h.none, t)}%</td></tr>`; }).join("")}</table>
<h4>Сцены, где игра чаще показывает портрет или ничего (по всем ботам)</h4><table><tr><th>сцена</th><th>показов</th><th>точно</th><th>не точно</th><th>портрет</th><th>ничего</th></tr>${Object.entries(hit).map(([sc, h]) => [sc, h, h.exact + h.near + h.portrait + h.none] as const).filter(([, h, t]) => (h.portrait + h.none) / t > 0.05).sort((a, b) => b[2] - a[2]).map(([sc, h, t]) => `<tr><td>${sc}</td><td>${t}</td><td>${pct(h.exact, t)}</td><td>${pct(h.near, t)}</td><td>${pct(h.portrait, t)}</td><td>${pct(h.none, t)}</td></tr>`).join("")}</table>` : ""}
${notes.length ? `<h3>Заметки</h3><pre>${notes.slice(0, 50).join("\n")}</pre>` : ""}`;
writeFileSync("bots-themes.html", html);
console.log(`${rows.length}/${all.length} scenes reached; never: ${never.length}; ${((Date.now() - t0) / 1000).toFixed(0)}s -> bots-themes.html`);
if (KOFF) for (const b of bots) console.log("kinks off", b.padEnd(9), kinkBad[b]?.size ? [...kinkBad[b]!].join(", ") : "clean");
for (const b of bots) { const h = hitBot[b]; const t = h ? h.exact + h.near + h.portrait + h.none : 0; console.log(b.padEnd(9), "scenes", String(reach[b]).padStart(3), "idle", (100 * idle[b]!).toFixed(0) + "%", h ? `pack: exact ${pct(h.exact, t)}% near ${pct(h.near, t)}% portrait ${pct(h.portrait, t)}% none ${pct(h.none, t)}%` : ""); }
