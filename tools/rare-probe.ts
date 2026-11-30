// Rare scenes (30.11): bots that go looking for one thing, to see whether a scene the themed bots never reached can be reached
// at all, how often, and what stands in the way. pnpm tsx tools/rare-probe.ts [days=14] [seeds=8]
import { baseMod, bs, groupScene, pictureScene } from "../packages/base/src";
import { CORE_MOVE, createEngine } from "../packages/core/src";
import type { Action, GameState } from "../packages/core/src";
import { lovingStrategy, ownerStrategy, snoopStrategy } from "../packages/bots/src";
import type { Strategy } from "../packages/bots/src";

const [days = "14", seeds = "8"] = process.argv.slice(2);
const engine = createEngine([baseMod]);
const of = (actions: Action[], type: string, pred: (p: Record<string, unknown>) => boolean = () => true) => actions.filter((a) => a.type === type && pred((a.payload ?? {}) as Record<string, unknown>));
/** One step toward a room (breadth-first over the links). */
const toward = (s: GameState, actions: Action[], to: string): Action | undefined => {
  const from = s.where.husband!;
  if (from === to) return undefined;
  const prev = new Map<string, string>([[from, ""]]);
  const q = [from];
  while (q.length) { const at = q.shift()!; if (at === to) break; for (const n of engine.location(at)?.links ?? []) if (!prev.has(n)) (prev.set(n, at), q.push(n)); }
  if (!prev.has(to)) return undefined;
  let at = to; while (prev.get(at) !== from) at = prev.get(at)!;
  return actions.find((a) => a.type === CORE_MOVE && a.payload?.to === at);
};
const C: Record<string, number> = {};
const count = (k: string, n = 1) => void (C[k] = (C[k] ?? 0) + n);

type Probe = { id: string; presets: Record<string, Record<string, unknown>>; mode?: "open" | "hidden"; viewAll?: boolean; play: Strategy; watch: string[]; after?: (s: GameState, prev: GameState) => void };
const P = (id: string) => ({ preset: id });
const DOMME = { preset: "hungry", latents: ["cruel_streak"], traits: { confidence: 90, openness: 85, libido: 80, fidelity: 35 }, tastes: { rough: 85 } };
const PRESETS = { ordinary: P("ordinary"), curious: P("curious"), shy_curious: P("shy_curious"), hungry: P("hungry"), domme: DOMME };

