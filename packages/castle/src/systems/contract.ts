// The contract ("уговор"), D-10, K-0..K-22, G-2: the central thing they all fight over. Power (S-7) is read from it.
// There is always a way out (G-2): keep the term, buy a clause out with favor, her mercy, his "breather".
import type { Ctx, GameState, ModApi } from "@tc/core";
import { schedule } from "../clock";
import { clauseDef, CLAUSES, PRESETS, WISHES } from "../content/clauses";
import { clamp, cs, DAY, HERO, HEROINES, hourOf, type CastleState, type ClauseState, type HeroineId, type Line } from "../state";
import { report } from "./heroines";
import { blocked } from "./meta";
import { evLine, pickEvent } from "./events";
import { orgasm } from "./hero";

const active = (S: CastleState, c: ClauseState) => c.until === 0 || c.until > S.now;
/** 08.12 (Alexey 01:17: "handjob, blowjob, sex, cunnilingus... having to write them in sounds like nonsense"): the basic acts need no clause - with anyone, from the first day */
export const BASIC_CLAUSES = new Set(["kiss", "hands", "oral_him", "oral_her", "vaginal", "titfuck", "thighs", "sixty_nine"]);
export const has = (S: CastleState, her: HeroineId, id: string) => !blocked(S, id) && (BASIC_CLAUSES.has(id) ? !S.contract.refuse?.some((r) => r.her === her && r.id === id) : S.contract.clauses.some((c) => c.her === her && c.id === id && active(S, c)));
/** 08.12: which basic act a heroine may strike out for herself once her power over him is high (Isolde - hands, Marta - kisses). */
export const REFUSES: Partial<Record<HeroineId, string>> = { isolde: "hands", marta: "kiss" };
/** A rule binds him while someone holds it and he has not called a breather. Returns who holds it. */
export const ruleHolder = (S: CastleState, id: string): HeroineId | null => (S.contract.breatherUntil > S.now || blocked(S, id) || (id === "cage" && (S.effects.unlocked ?? 0) > S.now) ? null : S.contract.clauses.find((c) => c.id === id && active(S, c))?.her ?? null);
export const powerOf = (S: CastleState, her: HeroineId) =>
  clamp(Math.round(S.contract.clauses.filter((c) => c.her === her && active(S, c)).reduce((a, c) => a + clauseDef(c.id).w, 0) * 1.6 + ({ asks: 0, free: 6, any: 14 })[S.contract.access[her]] + S.contract.nights[her] * 3 + S.her[her].sway), 0, 100);
export const strikeCost = (id: string) => Math.max(4, clauseDef(id).w * 4);
// 06.12 (Alexey): only what is to HIS advantage costs favor (his own rights, like taking her where he finds her); whatever gives her power over him she writes in gladly, at any time, for nothing
export const askCost = (id: string) => (clauseDef(id).w < 0 ? 30 : 0);

/** 07.12 (A1): "ask first" - the one who holds it may give him leave for the rest of the day; then the others may let him come too. */
export const permitOK = (S: CastleState) => S.flags.permitDay === Math.floor(S.now / DAY);
/** castle-143 (playtest 142 #79 "Marta's permission will break every scene with the others"): with another she lets it pass while she is not cross with him - the rule bites in her own scenes, when she is angry, and while he is punished */
export const permitOthers = (S: CastleState, holder: string) => permitOK(S) || (S.her[holder as "marta"].mood >= 0 && !S.flags.punishing && !S.flags[`punish_${holder}`]);

/** K-4: the next thing she will try to get written in, or null when her list is done. */
export function nextWish(S: CastleState, her: HeroineId): string | null {
  // castle-129 (playtest 128 #4 "why do they push feet so hard - I don't like feet at all"): feet and what needs them are never asked for; only written by his own hand
  return WISHES[her].find((id) => id !== "feet" && !BASIC_CLAUSES.has(id) /* castle-161 (playtest 160 #99 #100 "she struck kisses out herself and writes them back", "again she wants to write kisses"): a basic act she refused is not asked back */ && !(clauseDef(id).needs ?? []).includes("feet") && !blocked(S, id) && !has(S, her, id) && (clauseDef(id).needs ?? []).every((n) => has(S, her, n)) && (clauseDef(id).kind === "act" || !S.contract.clauses.some((c) => c.id === id && active(S, c)))) ?? null;
}

export function write(ctx: Ctx, her: HeroineId, id: string, how: "edge" | "act" | "punish" | "favor" | "council", days = 0): void {
  const S = cs(ctx.state);
  if (has(S, her, id)) return;
  if (BASIC_CLAUSES.has(id)) { S.contract.refuse = (S.contract.refuse ?? []).filter((r) => !(r.her === her && r.id === id)); return; } // castle-161: a basic act is given back by lifting her refusal, not by a new line
  const until = days ? S.now + days * DAY : 0;
  S.contract.clauses.push({ id, her, mode: how === "punish" ? "punish" : "always", since: S.now, until });
  S.contract.notes.push({ at: S.now, key: `note.${how}`, params: { name: `name.${her}`, clause: `clause.${id}`, days } });
  if (until) schedule(ctx, until, "clause:end", her, { clause: id });
}

