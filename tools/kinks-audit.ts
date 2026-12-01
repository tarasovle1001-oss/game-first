// Kink switches audit (01.12): bots play with switches off and everything that still shows of them is listed -
// the picture, the close-ups beside it, the journal lines, the menu, the state behind them.
//   OFF=all|none|<ids,...> MODES=hidden,open pnpm -s tsx tools/kinks-audit.ts [days=30] [seeds=3] [out.json]
// SWITCH_DAY=12: the switches go off on that day, not from the start. Close-up tags carry the close-up they came from.
// OFF=none: nothing is off, the same signals are only counted - how often the bots reach each thing at all.
import { writeFileSync } from "node:fs";
import { baseMod, bs, content, offItems, pictureFrames } from "../packages/base/src";
import { CORE_ADVANCE, CORE_MOVE, createEngine } from "../packages/core/src";
import type { Action, GameState } from "../packages/core/src";
import { awayStrategy, lovingStrategy, ownerStrategy, snoopStrategy } from "../packages/bots/src";
import type { Strategy } from "../packages/bots/src";

const [days = "30", seeds = "3", outFile = "kinks-audit.json"] = process.argv.slice(2);
const OFF = process.env.OFF ?? "all";
const MODES = (process.env.MODES ?? "hidden,open").split(",") as ("hidden" | "open")[];
const ONLY_BOTS = process.env.BOTS?.split(",");
const ONLY_PRESETS = process.env.PRESETS?.split(",");
const SWITCH = Number(process.env.SWITCH_DAY ?? 0); // the switches go off in the middle of a game, on this day
const DIRS = content.kinks.directions;
const ALL_ITEMS = DIRS.flatMap((d) => d.items.map((i) => i.id));
const offIds = OFF === "all" ? DIRS.map((d) => d.id) : OFF === "none" ? [] : OFF.split(",");
const engine = createEngine([baseMod]);

