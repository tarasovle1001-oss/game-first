// R-5, S-4, S-5, T-5, B-23: heroines live by a schedule, leave for short errands, want him more with every hour
// and at hour marks decide whether to come. What happens when she finds him busy is a matter of her character.
import type { Ctx, ModApi } from "@tc/core";
import { advance, schedule } from "../clock";
import { HEROINE_DEFS, slotAt } from "../content/heroines";
import { clamp, cs, DAY, HERO, HEROINES, hourOf, type HeroineId, type Line } from "../state";
import { END_ACT } from "../content/clauses";
import { has, nextWish, ruleHolder, write } from "./contract";
import { heroBusy, orgasm } from "./hero";

const place = (ctx: Ctx, who: HeroineId) => {
  const S = cs(ctx.state), def = HEROINE_DEFS[who], h = S.her[who];
  if (h.awayUntil > S.now || h.intent === "coming" || h.intent === "waiting") return;
  const slot = slotAt(def, hourOf(S.now));
  let room = slot.room;
  // the maid works in different rooms and more often where the master is
  if (who === "lissa" && slot.doing === "cleaning" && ctx.rng.chance(0.35)) room = ctx.state.where[HERO]!;
  ctx.state.where[who] = room;
  h.doing = slot.doing;
};

export function registerHeroines(api: ModApi): void {
  api.events.on("castle:hour", (ctx) => {
    const S = cs(ctx.state);
    const hour = hourOf(S.now);
    for (const who of HEROINES) {
      const def = HEROINE_DEFS[who], h = S.her[who];
      h.mood -= Math.sign(h.mood) * Math.min(Math.abs(h.mood), 1); // S-5: fades in a day or two
      place(ctx, who);
      const asleep = h.doing === "sleep";
      h.desire = clamp(h.desire + def.desireRate * (asleep ? 0.3 : 1) + (ctx.state.where[who] === ctx.state.where[HERO] ? 2 : 0), 0, 100);
      if (asleep || h.awayUntil > S.now || h.intent !== "none") continue;
      if (hour >= 8 && hour < 20 && ctx.rng.chance(def.errand)) {
        h.awayUntil = S.now + ctx.rng.int(10, 40);
        h.doing = "errand";
        if (ctx.rng.chance(0.3)) ctx.state.where[who] = "village";
        schedule(ctx, h.awayUntil, "back", who);
        continue;
      }
      const someoneComing = HEROINES.some((x) => S.her[x].intent === "coming");
      if (h.desire >= def.threshold && !someoneComing && !S.hero.asleep && !S.hero.task?.away && ctx.rng.chance((h.desire - def.threshold + 10) / 60)) {
        h.intent = "coming";
        h.doing = "coming";
        schedule(ctx, S.now + ctx.rng.int(3, 25), "approach", who);
      }
    }
  });

  api.events.on("castle:due:back", (ctx, e) => {
    const who = e.payload!.who as HeroineId;
    cs(ctx.state).her[who].awayUntil = 0;
    place(ctx, who);
  });

  api.events.on("castle:due:approach", (ctx, e) => {
    const S = cs(ctx.state);
    const who = e.payload!.who as HeroineId, def = HEROINE_DEFS[who], h = S.her[who];
    const giveUp = (line: string) => {
      h.intent = "none";
      h.remembered += 1;
      S.missed.push({ key: line });
      place(ctx, who);
    };
    if (S.hero.asleep || S.hero.task?.away) return giveUp(`missed.${who}.absent`);
    if (S.prompt) return void schedule(ctx, S.now + 10, "approach", who);
    ctx.state.where[who] = ctx.state.where[HERO]!;
    h.doing = "withHim";
    if (!heroBusy(ctx.state)) return void (S.prompt = { kind: "approach", who, during: null });
    // B-23: he is busy - her character decides
    if (S.flags.inScene === 1) return void schedule(ctx, S.now + 10, "approach", who); // walking into a running scene comes with the scene mode (B-24)
    // "о доступе": with plain access she never breaks into his work and waits for him to finish
    const mayInterrupt = S.contract.access[who] !== "asks";
    if (mayInterrupt && (h.intent === "evening" || def.whenBusy === "enter" || hourOf(S.now) >= 20)) return void (S.prompt = { kind: "approach", who, during: S.hero.task?.id ?? null });
    S.missed.push({ key: `missed.${who}.busy` });
    if (def.whenBusy === "after" || def.whenBusy === "enter" || h.intent === "evening" || hourOf(S.now) >= 20) return void (h.intent = "waiting"); // stays near and comes up the moment he is done
    // Marta checks in the evening, Isolde remembers and sends for him in the evening; then they do not ask whether he is busy
    if (def.whenBusy === "remember") h.mood = clamp(h.mood - 5, -100, 100);
    h.remembered += 1;
    h.intent = "evening";
    const evening = Math.floor(S.now / DAY) * DAY + 20 * 60 + 30;
    schedule(ctx, evening, "approach", who);
    place(ctx, who);
  });

  const ANSWERS = ["yield", "later", "refuse"] as const;
  api.actions.register({
    id: "castle/answer",
    labelKey: "act.answer",
    describe: (a) => ({ key: `act.answer.${a.payload!.how}` }),
    enumerate(state) {
      const S = cs(state);
      if (S.prompt?.kind !== "approach") return [];
      const p = S.prompt;
      // "later" means "come in the evening": it is not offered in the evening or to someone who already waited for it
      const canLater = hourOf(S.now) < 20 && S.her[p.who].intent !== "evening";
      return ANSWERS.filter((how) => how !== "later" || canLater).map((how) => ({ type: "castle/answer", payload: { how } }));
    },
    apply(ctx, action) {
      const S = cs(ctx.state);
      const p = S.prompt as { kind: "approach"; who: HeroineId; during: string | null };
      const who = p.who, h = S.her[who], how = action.payload!.how as (typeof ANSWERS)[number];
      S.prompt = null;
      const lines: Line[] = [];
      if (how === "later") {
        h.intent = "evening";
        h.mood = clamp(h.mood - 3, -100, 100);
        schedule(ctx, Math.floor(S.now / DAY) * DAY + 21 * 60, "approach", who);
        lines.push({ key: `visit.${who}.later` });
        place(ctx, who);
      } else if (how === "refuse" && !ctx.rng.chance(ruleHolder(S, "no_refuse") === who ? 1 : clamp((h.power - 40) / 100 + (S.contract.access[who] === "any" ? 0.4 : 0), 0, 0.8))) {
        // K-21: his "no" stands unless her power, her access or a clause lets her ignore it
        h.intent = "none";
        h.mood = clamp(h.mood - 10, -100, 100);
        h.sway = clamp(h.sway - 1, -15, 15);
        h.desire = clamp(h.desire - 15, 0, 100);
        h.remembered += 1;
        lines.push({ key: `visit.${who}.refused` });
        place(ctx, who);
      } else {
        if (how === "refuse") lines.push({ key: `visit.${who}.ignored` });
        if (how === "yield") h.favor = clamp(h.favor + 1, -100, 100); // S-6: a request he granted
        lines.push(...encounter(ctx, who, how === "yield"));
      }
      report(ctx, lines);
    },
  });

  // K-5, B-17: his answer to her proposal to write something into the contract
  api.actions.register({
    id: "castle/offer",
    labelKey: "act.offer",
    describe: (a) => ({ key: `act.offer.${a.payload!.how}` }),
    enumerate: (state) => (cs(state).prompt?.kind === "offer" ? ["sign", "decline"].map((how) => ({ type: "castle/offer", payload: { how } })) : []),
    apply(ctx, action) {
      const S = cs(ctx.state);
      const p = S.prompt as { kind: "offer"; who: HeroineId; clause: string; why: "edge" | "act"; end?: "tease" | "ruined" | "full" | "serve" };
      const h = S.her[p.who], sign = action.payload!.how === "sign";
      S.prompt = null;
      const lines: Line[] = [];
      if (sign) {
        write(ctx, p.who, p.clause, p.why);
        h.favor = clamp(h.favor + 5, -100, 100);
        lines.push({ key: "offer.signed", params: { name: `name.${p.who}`, clause: `clause.${p.clause}` } });
      } else {
        h.mood = clamp(h.mood - 2, -100, 100);
        lines.push({ key: `offer.declined.${p.why}`, params: { name: `name.${p.who}` } });
      }
      if (p.why === "act") lines.push(...encounter(ctx, p.who, true, sign ? p.end : "tease", true));
      else if (sign) lines.push(...orgasm(ctx, "her"));
      report(ctx, lines);
    },
  });

  api.events.on("castle:midnight", (ctx) => {
    // an evening that never came (he slept through it) must not hang forever
    const S = cs(ctx.state);
    for (const who of HEROINES) if (S.her[who].intent === "evening" && !S.agenda.some((a) => a.type === "approach" && a.who === who)) S.her[who].intent = "none";
  });
}