export function strike(ctx: Ctx, her: HeroineId, id: string, how: "favor" | "mercy" | "term"): void {
  const S = cs(ctx.state);
  // what depends on it goes with it (K-7)
  const gone = new Set([id]);
  for (let grew = true; grew; ) {
    grew = false;
    for (const c of S.contract.clauses) if (c.her === her && !gone.has(c.id) && (clauseDef(c.id).needs ?? []).some((n) => gone.has(n))) (gone.add(c.id), (grew = true));
  }
  S.contract.clauses = S.contract.clauses.filter((c) => !(c.her === her && gone.has(c.id)));
  for (const g of gone) S.contract.struck.push({ id: g, her, at: S.now });
  S.contract.notes.push({ at: S.now, key: `note.struck.${how}`, params: { name: `name.${her}`, clause: `clause.${id}` } });
}

export function registerContract(api: ModApi): void {
  api.events.on("game:init", (ctx, e) => {
    const S = cs(ctx.state);
    const preset = PRESETS[String((e.payload?.setup as { contract?: string } | undefined)?.contract ?? "living")] ?? PRESETS.living!;
    S.contract.access = { ...preset.access };
    S.contract.nights = { ...preset.nights };
    for (const her of HEROINES) for (const id of [...preset.all, ...(preset.clauses[her] ?? [])]) S.contract.clauses.push({ id, her, mode: "always", since: S.now, until: 0 });
    S.contract.notes.push({ at: S.now, key: "note.signed" });
    for (const her of HEROINES) S.her[her].power = powerOf(S, her);
  }, 10);

  // K-22: a term kept to the end - the clause is gone, she is pleased, he has earned a scene of his choice
  api.events.on("castle:due:clause:end", (ctx, e) => {
    const S = cs(ctx.state);
    const her = e.payload!.who as HeroineId, id = e.payload!.clause as string;
    if (!S.contract.clauses.some((c) => c.her === her && c.id === id)) return; // bought out earlier
    strike(ctx, her, id, "term");
    S.her[her].favor = clamp(S.her[her].favor + 6, -100, 100); // balance 05.12: was 10
    S.contract.rewards += 1;
    S.missed.push({ key: "contract.term.kept", params: { name: `name.${her}`, clause: `clause.${id}` } });
    S.flags.notice = 1;
  });

  // K-22: a term of abstinence kept to the end
  api.events.on("castle:due:term:end", (ctx) => {
    const S = cs(ctx.state), t = S.contract.term;
    if (!t) return;
    S.contract.term = null;
    S.her[t.by].favor = clamp(S.her[t.by].favor + 10, -100, 100);
    S.her[t.by].mood = clamp(S.her[t.by].mood + 10, -100, 100);
    S.contract.rewards += 1;
    S.missed.push({ key: "rule.term.kept", params: { name: `name.${t.by}` } });
    // H-18, L-5: Marta's hidden side - after he has kept her terms twice, it is she who cannot hold any longer
    if (t.by === "marta" && (S.flags.martaKept = (S.flags.martaKept ?? 0) + 1) >= 2 && S.firsts.marta_breaks === undefined && S.her.marta.intent === "none") {
      S.flags.marta_break = 1;
      S.her.marta.intent = "coming";
      S.her.marta.doing = "coming";
      schedule(ctx, S.now + 30, "approach", "marta");
    }
    const ev = pickEvent(ctx, "reward", t.by);
    if (ev) S.missed.push(evLine(ev, t.by)), ev.cum && S.missed.push(...orgasm(ctx, "her"));
    S.flags.notice = 1;
  });

  // K-22 "mercy": in a good mood she lets a rule go by herself
  api.events.on("castle:hour", (ctx) => {
    const S = cs(ctx.state);
    if (hourOf(S.now) !== 21) return;
    for (const her of HEROINES) {
      const rule = S.contract.clauses.find((c) => c.her === her && clauseDef(c.id).kind === "rule" && !GENTLE.has(c.id) && active(S, c) && S.now - c.since > 3 * DAY);
      if (rule && S.her[her].mood >= 30 && ctx.rng.chance(0.25)) {
        strike(ctx, her, rule.id, "mercy");
        S.missed.push({ key: "contract.mercy", params: { name: `name.${her}`, clause: `clause.${rule.id}` } });
        S.flags.notice = 1;
      }
    }
  }, 0, "mercy");

  const free = (state: GameState) => !cs(state).prompt && !cs(state).hero.task && !cs(state).scene;
  api.actions.register({
    id: "castle/strike",
    labelKey: "act.strike",
    describe: (a) => ({ key: "act.strike", params: { name: `name.${a.payload!.her}`, clause: `clause.${a.payload!.clause}`, cost: strikeCost(a.payload!.clause as string) } }),
    enumerate(state) {
      const S = cs(state);
      if (!free(state)) return [];
      return S.contract.clauses.filter((c) => active(S, c) && clauseDef(c.id).w > 0 && S.her[c.her].favor >= strikeCost(c.id)).map((c) => ({ type: "castle/strike", payload: { her: c.her, clause: c.id } }));
    },
    apply(ctx, action) {
      const S = cs(ctx.state);
      const her = action.payload!.her as HeroineId, id = action.payload!.clause as string;
      S.her[her].favor -= strikeCost(id);
      strike(ctx, her, id, "favor");
      report(ctx, [{ key: "contract.struck", params: { name: `name.${her}`, clause: `clause.${id}` } }]);
    },
  });
  api.actions.register({
    id: "castle/ask",
    labelKey: "act.ask",
    describe: (a) => ({ key: askCost(a.payload!.clause as string) ? "act.ask" : "act.ask.free", params: { name: `name.${a.payload!.her}`, clause: `clause.${a.payload!.clause}`, cost: askCost(a.payload!.clause as string) } }),
    enumerate(state) {
      const S = cs(state);
      if (!free(state)) return [];
      return HEROINES.flatMap((her) => CLAUSES.filter((c) => !blocked(S, c.id) && !has(S, her, c.id) && (c.kind === "act" || !S.contract.clauses.some((x) => x.id === c.id && active(S, x))) && (c.needs ?? []).every((n) => has(S, her, n)) && S.her[her].favor >= askCost(c.id)).map((c) => ({ type: "castle/ask", payload: { her, clause: c.id } })));
    },
    apply(ctx, action) {
      const S = cs(ctx.state);
      const her = action.payload!.her as HeroineId, id = action.payload!.clause as string;
      S.her[her].favor -= askCost(id);
      write(ctx, her, id, "favor");
      report(ctx, [{ key: "contract.asked", params: { name: `name.${her}`, clause: `clause.${id}` } }]);
    },
  });
  // 07.12 (A1 #80 "how do I even ask for permission?"): with "ask first" written in, he asks the one who holds it - for the rest of the day
  api.actions.register({
    id: "castle/permit",
    labelKey: "act.permit",
    describe: (a) => ({ key: "act.permit", params: { name: `name.${a.payload!.her}` } }),
    enumerate(state) {
      const S = cs(state), h = ruleHolder(S, "ask_to_cum"), day = Math.floor(S.now / DAY);
      if (!free(state) || S.hero.bound || !h || permitOK(S) || S.flags.permitAsked === day || state.where[h] !== state.where[HERO] || S.her[h].doing === "sleep") return [];
      return [{ type: "castle/permit", payload: { her: h } }];
    },
    apply(ctx, a) {
      const S = cs(ctx.state), her = a.payload!.her as HeroineId, h = S.her[her], day = Math.floor(S.now / DAY);
      S.flags.permitAsked = day;
      const yes = ctx.rng.chance(clamp(0.35 + h.mood / 100 + h.favor / 200 - h.power / 300 + S.hero.daysDry * 0.08, 0.1, 0.9));
      if (yes) (S.flags.permitDay = day), (h.favor = clamp(h.favor - 2, -100, 100));
      else h.desire = clamp(h.desire + 5, 0, 100);
      report(ctx, [{ key: `permit.${yes ? "yes" : "no"}.${her}.${ctx.rng.int(1, 3)}`, params: { name: `name.${her}` } }]);
    },
  });
  api.actions.register({
    id: "castle/breather",
    labelKey: "act.breather",
    enumerate: (state) => (free(state) && cs(state).now >= cs(state).contract.breatherNext && cs(state).contract.clauses.some((c) => clauseDef(c.id).kind === "rule") ? [{ type: "castle/breather" }] : []),
    apply(ctx) {
      const S = cs(ctx.state);
      S.contract.breatherUntil = S.now + DAY;
      S.contract.breatherNext = S.now + 7 * DAY;
      S.contract.notes.push({ at: S.now, key: "note.breather" });
      report(ctx, [{ key: "contract.breather" }]);
    },
  });

  api.invariants.add("contract", (s) => {
    const S = cs(s);
    if (S.contract.term && !S.agenda.some((a) => a.type === "term:end")) return "a term of abstinence has no end on the agenda";
    for (const c of S.contract.clauses) {
      if (!CLAUSES.some((d) => d.id === c.id)) return `unknown clause ${c.id}`;
      if (c.until && c.until > S.now && !S.agenda.some((a) => a.type === "clause:end" && a.who === c.her && a.data?.clause === c.id)) return `clause ${c.id} of ${c.her} has a term but no end on the agenda`;
    }
    return null;
  });
}