// ---- what belongs to each item. strict: listed in kinks.yaml (built below). sem: belongs by meaning (my reading).
const A = (ids: string) => new RegExp(`^(st:(enc|men|bed|meet|up|counter|fin)=(${ids})$|pic:(came_|patron_)?(${ids})$|menu:[^ ]+ .*"(act|to)":"(${ids})"|log:log\\.(act|bed\\.his|bed\\.her|night\\.counter|lead\\.session|told\\.her)\\.(${ids})(\\.|$)|log:told\\.her\\.(${ids})$)`);
const SEM: Record<string, RegExp[]> = {
  anal_sex: [A("anal"), /^pic:(patron_)?fin_anus$/, /^st:cum\+anus$/, /^tag:(fin=anus|marks=.*anus)/, /^log:log\.(fin\.anus|crowd\.joins\.anus|husband\.premature\.anal)/, /^menu:.*"where":"anus"/, /^det:detail_gape_a$/, /^st:slot=anus$/, /^pic:group_(dp|airtight)$/],
  rimming: [A("rimming_her|rimming_him")],
  anal_toys: [/^det:detail_toy_a$/, /^log:log\.solo\.anus/, /^st:lastToy=anus$/],
  pegging: [A("pegging|dildo_him"), /^menu:base\/alone .*"do":"toy"/, /^log:log\.alone\..*toy/],
  prostate: [A("prostate"), /^log:log\.cage\.prostate/],
  fisting_him: [A("fisting_him")],
  facesitting: [A("facesitting"), /^st:night=fd_facesit$/, /^pic:fd_facesit$/, /^log:log\.lead\.fd_facesit/],
  spanking: [A("spank_him")],
  denial: [A("edging|tease_denial|ignore_handjob"), /^st:night=(fd_tease|fd_ignore|lead_ruined)$/, /^pic:(fd_tease|fd_ignore|lead_ruined)$/, /^log:log\.lead\.(fd_tease|fd_ignore)/, /^log:.*ruin/, /^det:detail_(him_ruined|join_ruined)$/, /^log:log\.bed\.lead\.denied/, /^st:ending=ruined$/],
  chastity: [A("chastity"), /^st:caged$/, /^det:detail_him_cage$/, /^tag:cage=/, /^log:log\.(cage|bed\.cage)\./, /^menu:base\/cage/],
  footjob: [A("footjob")],
  cleanup: [A("cleanup"), /^st:night=lead_lick_clean$/, /^pic:lead_lick_clean$/, /^log:log\.(bed\.lead\.end\.lick_clean|after\.(clean_me|lick_it)\.reversed)/, /^st:ending=lick_clean$/],
  her_lead: [/^st:lead$/, /^st:night=(fd_|lead_)/, /^log:log\.(bed\.lead\.|lead\.|owes\.|bed\.ruin\.owed)/, /^menu:base\/bed .*"do":"(give_lead|follow|beg|take_back)"/],
  snowball: [/^menu:base\/kiss-after/, /^log:log\.act\.kiss_wife_after/, /^st:night=lead_snowball$/, /^pic:lead_snowball$/, /^log:log\.bed\.lead\.end\.snowball/, /^st:ending=snowball$/],
  husband_joins: [A("join_dp|join_two_mouths|join_hold|join_after"), /^pic:(join_husband|join_hand|join_mouth|join_take)$/, /^st:(third|joined)/, /^menu:base\/join /, /^menu:base\/bed .*"do":"invite"/, /^menu:base\/react .*"how":"join"/, /^log:log\.(join\.|bed\.invite|react\.join)/, /^det:detail_join_/],
  guests_join: [/^st:men=/, /^st:slot=/, /^pic:group_/, /^log:log\.crowd\.(joins|she_invites|invite|end|join)/, /^menu:base\/crowd .*"do":"invite"/, /^det:detail_group_hand$/],
  facial: [/^st:cum\+face$/, /^pic:(patron_)?fin_face$/, /^tag:(fin=face|marks=.*face)/, /^det:detail_marks_face$/, /^log:log\.(fin\.face|bed\.finish\.face|marks\.husband\.hidden\.face)/, /^menu:.*"where":"face"/, /^st:fin=.*>face$/],
  swallow: [/^st:cum\+mouth$/, /^pic:(patron_)?fin_mouth$/, /^tag:(fin=mouth|marks=.*mouth)/, /^log:log\.(fin\.(mouth|swallow)|bed\.finish\.mouth|after\.(clean_me|lick_it)$|bed\.lead\.end\.snowball)/, /^menu:base\/after /, /^menu:.*"where":"mouth"/, /^st:fin=.*>mouth$/],
  creampie: [/^st:cum\+inside$/, /^pic:(patron_)?fin_inside$/, /^tag:(fin=inside|marks=.*inside)/, /^det:detail_womb_cum$/, /^log:log\.(fin\.inside|bed\.lead\.end\.inside)/, /^menu:.*"where":"inside"/, /^st:fin=.*>inside$/, /^st:ending=inside$/],
  gape: [/^det:detail_gape_[va]$/, /^tag:gape=/, /^dtag:gape=[1-9]/, /^dtag:marks=.*anus/],
  bulge: [/^det:detail_(belly_bulge|throat_bulge)$/, /^tag:xray=/],
  toys_on_her: [A("toy_on_her"), /^det:detail_(toy_v|toy_drawer)$/, /^st:toys\+/, /^log:log\.(solo\.(vagina|anus|bought)|her\.buys\.toy|buy\.toy|give\.toy|night\.toy|night\.watch\..*toy)/, /^menu:base\/buy .*"kind":"toy"/, /^menu:base\/give .*toy/],
  masturbate_show: [A("masturbate_show")],
  dares: [/^pic:(flash|walk_naked)$/, /^st:show=(flash|walk_naked)$/, /^log:log\.dare\.(flash|walk_naked)/, /^menu:base\/dare .*"id":"(flash|walk_naked)"/],
  striptease: [A("striptease"), /^menu:base\/dare .*"id":"striptease"/],
  body_shot: [A("body_shot"), /^menu:base\/dare .*"id":"body_shot"/, /^det:detail_shot_navel$/],
};
/** Strict signals of an item: exactly what kinks.yaml lists for it. */
const strictOf = (id: string): RegExp[] => {
  const it = DIRS.flatMap((d) => d.items).find((i) => i.id === id)! as { acts?: string[]; finish?: string[]; ending?: string[]; dare?: string[]; detail?: string[]; flags?: string[] };
  const out: RegExp[] = [];
  if (it.acts?.length) out.push(new RegExp(`^(st:(enc|men|bed|meet|up|counter)=(${it.acts.join("|")})$|pic:(came_|patron_)?(${it.acts.join("|")})$|menu:[^ ]+ .*"(act|to)":"(${it.acts.join("|")})")`));
  if (it.finish?.length) out.push(new RegExp(`^(st:cum\\+(${it.finish.join("|")})$|pic:(patron_)?fin_(${it.finish.join("|")})$|menu:.*"where":"(${it.finish.join("|")})"|st:fin=.*>(${it.finish.join("|")})$)`));
  if (it.ending?.length) out.push(new RegExp(`^(st:night=lead_(${it.ending.join("|")})$|pic:lead_(${it.ending.join("|")})$|st:ending=(${it.ending.join("|")})$)`));
  if (it.dare?.length) out.push(new RegExp(`^(pic:(${it.dare.join("|")})$|st:show=(${it.dare.join("|")})$|menu:base/dare .*"id":"(${it.dare.join("|")})")`));
  if (it.detail?.length) out.push(new RegExp(`^det:(${it.detail.join("|")})$`));
  if (it.flags?.includes("cage")) out.push(/^st:caged$/);
  if (it.flags?.includes("crowd_join")) out.push(/^st:men=/, /^menu:base\/crowd .*"do":"invite"/);
  if (it.flags?.includes("husband_join")) out.push(/^menu:base\/join /, /^menu:base\/react .*"how":"join"/, /^st:joined=/);
  if (it.flags?.includes("her_lead")) out.push(/^st:lead$/, /^st:night=fd_/, /^menu:base\/bed .*"do":"give_lead"/);
  if (it.flags?.includes("toy_buy")) out.push(/^st:toys\+/, /^menu:base\/buy .*"kind":"toy"/);
  return out;
};
const STRICT = Object.fromEntries(ALL_ITEMS.map((i) => [i, strictOf(i)]));