const dares: Strategy = (actions, s, r) => {
  const d = of(actions, "base/dare", (p) => p.id === "walk_naked" || p.id === "flash");
  if (d.length) { count(`dare offered ${d[0]!.payload!.id}`); return d.find((a) => a.payload?.why === "coin") ?? d[0]!; }
  if (s.time.phase === "shift" && s.where.husband !== s.where.wife) { const m = toward(s, actions, s.where.wife!); if (m) return m; }
  if (s.time.phase === "shift") { const w = actions.find((a) => a.type === "base/wait"); if (w) return { type: "base/wait", payload: { minutes: 5 } }; }
  return ownerStrategy(actions, s, r);
};
const shop: Strategy = (actions, s, r) => {
  const day = bs(s).day;
  const t = of(actions, "base/shop-together"); if (t.length) { count("shop together"); return t[0]!; }
  if (day?.her?.task === "shopping" && s.where.husband !== "town.sexshop") { const m = toward(s, actions, "town.sexshop"); if (m) return m; }
  const buy = of(actions, "base/buy", (p) => p.kind === "toy"); if (buy.length && s.where.wife === "town.sexshop") { count("buy toy with her"); return buy[0]!; }
  return lovingStrategy(actions, s, r);
};
const bath: Strategy = (actions, s, r) => {
  const b = bs(s);
  const w = of(actions, "base/wash-together"); if (w.length) { count("wash together offered"); return w[0]!; }
  if (s.time.phase === "prep" && b.day?.her?.task === "wash" && s.where.husband !== "home.bathroom") { const m = toward(s, actions, "home.bathroom"); if (m) return m; }
  const send = of(actions, "base/send-wash"); if (send.length && s.time.phase === "prep") { count("sent her to wash"); return send[0]!; }
  if (s.time.phase === "prep" && s.where.husband !== s.where.wife && !(s.where.wife ?? "").startsWith("town.") && b.washedWith !== s.time.day) { const m = toward(s, actions, s.where.wife!); if (m) return m; }
  return lovingStrategy(actions, s, r);
};
const LEADS = ["rimming_him", "prostate", "dildo_him", "pegging", "ignore_handjob", "edging", "tease_denial", "spank_him", "cleanup", "blowjob", "sex", "riding"];
const leader: Strategy = (actions, s, r) => {
  const ask = of(actions, "base/night-act", (p) => LEADS.includes(String(p.act))); if (ask.length && (bs(s).night?.asks ?? 0) < 2) return ask[Math.floor(r() * ask.length)]!;
  const sex = bs(s).night?.sex;
  if (sex && process.env.GIVE) { const g = of(actions, "base/bed", (p) => p.do === "give_lead"); if (g.length && !sex.lead) { count("gave her the lead"); return g[0]!; } }
  if (sex?.lead) { count("moves she leads"); const k = of(actions, "base/bed", (p) => p.do === "follow"); if (k.length) return k[0]!; }
  return lovingStrategy(actions, s, r);
};
const analBack: Strategy = (actions, s, r) => {
  const fin = of(actions, "base/bed", (p) => p.do === "finish" && p.where === "back"); if (fin.length) { count("finish on back offered"); return fin[0]!; }
  const sw = of(actions, "base/bed", (p) => p.do === "switch" && p.to === "anal"); if (sw.length && bs(s).night?.sex?.act !== "anal") return sw[0]!;
  const ask = of(actions, "base/night-act", (p) => p.act === "anal"); if (ask.length && (bs(s).night?.asks ?? 0) < 2) { count("asked anal"); return ask[0]!; }
  return lovingStrategy(actions, s, r);
};
const joiner: Strategy = (actions, s, r) => {
  const j = of(actions, "base/join"); if (j.length) return j[Math.floor(r() * j.length)]!;
  const re = of(actions, "base/react", (p) => p.how === "join" || p.how === "watch"); if (re.length) return re[0]!;
  const n = bs(s).night;
  if (n?.third && of(actions, "base/bed").length) {
    count(`3some bed move, act ${n.sex?.act}`);
    if (n.sex?.act === "join_after") { const f = of(actions, "base/bed", (p) => p.do === "finish"); if (f.length) { count("finish offered in join_after"); return f[0]!; } const k = of(actions, "base/bed", (p) => p.do === "keep" || p.do === "faster" || p.do === "follow"); if (k.length) return k[0]!; }
    const to = of(actions, "base/bed", (p) => p.do === "switch" && p.to === "join_after"); if (to.length) return to[0]!;
    return lovingStrategy(actions, s, r);
  }
  return snoopStrategy(actions, s, r);
};
const logs = (re: RegExp) => (s: GameState, p: GameState) => { for (const e of s.log.slice(p.log.length > s.log.length ? 0 : p.log.length)) if (re.test(e.key)) count(e.key); };
const takesBath: Strategy = (actions, s, r) => { const w = of(actions, "base/wash-together"); if (w.length && bs(s).day?.her?.calls) return w[0]!; return lovingStrategy(actions, s, r); };
const PROBES: Probe[] = [
  { id: "self_show", presets: PRESETS, viewAll: true, play: ownerStrategy, watch: ["flash", "walk_naked"], after: logs(/^log\.dare\..*own/) },
  { id: "self_show_open", presets: PRESETS, mode: "open", viewAll: true, play: ownerStrategy, watch: ["flash", "walk_naked"], after: logs(/^log\.dare\..*own/) },
  { id: "self_bath", presets: PRESETS, play: takesBath, watch: ["bath_together", "bath_walkin"], after: logs(/^log\.bath\.(calls|own)/) },
  { id: "shop_alone", presets: PRESETS, viewAll: true, play: ownerStrategy, watch: ["her_shop_toy"] },
  { id: "dares", presets: PRESETS, play: dares, watch: ["flash", "walk_naked"], after: (s, p) => { const sh = bs(s).shift?.show; if (sh && sh.type !== bs(p).shift?.show?.type) count(`dare done ${sh.type}`); } },
  { id: "dares_open", presets: PRESETS, mode: "open", play: dares, watch: ["flash", "walk_naked"], after: (s, p) => { const sh = bs(s).shift?.show; if (sh && sh.type !== bs(p).shift?.show?.type) count(`dare done ${sh.type}`); } },
  { id: "shop", presets: PRESETS, play: shop, watch: ["her_shop_toy"] },
  { id: "bath", presets: PRESETS, play: bath, watch: ["bath_together", "bath_walkin"] },
  { id: "group", presets: PRESETS, mode: "open", viewAll: true, play: ownerStrategy, watch: ["group_dp", "group_airtight", "group_spitroast", "group_spitroast_hand", "group_sex_hand", "group_oral_hand", "patron_fin_anus", "patron_fin_held", "anal"],
    after: (s, p) => { const e = bs(s).encounter, pe = bs(p).encounter; if (e && (e.men?.length ?? 0) > (pe?.men?.length ?? 0)) count(`men ${1 + e.men!.length} (${groupScene(e.act, e.men!.map((m) => m.slot))})`); const f = bs(s).shift?.fin; if (f && f !== bs(p).shift?.fin && f.until !== bs(p).shift?.fin?.until) count(`fin ${f.act}->${f.place}`); } },
  { id: "group_hidden", presets: PRESETS, viewAll: true, play: ownerStrategy, watch: ["group_dp", "group_spitroast_hand", "patron_fin_anus", "patron_fin_held"],
    after: (s, p) => { const f = bs(s).shift?.fin; if (f && f.until !== bs(p).shift?.fin?.until) count(`fin ${f.act}->${f.place}`); } },
  { id: "lead", presets: { hungry: P("hungry"), domme: DOMME }, mode: "open", play: leader, watch: ["lead_ruined", "lead_snowball", "lead_lick_clean", "fd_tease", "fd_facesit", "fd_ignore"],
    after: (s, p) => { const sc = bs(s).night?.scene; if (sc && sc !== bs(p).night?.scene && /^(lead_|fd_)/.test(sc)) count(`night scene ${sc} (fin ${bs(s).night?.fin ?? "-"}, shown ${pictureScene(engine, s)?.type})`); for (const e of s.log.slice(p.log.length > s.log.length ? 0 : p.log.length)) if (e.key.startsWith("log.bed.lead.end") || e.key.startsWith("log.bed.ruin") || e.key === "log.bed.lead.takes") count(`${e.key} (act ${bs(p).night?.sex?.act}, open ${Math.round(bs(p).heroine.traits.openness / 10) * 10}, power ${Math.round(bs(p).power / 10) * 10})`); const pw = bs(s).power; if (pw >= 50) count("moves with power>=50"); if (pw >= 40) count("moves with power>=40"); count("moves"); } },
  { id: "anal_back", presets: { hungry: P("hungry"), curious: P("curious"), domme: DOMME }, play: analBack, watch: ["fin_back", "anal"] },
  { id: "join_after", presets: { hungry: P("hungry"), domme: DOMME }, mode: "open", play: joiner, watch: ["join_after", "came_join_after", "join_hand", "join_husband"], after: (s, p) => { for (const e of s.log.slice(p.log.length > s.log.length ? 0 : p.log.length)) if (/join|third|bed\.his|came/.test(e.key) && bs(p).night?.third) count(e.key); } },
];