/** 07.12 (#41 "in a good mood Veda struck out 'sleep in her rooms' - a harmless thing"): her mercy lets go of what weighs on him, not of what is simply nice for both. */
const GENTLE = new Set(["sleep_hers", "names", "serve", "isolde_evening"]);

/** 07.12 (A1 #78 "not visible what runs, how long is left, what happens if I slip"): the rules he lives by right now, each with what it asks and what follows. */
export function rulesView(S: CastleState): Line[] {
  const out: Line[] = [], left = (until: number) => { const m = Math.max(0, until - S.now); return m >= 1440 ? `${Math.floor(m / 1440)} дн. ${Math.floor((m % 1440) / 60)} ч` : `${Math.floor(m / 60)} ч ${m % 60} мин`; };
  if (S.contract.breatherUntil > S.now) return [{ key: "rules.breather", params: { left: left(S.contract.breatherUntil) } }];
  const t = S.contract.term;
  if (t && t.until > S.now) out.push({ key: "rules.term", params: { holder: `name.${t.by}`, left: left(t.until) } });
  const ask = ruleHolder(S, "ask_to_cum");
  if (ask) out.push({ key: permitOK(S) ? "rules.ask.ok" : "rules.ask", params: { holder: `name.${ask}` } });
  const ao = ruleHolder(S, "anal_only");
  if (ao) out.push({ key: "rules.anal_only", params: { holder: `name.${ao}` } });
  const cage = ruleHolder(S, "cage");
  if (cage) out.push({ key: "rules.cage", params: { holder: `name.${S.key ?? cage}` } });
  const nt = ruleHolder(S, "no_touch");
  if (nt) out.push({ key: "rules.no_touch", params: { holder: `name.${nt}` } });
  if ((S.effects.seal ?? 0) > S.now) out.push({ key: "rules.seal", params: { left: left(S.effects.seal!) } });
  if ((S.effects.seal_zone ?? 0) > S.now) out.push({ key: "rules.seal_zone", params: { left: left(S.effects.seal_zone!) } });
  const pun = ruleHolder(S, "punish");
  if (pun) out.push({ key: "rules.punish", params: { holder: `name.${pun}` } });
  if (S.contract.rewards > 0) out.push({ key: "rules.rewards", params: { n: S.contract.rewards } });
  return out;
}