// ---- signals of one move
const view = (s: GameState): GameState => ({ ...s, mods: { ...s.mods, base: { ...bs(s), viewAll: true } } });
function signals(prev: GameState, s: GameState, actions: Action[]): string[] {
  const out = new Set<string>();
  const b = bs(s), pb = bs(prev), h = b.heroine;
  const enc = b.encounter as { act: string; men?: { act: string; slot: string }[]; joined?: string } | null;
  if (enc) { out.add(`st:enc=${enc.act}`); for (const m of enc.men ?? []) { out.add(`st:men=${m.act}`); out.add(`st:slot=${m.slot}`); } if (enc.joined) out.add(`st:joined=${enc.joined}`); }
  const n = b.night as { sex?: { act: string }; scene?: string; counter?: string; third?: string; up?: { act?: string; stage?: number }; fin?: string } | null;
  if (n?.sex) out.add(`st:bed=${n.sex.act}`);
  if ((n?.sex as { lead?: boolean } | undefined)?.lead) out.add("st:lead");
  if (n?.scene) out.add(`st:night=${n.scene}`);
  if (n?.counter) out.add(`st:counter=${n.counter}`);
  if (n?.third) out.add("st:third");
  if (n?.up?.act) out.add(`st:up=${n.up.act}`);
  const sh = b.shift as { meet?: { act: string }; show?: { type: string; until: number }; fin?: { act: string; place: string }; tick: number } | null;
  if (sh?.meet) out.add(`st:meet=${sh.meet.act}`);
  if (sh?.show && sh.tick < sh.show.until) out.add(`st:show=${sh.show.type}`);
  if (sh?.fin) out.add(`st:fin=${sh.fin.act}>${sh.fin.place}`);
  if (b.husband.caged) out.add("st:caged");
  if (b.solo?.started !== undefined && !b.solo.done) out.add(`st:solo=${b.solo.zone}`);
  if (b.lastToy && b.lastToy !== pb.lastToy) out.add(`st:lastToy=${b.lastToy.zone}`);
  if (b.day?.her?.task === "away" && s.where.wife === "town.sexshop") out.add("st:task=sexshop");
  if ((b.toys?.length ?? 0) > (pb.toys?.length ?? 0)) out.add(`st:toys+`);
  for (const [k, v] of Object.entries(h.cum ?? {})) if ((v as number) > ((pb.heroine.cum ?? {})[k] ?? 0)) out.add(`st:cum+${k}`);
  // the picture, as the player who watches everything sees it
  const sv = view(s);
  const raw = engine.currentScene(sv);
  if (raw) {
    out.add(`pic:${raw.type}`);
    const fr = pictureFrames(sv, raw);
    if (fr.full.type !== raw.type) out.add(`pic:${fr.full.type}`);
    for (const [k, v] of Object.entries(fr.full.tags ?? {})) out.add(`tag:${k}=${v}`);
    for (const d of fr.details) { out.add(`det:${d.type}`); for (const [k, v] of Object.entries(d.tags ?? {})) out.add(`dtag:${k}=${v}@${d.type}`); }
  }
  for (const e of s.log) if (e.turn === s.turn) out.add(`log:${e.key.replace(/\.\d+$/, "")}`);
  for (const a of actions) if (a.type !== CORE_MOVE && a.type !== "base/wait") out.add(`menu:${a.type} ${JSON.stringify(a.payload ?? {})}`);
  return [...out];
}