PROBES.push({ ...PROBES.find((x) => x.id === "lead")!, id: "lead_hidden", mode: "hidden" });
const only = process.env.PROBE?.split(",");
for (const pr of PROBES) {
  if (only && !only.includes(pr.id)) continue;
  for (const k of Object.keys(C)) delete C[k];
  const seen: Record<string, Record<string, { games: number; views: number; firstDay: number[] }>> = {};
  for (const [pid, setup] of Object.entries(pr.presets))
    for (let seed = 1; seed <= Number(seeds); seed++) {
      let s = engine.init(seed * 7 + 3, { base: { ...setup, mode: pr.mode ?? "hidden" } as never });
      const got = new Set<string>();
      let moves = 0, inBed = 0;
      while (s.time.day <= Number(days) && moves++ < 60000) {
        const actions = engine.listActions(s); if (!actions.length) break;
        const bed = of(actions, "base/bed"); inBed = bed.length ? inBed + 1 : 0;
        const out = inBed > 40 ? (bed.find((a) => a.payload?.do === "finish") ?? bed.find((a) => a.payload?.do === "stop")) : undefined;
        let a: Action; try { a = out ?? pr.play(actions, s, Math.random) ?? actions[0]!; } catch { a = actions[0]!; }
        const prev = s;
        try { s = engine.dispatch(s, a); } catch { break; }
        pr.after?.(s, prev);
        const d = pictureScene(engine, pr.viewAll ? { ...s, mods: { ...s.mods, base: { ...bs(s), viewAll: true } } } : s); if (!d || !pr.watch.includes(d.type)) continue;
        const c = ((seen[d.type] ??= {})[pid] ??= { games: 0, views: 0, firstDay: [] });
        c.views++; if (!got.has(d.type)) { got.add(d.type); c.games++; c.firstDay.push(s.time.day); }
      }
    }
  console.log(`\n== ${pr.id} (${days} days x ${seeds} seeds per preset${pr.mode === "open" ? ", open" : ""}${pr.viewAll ? ", sees everything" : ""})`);
  for (const sc of pr.watch) {
    const row = seen[sc] ?? {};
    console.log(`  ${sc.padEnd(22)} ${Object.keys(pr.presets).map((p) => { const c = row[p]; return `${p} ${c ? `${c.games}/${seeds} games, ${c.views} views, day ${Math.min(...c.firstDay)}` : "-"}`; }).join(" | ")}`);
  }
  for (const [k, v] of Object.entries(C).sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(`  # ${k}: ${v}`);
}