/** After every move: power is whatever the contract says now. */
export function settleContract(ctx: Ctx): void {
  const S = cs(ctx.state);
  S.contract.clauses = S.contract.clauses.filter((c) => active(S, c) || S.agenda.some((a) => a.type === "clause:end" && a.who === c.her && a.data?.clause === c.id));
  for (const her of HEROINES) S.her[her].power = powerOf(S, her);
}

/** Sheet row 40: when he slips (a broken term, touched himself, came without asking), the one who holds "punish" names the punishment - she comes for him within the hour or two. */
export function slip(ctx: Ctx, lines?: Line[]): void {
  const S = cs(ctx.state), holder = ruleHolder(S, "punish");
  if (!holder || S.flags[`punish_${holder}`] || S.flags.punishDay === Math.floor(S.now / DAY)) return; // one punishment a day is enough
  S.flags.punishDay = Math.floor(S.now / DAY);
  const h = S.her[holder];
  S.flags[`punish_${holder}`] = 1;
  (lines ?? S.missed).push({ key: "punish.called", params: { name: `name.${holder}` } });
  if (h.intent !== "none") return; // she is already on her way; the punishment waits for her next scene with him
  h.intent = "coming";
  h.doing = "coming";
  schedule(ctx, S.now + ctx.rng.int(30, 100), "approach", holder);
}

/** castle-136 (Alexey 11.12 "a progression: from the heroines' power, from what people saw, from the lines of the Contract"): how openly the Contract is lived, 0 secret .. 4 in the open. */
/** castle-142 (Alexey 11.12 after playtest 139: "it opened when the run had only begun - slower, more lines per step; where I am now is level 2, suspicions"):
 * the lines alone give at most suspicions (1 at 18 lines, 2 at 32); the open life needs people who saw it - 3 with 4 sightings, 4 with 10 sightings and 45 lines. */
export const openLevel = (S: CastleState): number => {
  const n = S.contract.clauses.length, seen = S.flags.seen ?? 0;
  const lines = n >= 32 ? 2 : n >= 18 ? 1 : 0;
  return lines < 2 ? lines : seen >= 10 && n >= 45 ? 4 : seen >= 4 ? 3 : 2;
};