// ---- bots
const of = (actions: Action[], type: string, pred: (p: Record<string, unknown>) => boolean = () => true) => actions.filter((a) => a.type === type && pred((a.payload ?? {}) as Record<string, unknown>));
let tick = 0;
const pick = <T>(xs: T[]) => xs[tick++ % xs.length];
const UP = "base/upstairs";
const IB = content.intimacy.bedroom as unknown as { ask: string[]; she_leads?: string[]; join: string[] };
const LEADS: string[] = IB.she_leads ?? [];
const toward = (s: GameState, actions: Action[], to: string): Action | undefined => {
  const from = s.where.husband!;
  if (from === to) return undefined;
  const prevM = new Map<string, string>([[from, ""]]);
  const q = [from];
  while (q.length) { const at = q.shift()!; if (at === to) break; for (const x of engine.location(at)?.links ?? []) if (!prevM.has(x)) (prevM.set(x, at), q.push(x)); }
  if (!prevM.has(to)) return undefined;
  let at = to; while (prevM.get(at) !== from) at = prevM.get(at)!;
  return actions.find((a) => a.type === CORE_MOVE && a.payload?.to === at);
};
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
  if (of(actions, "base/rest").length) return lovingStrategy(actions, state, roll);
  return awayStrategy(actions, state, roll);
};
const quickBed: Strategy = (actions, state, roll) => of(actions, "base/bed", (p) => p.do === "finish")[0] ?? of(actions, "base/bed", (p) => p.do === "faster")[0] ?? lovingStrategy(actions, state, roll);
const used = new Map<string, number>();
const explorer: Strategy = (actions, _state, roll) => {
  const adv = actions.find((a) => a.type === CORE_ADVANCE);
  if (adv && roll() < 0.15) return adv;
  const k = (a: Action) => a.type + JSON.stringify(a.payload ?? {});
  const best = [...actions].sort((x, y) => (used.get(k(x)) ?? 0) - (used.get(k(y)) ?? 0) || roll() - 0.5)[0]!;
  used.set(k(best), (used.get(k(best)) ?? 0) + 1);
  return best;
};
/** Joins, invites, waves guests in: everything of three and more that the menu offers. */
const joiner: Strategy = (actions, state, roll) => {
  const inv = of(actions, "base/crowd", (p) => p.do === "invite"); if (inv.length) return inv[0]!;
  const binv = of(actions, "base/bed", (p) => p.do === "invite"); if (binv.length) return binv[0]!;
  const j = of(actions, "base/join"); if (j.length) return pick(j)!;
  const r = of(actions, "base/react", (p) => p.how === "join" || p.how === "watch"); if (r.length) return pick(r)!;
  const night = bs(state).night;
  // has her in front of the guests, so that one can be waved over
  const pub = of(actions, UP, (p) => p.pub === 1); if (pub.length && !night?.sex && roll() < 0.3) return pick(pub)!;
  if (state.time.phase === "shift" && !bs(state).encounter && !night?.sex && state.where.husband !== state.where.wife && roll() < 0.3) { const m = toward(state, actions, state.where.wife!); if (m) return m; }
  if (night?.third && of(actions, "base/bed").length) {
    const to = of(actions, "base/bed", (p) => p.do === "switch" && IB.join.includes(String(p.to)));
    if (to.length && !IB.join.includes(night.sex?.act ?? "")) return pick(to)!;
    return lovingStrategy(actions, state, roll);
  }
  // sex with her during the shift, where a guest can be waved over
  const enc = bs(state).encounter;
  if (state.time.phase === "shift" && enc && state.where.husband !== enc.loc) { const m = toward(state, actions, enc.loc); if (m) return m; }
  return snoopStrategy(actions, state, roll);
};
const dares: Strategy = (actions, s, r) => {
  const d = of(actions, "base/dare"); if (d.length) return d.find((a) => a.payload?.why === "coin" && r() < 0.5) ?? d[Math.floor(r() * d.length)]!;
  if (s.time.phase === "shift" && s.where.husband !== s.where.wife) { const m = toward(s, actions, s.where.wife!); if (m) return m; }
  if (s.time.phase === "shift" && actions.some((a) => a.type === "base/wait")) return { type: "base/wait", payload: { minutes: 5 } };
  return ownerStrategy(actions, s, r);
};
const shop: Strategy = (actions, s, r) => {
  const t = of(actions, "base/shop-together"); if (t.length) return t[0]!;
  const give = of(actions, "base/give"); if (give.length && r() < 0.5) return give[0]!;
  const buy = of(actions, "base/buy", (p) => p.kind === "toy"); if (buy.length) return buy[0]!;
  if (s.time.phase === "prep" && s.where.husband !== "town.sexshop" && bs(s).day && bs(s).day!.left > 200) { const m = toward(s, actions, "town.sexshop"); if (m) return m; }
  return lovingStrategy(actions, s, r);
};
const bath: Strategy = (actions, s, r) => {
  const b = bs(s);
  const w = of(actions, "base/wash-together"); if (w.length) return w[0]!;
  const bd = of(actions, "base/bath-do"); if (bd.length) return bd[Math.floor(r() * bd.length)]!;
  if (s.time.phase === "prep" && b.day?.her?.task === "wash" && s.where.husband !== "home.bathroom") { const m = toward(s, actions, "home.bathroom"); if (m) return m; }
  const send = of(actions, "base/send-wash"); if (send.length && s.time.phase === "prep") return send[0]!;
  return lovingStrategy(actions, s, r);
};
/** Lets her lead in bed, takes whatever her night is, says yes to her sessions. */
const follower: Strategy = (actions, s, r) => {
  const n = bs(s).night;
  const ask = of(actions, "base/night-act"); if (ask.length && (n?.asks ?? 0) < 2) return n?.counter ? ask[0]! : ask.filter((a) => [...LEADS, "sex", "riding"].includes(String(a.payload?.act)))[Math.floor(r() * 99) % Math.max(1, ask.length)] ?? ask[0]!;
  const sex = n?.sex as { lead?: boolean } | undefined;
  if (sex) { const g = of(actions, "base/bed", (p) => p.do === "give_lead"); if (g.length && !sex.lead) return g[0]!; const k = of(actions, "base/bed", (p) => p.do === "follow"); if (sex.lead && k.length) return k[0]!; }
  const after = of(actions, "base/after"); if (after.length) return after[Math.floor(r() * after.length)]!;
  const cage = of(actions, "base/cage"); if (cage.length) return cage[0]!;
  return lovingStrategy(actions, s, r);
};
/** Finishes wherever the menu lets him, each place in turn; asks for anal. */
const finisher: Strategy = (actions, s, r) => {
  const fin = of(actions, "base/bed", (p) => p.do === "finish"); if (fin.length) return pick(fin)!;
  const sw = of(actions, "base/bed", (p) => p.do === "switch" && ["anal", "blowjob", "sex", "titfuck"].includes(String(p.to))); if (sw.length && r() < 0.2) return pick(sw)!;
  const ask = of(actions, "base/night-act", (p) => ["anal", "blowjob", "sex"].includes(String(p.act))); if (ask.length && (bs(s).night?.asks ?? 0) < 2) return pick(ask)!;
  return lovingStrategy(actions, s, r);
};
const BOTS: Record<string, Strategy> = {
  owner: ownerStrategy, away: awayStrategy, loving: lovingStrategy, snoop: snoopStrategy,
  curious: asker(IB.ask), femdom: asker(LEADS), quick: asker(["sex", "blowjob", "handjob", "riding"], quickBed),
  joiner, explorer, dares, shop, bath, follower, finisher,
};
const DOMME = { preset: "hungry", latents: ["cruel_streak"], traits: { confidence: 90, openness: 85, libido: 80, fidelity: 35 }, tastes: { rough: 85 } };
const PRESETS: Record<string, Record<string, unknown>> = { ...Object.fromEntries(content.presets.map((p) => [p.id, { preset: p.id }])), domme: DOMME };