/** B-23: he has just become free - whoever waited by the door comes up at once. */
export function whenFree(ctx: Ctx): void {
  const S = cs(ctx.state);
  for (const who of HEROINES) {
    if (S.her[who].intent !== "waiting") continue;
    S.her[who].intent = "coming";
    if (S.prompt) schedule(ctx, S.now + 5, "approach", who);
    else S.prompt = { kind: "approach", who, during: null };
  }
}

/** Shows what happened and waits for the player (T-4). Lines missed while he was busy go along (B-23). */
export function report(ctx: Ctx, lines: Line[]): void {
  const S = cs(ctx.state);
  S.flags.notice = 0;
  // a question is already up: these lines wait for the next report
  if (S.prompt) return void S.missed.push(...lines);
  const all = [...lines, ...S.missed];
  S.missed = [];
  for (const l of all) ctx.log(l.key, l.params);
  if (all.length) S.prompt = { kind: "report", lines: all };
}

/**
 * STUB until the scene mode (step 3 of the plan): her visit is settled in one go by her usual way of ending things,
 * but already by the contract: what is not written in she first offers to write in (B-17), and the rules he lives by are kept (or broken).
 * The world goes on meanwhile (B-23); the minutes are real.
 */
export function encounter(ctx: Ctx, who: HeroineId, willing: boolean, forced?: "tease" | "ruined" | "full" | "serve", checked = false): Line[] {
  const S = cs(ctx.state), def = HEROINE_DEFS[who], h = S.her[who], hero = S.hero;
  let end = forced ?? ctx.rng.weighted((Object.keys(def.ends) as (keyof typeof def.ends)[]).map((item) => ({ item, weight: def.ends[item] })));
  const act = END_ACT[who][end === "ruined" ? "tease" : end];
  if (!checked && !has(S, who, act)) {
    // not in the contract: she proposes to write it in; the visit goes on after his answer
    S.prompt = { kind: "offer", who, clause: act, why: "act", end };
    return [];
  }
  const minutes = ctx.rng.int(15, 45);
  S.flags.inScene = 1;
  advance(ctx, minutes, false);
  S.flags.inScene = 0;
  const lines: Line[] = [];
  if (end === "full") {
    const cage = ruleHolder(S, "cage"), ask = ruleHolder(S, "ask_to_cum");
    if (cage && cage !== who && !(who === "veda" && has(S, who, "fingers_in"))) (end = "tease"), lines.push({ key: "rule.cage.blocked", params: { name: `name.${who}`, holder: `name.${cage}` } });
    else if (ask && ask !== who) {
      if (who === "ingrid") (S.her[ask].mood = clamp(S.her[ask].mood - 8, -100, 100)), S.missed.push({ key: "rule.ask.broken", params: { name: `name.${who}`, holder: `name.${ask}` } }); // H-04: she spoils Marta's tasks on purpose
      else (end = "tease"), lines.push({ key: "rule.ask.blocked", params: { name: `name.${who}`, holder: `name.${ask}` } });
    }
  }
  lines.unshift({ key: `visit.${who}.${end}`, params: { minutes } });
  if (end === "tease") hero.arousal += 25 * hero.sens.penis;
  else if (end === "ruined") hero.arousal = hero.arousal / 2;
  else if (end === "full") lines.push(...orgasm(ctx, "her"));
  else hero.arousal += 15;
  h.desire = clamp(h.desire - 60, 0, 100);
  h.mood = clamp(h.mood + (willing ? 8 : 3) + (end === "serve" ? 6 : 0), -100, 100);
  h.sway = clamp(h.sway + (willing ? 1 : 2), -15, 15);
  h.intent = "none";
  // K-5: he is on the edge - the best moment to get something written in
  const wish = nextWish(S, who);
  if (end === "tease" && wish && hero.arousal >= 45 && ctx.rng.chance(0.6)) S.pendingOffer = { who, clause: wish };
  place(ctx, who);
  return lines;
}