// ---- run
type Hit = { n: number; strict: boolean; games: Set<string>; first: string };
const hits: Record<string, Record<string, Hit>> = {};
const notes: string[] = [];
const bots = Object.keys(BOTS).filter((b) => !ONLY_BOTS || ONLY_BOTS.includes(b));
const presets = Object.keys(PRESETS).filter((p) => !ONLY_PRESETS || ONLY_PRESETS.includes(p));
const total = bots.length * presets.length * MODES.length * Number(seeds);
let games = 0, moves = 0;
const t0 = Date.now();
let watched: string[] = [];
for (const bot of bots)
  for (const pid of presets)
    for (const mode of MODES)
      for (let seed = 1; seed <= Number(seeds); seed++) {
        let s: GameState = engine.init(seed * 7 + 3, { base: { ...PRESETS[pid]!, mode, ...(offIds.length && !SWITCH ? { kinks: offIds } : {}) } as never });
        if (!games) watched = OFF === "none" ? ALL_ITEMS : offItems(engine.dispatch(s, { type: "base/kinks", payload: { off: offIds } })).map((i) => i.id);
        let switched = !SWITCH;
        const id = `${bot}/${pid}/${mode}/${seed}`;
        let inBed = 0, today = 0, dayMoves = 0;
        let actions = engine.listActions(s);
        while (s.time.day <= Number(days)) {
          if (s.time.day !== today) [today, dayMoves] = [s.time.day, 0];
          if (!switched && s.time.day >= SWITCH) { s = engine.dispatch(s, { type: "base/kinks", payload: { off: offIds } }); switched = true; actions = engine.listActions(s); }
          if (++dayMoves > 20000) { notes.push(`${id}: day ${s.time.day} does not end`); break; }
          if (!actions.length) { notes.push(`${id}: no actions day ${s.time.day}`); break; }
          const bed = of(actions, "base/bed"); inBed = bed.length ? inBed + 1 : 0;
          const out = inBed > 40 ? (bed.find((a) => a.payload?.do === "finish") ?? bed.find((a) => a.payload?.do === "stop")) : undefined;
          let a: Action; try { a = out ?? BOTS[bot]!(actions, s, Math.random) ?? actions[0]!; } catch { a = actions[0]!; }
          const prev = s;
          try { s = engine.dispatch(s, a); } catch (e) { notes.push(`${id}: ${(e as Error).message.slice(0, 200)}`); break; }
          moves++;
          actions = engine.listActions(s);
          if (switched) for (const sig of signals(prev, s, actions))
            for (const item of watched) {
              const strict = STRICT[item]!.some((r) => r.test(sig));
              if (!strict && !(SEM[item] ?? []).some((r) => r.test(sig))) continue;
              // the menu repeats itself every move: one signal per menu entry, without the name of a guest
              const key = sig.startsWith("menu:") ? sig.replace(/"(patron|name)":("[^"]*"|\d+),?/g, "") : sig;
              const hh = ((hits[item] ??= {})[key] ??= { n: 0, strict, games: new Set(), first: `${id} day ${s.time.day}` });
              hh.n++; hh.games.add(id);
            }
        }
        games++;
        const line = `${OFF} ${games}/${total} games, ${((Date.now() - t0) / 60000).toFixed(1)} min`;
        process.stderr.write(`\r${line}   `);
        if (process.env.PROGRESS) writeFileSync(process.env.PROGRESS, line + "\n");
      }
process.stderr.write("\n");
const res = { off: OFF, offIds, days: +days, seeds: +seeds, modes: MODES, bots, presets, games, moves, minutes: +((Date.now() - t0) / 60000).toFixed(1), notes,
  hits: Object.fromEntries(Object.entries(hits).map(([item, m]) => [item, Object.fromEntries(Object.entries(m).sort((x, y) => y[1].n - x[1].n).map(([sig, v]) => [sig, { n: v.n, strict: v.strict, games: v.games.size, first: v.first }]))])) };
writeFileSync(outFile, JSON.stringify(res, null, 1));
console.log(`${OFF}: ${games} games, ${moves} moves, ${res.minutes} min -> ${outFile}`);
for (const [item, m] of Object.entries(res.hits)) { const e = Object.entries(m); console.log(`  ${item}: ${e.length} signals, strict ${e.filter(([, v]) => v.strict).length}`); }
