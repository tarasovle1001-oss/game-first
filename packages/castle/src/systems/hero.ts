import { hasPic } from "../view";
import { ru as castleRu } from "../locale/ru";
// S-1, S-2, S-8, S-11, A-2, A-3, A-7: the lord himself - arousal, days without release, his own work, sleep, moving around.
import { ru } from "../locale/ru";
import type { Action, Ctx, GameState, ModApi } from "@tc/core";
import { advance, cancel } from "../clock";
import { neighbours, ROOMS } from "../content/rooms";
import { HEROINE_DEFS } from "../content/heroines";
import { TASKS } from "../content/tasks";
import { clamp, cs, DAY, HERO, HEROINES, hourOf, minuteOf, rival, STRETCH_CM, type Line, cmStr, setMoment , type HeroineId } from "../state";
import { has, nextWish, openLevel, ruleHolder, slip, write } from "./contract";
import { startScene } from "./scene";
import { walkedIn } from "./side";
import { taskAftermath, taskPester } from "./duties";
import { tonight } from "./council";
import { evLine, pickEvent } from "./events";
import { earn } from "./economy";
import { joinCaught, report, whenFree } from "./heroines";
import { vary, voice } from "./voice";
import { closedBy } from "./weather";
import { findComponent, fx, spillOk, toyMax } from "./alchemy";
import { stat, yesterday } from "./life";

const hhmm = (now: number) => `${String(Math.floor((now % DAY) / 60)).padStart(2, "0")}:${String(now % 60).padStart(2, "0")}`;
export const heroBusy = (state: GameState) => !!cs(state).hero.task || cs(state).flags.inScene === 1 || cs(state).flags.activity === 1; // 07.12 (#67): and a short thing of his own
/** Only a plain turn of the player: nothing is asked, he is not in the middle of a task. */
const free = (state: GameState) => !cs(state).prompt && !cs(state).hero.task && !cs(state).scene && !cs(state).hero.bound;

/** Steps between two rooms along the links. */
export function steps(from: string, to: string): number {
  const seen = new Map([[from, 0]]);
  const queue = [from];
  while (queue.length) {
    const at = queue.shift()!;
    if (at === to) return seen.get(at)!;
    for (const next of ROOMS.find((r) => r.id === at)!.links) if (!seen.has(next)) (seen.set(next, seen.get(at)! + 1), queue.push(next));
  }
  return 99;
}

/** S-1, S-2: a full orgasm drops arousal to zero and restarts the count of days. */
/** castle-130 (Alexey 10.12: "she came on to him in the corridor while he was on the brim - and he came in his breeches, from a kiss and the like"):
 * on the brim, her touch through his clothes is enough. Her answer by who she is; the frame is hers (<her>_cum_pants), until it exists - her move. Returns the lines if it happened (the caller shows them). */
/** castle-130 (Alexey 10.12: "someone angry, someone surprised, someone disappointed, someone glad - by mood and character"): how she takes it when he comes too soon. */
export function reactKind(ctx: Ctx, who: HeroineId): "angry" | "surprised" | "disappointed" | "glad" | "tender" {
  const h = cs(ctx.state).her[who];
  if (h.mood <= -8) return "angry";
  const by: Record<HeroineId, () => "angry" | "surprised" | "disappointed" | "glad" | "tender"> = {
    marta: () => (h.desire >= 60 ? "disappointed" : ctx.rng.chance(0.5) ? "surprised" : "glad"), // she wanted it to last - or quietly counts it a win
    ingrid: () => (h.desire >= 80 && ctx.rng.chance(0.5) ? "disappointed" : "glad"), // she won; unless she was not done herself
    lissa: () => (h.power >= 30 || ctx.rng.chance(0.5) ? "glad" : "surprised"), // proud of herself, or caught off guard
    isolde: () => (h.mood < 0 ? "angry" : h.favor >= 10 && ctx.rng.chance(0.5) ? "glad" : "disappointed"), // control, or a lack of it
    veda: () => (ctx.rng.chance(0.75) ? "tender" : "surprised"),
  };
  return by[who]();
}
const reactLine = (ctx: Ctx, who: HeroineId): Line => { const k = reactKind(ctx, who), own = `react.cum.${k}.${who}.1`; return { key: vary(ctx, own in castleRu ? own : `react.cum.${k}.1`), params: { name: `name.${who}` } }; };
export { reactLine };

export function cameInPants(ctx: Ctx, who: HeroineId, from: string): Line[] | null {
  const S = cs(ctx.state), hero = S.hero;
  if (hero.arousal < 90 || ruleHolder(S, "cage") || S.scene || hero.asleep || !spillOk(S, who)) return null;
  if (!ctx.rng.chance(Math.min(0.75, (hero.arousal - 88) * 0.05 + hero.daysDry * 0.06))) return null;
  S.flags.cumBy = HEROINES.indexOf(who) + 1;
  const lines: Line[] = [{ key: vary(ctx, `pants.${from}.1` in castleRu ? `pants.${from}.1` : "pants.1"), params: { name: `name.${who}` } }, ...orgasm(ctx, "handsfree").filter((l) => !l.key.startsWith("orgasm.handsfree")), reactLine(ctx, who)];
  S.flags.cumBy = 0;
  S.her[who].desire = clamp(S.her[who].desire + (who === "isolde" ? -10 : 5), 0, 100);
  setMoment(S, [who], "cum_pants", 20);
  stat(ctx, "pants");
  return lines;
}

export function orgasm(ctx: Ctx, how: "her" | "self" | "handsfree"): Line[] {
  const hero = cs(ctx.state).hero;
  const days = hero.daysDry;
  hero.arousal = 0;
  hero.daysDry = 0;
  cs(ctx.state).flags.lastCum = cs(ctx.state).now;
  const S = cs(ctx.state), term = S.contract.term;
  const by = S.flags.cumBy ? HEROINES[S.flags.cumBy - 1] : null;
  S.flags.cumBy = 0;
  if (term && term.until > S.now && S.contract.breatherUntil <= S.now && by && by !== term.by) {
    // 07.12 (A1 #78 "and if they come on to me themselves - what is my fault?"): another made him come - the term stands, and the holder takes it up with her
    S.her[term.by].mood = clamp(S.her[term.by].mood - 4, -100, 100);
    S.missed.push({ key: "rule.term.her", params: { name: `name.${by}`, holder: `name.${term.by}` } }, rival(S, by, term.by, "rule"));
  } else if (term && term.until > S.now && S.contract.breatherUntil <= S.now) {
    // the term is broken: no reward, and she is cross
    S.contract.term = null;
    cancel(ctx, (type) => type === "term:end");
    S.her[term.by].mood = clamp(S.her[term.by].mood - 12, -100, 100);
    S.missed.push({ key: "rule.term.broken", params: { name: `name.${term.by}` } });
    slip(ctx);
  }
  hero.sens.penis = clamp(hero.sens.penis - 0.3, 0.2, 2); // S-11: the second time in a row gives less
  return [{ key: days >= 3 ? `orgasm.${how}.long` : how === "her" ? vary(ctx, "orgasm.her") : `orgasm.${how}`, params: { days } }];
}

/** Sheet rows 67-73: what a night next to her brings. Returns the lines for the morning. */
function nightWith(ctx: Ctx, her: "marta" | "ingrid" | "lissa" | "isolde" | "veda" | null): Line[] {
  if (!her) return [];
  const S = cs(ctx.state), hero = S.hero, h = S.her[her], cage = ruleHolder(S, "cage");
  ctx.state.where[her] = ctx.state.where[HERO]!;
  h.desire = clamp(h.desire - 20, 0, 100);
  const p = { name: `name.${her}` };
  if (h.mood < -8) return [{ key: "night.cold_back", params: p }];
  // ideas from the sheet: the night itself and the waking
  const out: Line[] = [];
  if (ctx.rng.chance(0.5)) { const v = voice(ctx, her, "night"); if (v) out.push(v); }
  // 07.12 (A2): what she does to him at night is a scene now (castle/sleep); the report keeps only quiet nights and mild mornings
  const mild = <E extends { cum?: boolean; arousal?: number }>(e: E | null): E | null => (e && !e.cum && (e.arousal ?? 0) < 20 ? e : null);
  const night = ctx.rng.chance(0.6) ? mild(pickEvent(ctx, "night", her)) : null;
  if (night) (hero.arousal += night.arousal ?? 0), out.push(evLine(night, her)), night.cum && out.push(...orgasm(ctx, "her"));
  const morning = ctx.rng.chance(0.6) ? mild(pickEvent(ctx, "morning", her)) : null;
  if (morning) {
    hero.arousal += morning.arousal ?? 0;
    out.push(evLine(morning, her));
    if (morning.cum) out.push(...orgasm(ctx, "her"));
    if (morning.n === 118) S.key = "lissa"; // she put the stolen cage key to use
  }
  if (out.length) return out;
  // nights of their own for each (05.12: Ingrid and Isolde had none of their own)
  const own: [boolean, () => Line[]][] = [
    [her === "isolde" && has(S, her, "oral_her"), () => ((h.desire = 0), (hero.arousal += 15), [{ key: "night.isolde_serve", params: p }])],
    [her === "isolde" && has(S, her, "worship"), () => ((hero.arousal += 8), [{ key: "night.isolde_feet", params: p }])],
    [her === "ingrid", () => ((hero.arousal += 10), [{ key: "night.ingrid_hold", params: p }])],
    [her === "ingrid" && has(S, her, "vaginal") && !cage && !ruleHolder(S, "anal_only"), () => [{ key: "night.ingrid_ride", params: p }, ...(ruleHolder(S, "ask_to_cum") && ruleHolder(S, "ask_to_cum") !== "ingrid" ? [] : orgasm(ctx, "her"))]],
    [her === "marta" && has(S, her, "long_edge"), () => ((hero.arousal = Math.max(hero.arousal, 85)), [{ key: "night.marta_edge", params: p }])],
    [her === "lissa" && has(S, her, "feet"), () => ((hero.arousal += 15), [{ key: "night.lissa_feet", params: p }])],
    [her === "veda" && has(S, her, "dose"), () => ((hero.arousal += 15), [{ key: "night.veda_dream", params: p }])],
    // 09.12 night (pack_new night_sleep_kiss_body, night_ev45): she kisses her way down him while he sleeps; she falls asleep on him and holds him
    [h.desire >= 40 && h.mood >= 8 && !cage, () => ((hero.arousal += 12), [{ key: vary(ctx, "night.sleep_kiss_body.1"), params: p }])],
    // 09.12 (pack_new potion_sleep, only Lissa's): she slipped a sleeping draught into his goblet in the evening - he slept like a log and does not know what she did
    [her === "lissa" && h.desire >= 40, () => ((hero.arousal += 10), [{ key: vary(ctx, "night.lissa_potion.1"), params: p }])],
    // castle-138 (Alexey 11.12: "more where he sleeps on"): quiet things she does to the sleeper - he learns of them in the morning
    [h.mood >= 0 && hasPic(her, "night_sleep_mark"), () => ((hero.arousal += 5), [{ key: vary(ctx, "night.sleep_mark.1"), params: p }])],
    [h.power >= 20 && hasPic(her, "night_sleep_measure"), () => ((hero.arousal += 5), [{ key: vary(ctx, "night.sleep_measure.1"), params: p }])],
    [!cage && h.mood >= 0 && hasPic(her, "night_sleep_left_hard"), () => ((hero.arousal = Math.max(hero.arousal, 60)), [{ key: vary(ctx, "night.sleep_left_hard.1"), params: p }])],
    [h.desire >= 40 && hasPic(her, "night_sleep_hand_use"), () => ((h.desire = 0), (hero.arousal += 8), [{ key: vary(ctx, "night.sleep_hand_use.1"), params: p }])],
    [h.desire >= 40 && hasPic(her, "night_sleep_use_toy"), () => ((h.desire = 0), (hero.arousal += 8), [{ key: vary(ctx, "night.sleep_use_toy.1"), params: p }])],
    // castle-139 (Alexey: "the cage may be put on at night"): he was let out for a while - she locks him back while he sleeps
    [(S.effects.unlocked ?? 0) > S.now && S.contract.clauses.some((c) => c.id === "cage") && hasPic(her, "night_sleep_cage_on"), () => (delete S.effects.unlocked, [{ key: vary(ctx, "night.sleep_cage_on.1"), params: p }])],
    [!cage && h.desire >= 30 && h.mood >= 0 && hasPic(her, "night_sleep_thighs"), () => ((hero.arousal += 18), [{ key: vary(ctx, "night.sleep_thighs.1"), params: p }])],
  ];
  const pickOwn = own.filter(([ok]) => ok);
  if (pickOwn.length && ctx.rng.chance(0.6)) return ctx.rng.pick(pickOwn)[1]();
  if (cage && her === "marta") return [{ key: "night.night_check", params: p }];
  if (her === "veda" && has(S, her, "fingers_in") && ctx.rng.chance(0.5)) return (S.eco.essence += 1), [{ key: "night.sleep_milk", params: p }];
  if (her === "veda") return (hero.arousal += 10), [{ key: "night.night_nurse", params: p }];
  if ((her === "ingrid" || her === "lissa") && has(S, her, "oral_him") && !cage && !ruleHolder(S, "ask_to_cum") && !ruleHolder(S, "anal_only") && !(S.contract.term && S.contract.term.until > S.now && her !== "ingrid") && ctx.rng.chance(0.5)) return [{ key: "night.wake_mouth", params: p }, ...orgasm(ctx, "her")];
  if ((her === "lissa" || her === "marta") && ctx.rng.chance(0.5)) return (hero.arousal += 20), [{ key: "night.fd_tease", params: p }];
  return [{ key: "night.sleeping", params: p }];
}

/** How well he works: arousal helps up to a point and then gets in the way (D-02). */
export const workQuality = (arousal: number) => (arousal <= 40 ? 1 + arousal / 200 : Math.max(0.3, 1.2 - (arousal - 40) / 75));

function work(ctx: Ctx): void {
  const S = cs(ctx.state), hero = S.hero, task = hero.task!;
  const def = TASKS.find((t) => t.id === task.id)!;
  // castle-121 (Alexey 09.12: long work goes in steps of a quarter of an hour): an audience, a court, letters, accounts - 15 minutes a click;
  // what happens on the way (her hand under the table, a flash) is shown as its own moment with its picture; anyone coming up or a scene stops the work
  // castle-128 (playtest 125 #97 "300 minutes skipped at once"): a hunt or a ride out goes by the hour - what happens at home meanwhile shows on the way
  const total = task.total ?? def.minutes, far = total > 120 && (!!task.away || !!def.away || !!def.public), long = total > 20 && (total <= 120 || far);
  task.left -= advance(ctx, long ? Math.min(far ? 60 : 15, task.left) : task.left);
  if (task.left > 0 && S.prompt) return report(ctx, []); // interrupted: the task waits, its minutes do not run
  if (task.left > 0 && S.flags.notice === 2) return report(ctx, [{ key: "task.paused", params: { minutes: task.left } }]); // castle-128 (bots: 8000 "continue" at 0 minutes): what stopped the step is shown, or every next step stops at once
  if (task.left > 0 && !long) return report(ctx, [{ key: "task.paused", params: { minutes: task.left } }]);
  if (task.left > 0) {
    if (!task.pested && !far && task.left <= total * 0.6) {
      task.pested = true;
      const mid = taskPester(ctx, def);
      if (mid.length) return report(ctx, [{ key: "task.mid", params: { minutes: total - task.left } }, ...mid]);
    }
    if (far && !task.pested && task.left <= total * 0.5 && `task.${def.id}.mid.1` in castleRu) {
      task.pested = true;
      return report(ctx, [{ key: "task.mid", params: { minutes: total - task.left } }, { key: vary(ctx, `task.${def.id}.mid.1`) }]);
    }
    return void ctx.log("task.step", { minutes: task.left });
  }
  hero.task = null;
  // sheet rows 4 and 35: the potion of clarity and the "clear head" spell - arousal does not get in the way of work
  const q = workQuality((S.effects.clarity ?? 0) > S.now || (S.effects.clear_head ?? 0) > S.now ? Math.min(hero.arousal, 40) : hero.arousal);
  const coin = def.coin < 0 ? Math.max(-Math.floor(hero.coin), def.coin) : Math.round(def.coin * q); // a cost (the tournament) is paid whole, as far as the purse goes
  earn(S, coin);
  hero.name = clamp(hero.name + def.name * q * (def.id === "letters" && S.eco.chambers.includes("library") ? 2 : 1), 0, 100); // R-3: the library
  if (def.id === "read") hero.mana = Math.min(10, hero.mana + 2);
  if (def.id === "herbs") {
    S.eco.herbs = Math.min(30, S.eco.herbs + 3);
    const c = findComponent(ctx, 0.5); // half the time he finds something rare among the grass
    if (c) S.missed.push({ key: "herbs.found", params: { comp: `comp.${c}` } });
  }
  const extra = taskAftermath(ctx, def, !!task.pested);
  // 06.12 (Alexey: "two things seemed to go on at once"): first he sees that the work is done, only then whoever waited by the door comes up
  report(ctx, [...(task.started !== undefined ? [task.total !== undefined && S.now - task.started > task.total + 5
    ? { key: "task.span.split", params: { minutes: task.total, from: hhmm(task.started), to: hhmm(S.now) } } // 06.12 night: "57 minutes of rest" that held a whole scene inside
    : { key: "task.span", params: { minutes: S.now - task.started, from: hhmm(task.started), to: hhmm(S.now) } }] : []), { key: vary(ctx, `task.${def.id}.done${q < 0.8 ? ".poor" : ""}`), params: { coin } }, ...extra]);
  whenFree(ctx);
}

export function registerHero(api: ModApi): void {
  // cheat: an hour passes right now, whatever he is doing
  api.events.on("castle:cheat:hour", (ctx) => {
    const S = cs(ctx.state);
    if (S.prompt?.kind === "report") S.prompt = null; // a pending report does not stop the cheat
    if (!S.scene && !S.prompt) advance(ctx, 60);
  });
  api.events.on("castle:hour", (ctx) => {
    const S = cs(ctx.state), hero = S.hero;
    if (hourOf(S.now) === 6 && S.now - (S.flags.lastCum ?? -1e9) >= 6 * 60) (hero.daysDry += 1); // 07.12 night: came at four in the morning - at six it is not "a day without"
    if (hourOf(S.now) === 6) hero.name > 50 && (hero.name = Math.max(50, hero.name - (hero.name > 75 ? 3 : 1))); // balance 05.12: a lord who does nothing is slowly forgotten
    const rise = ((hero.asleep ? 0.2 : 1 + hero.daysDry * 0.5) + (ruleHolder(S, "wear_toy") ? 1 : 0)) * ((S.effects.heat ?? 0) > S.now ? 2 : 1); // sheet row 2: heat-grass doubles it
    // 08.12 night (bots under the heel: "came untouched" 13 times in 14 days): left alone, the body creeps up slowly near the brim - in the corridor it takes hours, not one
    hero.arousal += hero.arousal >= 85 && S.flags.inScene !== 1 ? Math.min(rise, 1.5) * 0.35 : rise;
    hero.sens.penis = clamp(hero.sens.penis + 0.03 + hero.daysDry * 0.005, 0.2, 1 + hero.daysDry * 0.05);
    if (hero.arousal >= 100 && (!spillOk(S) || (S.effects.seal ?? 0) > S.now)) hero.arousal = 99; // castle-140 (#36 #38): nor against Marta's "hold till evening", nor through the seal on the zone // 06.12 night: the seal held in scenes but not in the corridor
    // 08.12 night: teasing in the corridor brought him over the brim nearly every day under the heel; now he mostly stays on it, tormented - the longer without, the likelier it spills
    if (hero.arousal >= 100 && S.flags.inScene !== 1 && S.flags.inSolo !== 1 && ((S.flags.brimHeld ?? 0) > S.now || !ctx.rng.chance(Math.min(0.6, 0.15 + hero.daysDry * 0.07)))) {
      if ((S.flags.brimHeld ?? 0) <= S.now) (S.flags.brimHeld = S.now + 12 * 60), S.missed.push({ key: vary(ctx, "hero.brim.1") }); // held once - holds for half a day
      hero.arousal = ctx.rng.int(94, 98);
    }
    if (hero.arousal >= 100 && S.flags.inScene !== 1 && S.flags.inSolo !== 1) {
      // H-21: came untouched from sheer arousal, anywhere
      const inPublic = hero.task?.id === "court";
      if (inPublic) (hero.name = clamp(hero.name - 2, 0, 100)), openLevel(S) >= 2 && (S.flags.seen = (S.flags.seen ?? 0) + 1); // castle-142: seen
      const at = S.missed.length; // 07.12 night: "the term is broken" came before "you came" - the event first, then what follows from it
      S.missed.splice(at, 0, ...orgasm(ctx, "handsfree").map((l) => ({ ...l, key: l.key + (inPublic ? ".public" : "") })));
      // 07.12 (#74 "came untouched with her in the same room - let her react"): whoever is beside him sees it
      const saw = HEROINES.find((h) => ctx.state.where[h] === ctx.state.where[HERO] && !["sleep", "withHim"].includes(S.her[h].doing) && S.her[h].awayUntil <= S.now);
      if (saw) (S.her[saw].desire = clamp(S.her[saw].desire + 10, 0, 100)), S.missed.push({ key: vary(ctx, `react.handsfree.${saw}.1`), params: { name: `name.${saw}` } });
      S.flags.notice = 2; // T-3: worth noticing, a wait or a task stops here
    }
  }, -10, "body");

  api.actions.register({
    id: "castle/go",
    labelKey: "act.go",
    describe: (a) => ({ key: "act.go", params: { to: `room.${a.payload!.to}`, minutes: a.payload!.minutes as number } }),
    enumerate: (state) => (free(state) ? neighbours(cs(state).eco.chambers, state.where[HERO]!).map((n) => ({ type: "castle/go", payload: { to: n.to, minutes: n.minutes } })) : []),
    apply(ctx, action) {
      ctx.state.where[HERO] = action.payload!.to as string;
      // castle-121 (playtest 120 #1 #14): a flash, a hand under the table, a breakfast frame stay in the room where they happened - not on every card he walks past
      const Sm = cs(ctx.state); if (Sm.moment && !Sm.moment.key.includes("tied_left")) Sm.moment = null;
      advance(ctx, action.payload!.minutes as number);
      if (!walkedIn(ctx)) report(ctx, []);
    },
  });

  api.actions.register({
    id: "castle/wait",
    labelKey: "act.wait",
    describe: (a) => ({ key: "act.wait", params: { minutes: a.payload!.minutes as number } }),
    enumerate: (state) => (free(state) ? [5, 15, 60].map((minutes) => ({ type: "castle/wait", payload: { minutes } })) : []),
    apply(ctx, action) {
      advance(ctx, action.payload!.minutes as number);
      report(ctx, []);
    },
  });

  api.actions.register({
    id: "castle/work",
    labelKey: "act.work",
    describe: (a) => ({ key: `task.${a.payload!.task}`, params: { minutes: TASKS.find((t) => t.id === a.payload!.task)!.minutes } }),
    enumerate(state) {
      if (!free(state)) return [];
      const hour = hourOf(cs(state).now);
      const S = cs(state), day = Math.floor(S.now / DAY) + 1;
      // a task with a heroine is offered where she is, while she is at work (A-5)
      const duoOk = (her: string) => state.where[her] === state.where[HERO] && !["sleep", "self", "together", "coming", "errand"].includes(S.her[her as "marta"].doing) && ["none", "evening"].includes(S.her[her as "marta"].intent); // castle-161 (#103): her evening plan does not stop the accounts
      const closed = closedBy(S.weather ?? "clear");
      return TASKS.filter((t) => !closed.includes(t.id) && (!t.room || t.room === state.where[HERO]) && (!t.hours || (hour >= t.hours[0] && hour < t.hours[1])) && (!t.every || day % t.every === 0) && (!t.duo || duoOk(t.duo)) && !(t.id === "duo_ingrid" && state.where[HERO] === "armory" && S.eco.chambers.includes("armory")) /* castle-161 (#105 "two trainings with Ingrid"): in the armory its own training is the one */).map((t) => ({ type: "castle/work", payload: { task: t.id } }));
    },
    apply(ctx, action) {
      const def = TASKS.find((t) => t.id === action.payload!.task)!;
      if (def.goto) (ctx.state.where[HERO] = def.goto), def.duo && (ctx.state.where[def.duo] = def.goto); // 07.12 (#25): the reception is held in the great hall; 08.12 night: accounts in her storeroom, drill in the yard, herbs in the infirmary (Ingrid "drilled" him in his bedroom)
      const quick = (cs(ctx.state).effects.quick_hands ?? 0) > cs(ctx.state).now; // sheet row 37: one task twice as fast
      if (quick) delete cs(ctx.state).effects.quick_hands;
      cs(ctx.state).hero.task = { id: def.id, left: Math.round(def.minutes / (quick ? 2 : 1)), away: !!def.away, room: ctx.state.where[HERO], started: cs(ctx.state).now, total: Math.round(def.minutes / (quick ? 2 : 1)) };
      work(ctx);
    },
  });

  api.actions.register({
    id: "castle/continue",
    labelKey: "act.continue",
    describe: (a) => ({ key: `act.${a.payload!.how}` }),
    enumerate: (state): Action[] => (!cs(state).prompt && !cs(state).scene && cs(state).hero.task ? [{ type: "castle/continue", payload: { how: "continue" } }, { type: "castle/continue", payload: { how: "drop" } }] : []),
    apply(ctx, action) {
      // 05.12 (Alexey: "actions seem to go on through rooms"): a scene may have taken him elsewhere - he walks back to the work first
      const t0 = cs(ctx.state).hero.task;
      if (action.payload!.how === "continue" && t0?.room && !t0.away && ctx.state.where[HERO] !== t0.room) (ctx.state.where[HERO] = t0.room), ctx.log("task.back", { room: `room.${t0.room}` }), advance(ctx, 3, false);
      if (action.payload!.how === "continue") return work(ctx);
      const hero = cs(ctx.state).hero;
      ctx.log(`task.${hero.task!.id}.dropped`);
      hero.name = clamp(hero.name - 0.5, 0, 100); // D-03: undone work costs a little
      hero.task = null;
      whenFree(ctx);
    },
  });

  api.actions.register({
    id: "castle/ok",
    labelKey: "act.ok",
    enumerate: (state) => (cs(state).prompt?.kind === "report" ? [{ type: "castle/ok" }] : []),
    apply(ctx) {
      const S = cs(ctx.state);
      S.prompt = null;
      // castle-121 (#20): after "show yourself to her" she looked hungry - now she takes him
      const sh = S.flags.showScene ? HEROINES[S.flags.showScene - 1] : undefined; delete S.flags.showScene;
      if (sh && ctx.state.where[sh] === ctx.state.where[HERO] && !S.scene && !S.hero.bound) { S.flags.stayHere = 1; return startScene(ctx, sh, true); }
      if (!heroBusy(ctx.state) && !S.hero.bound && !S.hero.asleep) whenFree(ctx); // whoever waited for him to finish comes up now, after he has read what happened
    },
  });

  api.actions.register({
    id: "castle/sleep",
    labelKey: "act.sleep",
    enumerate(state) {
      const hour = hourOf(cs(state).now);
      // sheet row 10: on her night, with "sleep in her rooms" written for her, he sleeps in her rooms instead of his own
      // 07.12 (#31 "'sleep at Veda's' is written in, but I cannot lie down there"): any of them who has it written may have him in her rooms, any night
      const S = cs(state), at = state.where[HERO]!, hostOk = HEROINES.some((h) => HEROINE_DEFS[h].home === at && has(S, h, "sleep_hers") && S.her[h].mood > -30);
      return free(state) && (at === "bedchamber" || hostOk) && (hour >= 20 || hour < 5) ? [{ type: "castle/sleep" }] : [];
    },
    apply(ctx) {
      const S = cs(ctx.state), hero = S.hero;
      const wake = (minuteOf(S.now) < 7 * 60 ? 0 : DAY) + Math.floor(S.now / DAY) * DAY + 7 * 60;
      // D-12: on her night she sleeps in his bed (unless she is busy, away or cross with him)
      const host = HEROINES.find((h) => HEROINE_DEFS[h].home === ctx.state.where[HERO] && has(S, h, "sleep_hers")) ?? null; // 07.12 (#31): he came to sleep in her rooms
      // castle-140 (#50 "they stopped coming at night - not one in a week"): a free night is not an empty one - the one who wants him most may come on her own
      const visitor = host || tonight(S) ? null : (() => { const c = HEROINES.filter((h) => S.her[h].desire >= 65 && S.her[h].mood >= 0 && S.her[h].intent === "none" && S.her[h].awayUntil <= S.now && !S.side.some((x) => x.who.includes(h)) && !(h !== "isolde" && ruleHolder(S, "isolde_exclusive"))); return c.length && ctx.rng.chance(0.4) ? /* Alexey 11.12: "maybe 40" */ ctx.rng.weighted(c.map((item) => ({ item, weight: S.her[item].desire }))) : null; })();
      const mate = host ?? tonight(S) ?? visitor;
      const hers = mate && mate !== visitor && has(S, mate, "sleep_hers") ? HEROINE_DEFS[mate].home : null;
      const extra: Line[] = [];
      if (hers && ctx.state.where[HERO] !== hers) (S.her[mate!].mood = clamp(S.her[mate!].mood - 6, -100, 100)), extra.push({ key: "night.sleep_hers.missed", params: { name: `name.${mate}` } });
      else if (hers) (S.her[mate!].mood = clamp(S.her[mate!].mood + 3, -100, 100)), extra.push({ key: `night.sleep_hers.${mate}` });
      const bedmate = (!hers || ctx.state.where[HERO] === hers) && mate && S.her[mate].intent === "none" && S.her[mate].awayUntil <= S.now && !S.side.some((x) => x.who.includes(mate)) && S.her[mate].mood > -30 ? mate : null;
      // 07.12 (A2 #42 #47 #48 #81 #87): when she wants him in the night or at dawn, it is a scene - he half asleep, only watching
      // castle-122 (#40 "she woke me in the night - why not a scene at 3-5?"): her own night habit (Isolde's mouth, Ingrid's ride, Marta's edge, Veda's hands) wakes him as a scene, not a line in the morning
      const wakeAct = !bedmate ? undefined : bedmate === "isolde" && has(S, bedmate, "oral_her") ? "oral_her" : bedmate === "ingrid" && has(S, bedmate, "vaginal") && !ruleHolder(S, "cage") ? "vaginal" : bedmate === "marta" && has(S, bedmate, "long_edge") ? "edging" : bedmate === "veda" && has(S, bedmate, "hands") ? "hands" : undefined;
      const habit = !!wakeAct && S.her[bedmate!].mood > -10 && ctx.rng.chance(0.5);
      if (bedmate && (habit || (S.her[bedmate].mood >= 0 && S.her[bedmate].desire >= 30 && ctx.rng.chance(0.75)))) {
        const night = habit || ctx.rng.chance(0.5), dayStart = wake - 7 * 60;
        const at = night && S.now < dayStart + 60 ? dayStart + ctx.rng.int(60, 200) : wake - ctx.rng.int(20, 40);
        S.missed.push(...extra.map((l) => ({ ...l, at: S.now })));
        hero.asleep = true;
        advance(ctx, Math.max(0, at - S.now), false);
        hero.asleep = false;
        if (!S.scene && !S.prompt && S.her[bedmate].intent === "none") {
          S.flags.sleepRest = wake;
          S.flags.breakfast = HEROINES.indexOf(bedmate) + 1;
          S.flags.breakfastDay = Math.floor(wake / DAY);
          S.flags.stayHere = 1;
          ctx.state.where[bedmate] = ctx.state.where[HERO]!;
          // castle-129 (playtest 128 #7 "once he is woken it is the usual scene; only if he slept on - just 'next'"): mostly she wakes him; now and then he only half wakes
          const woke = ctx.rng.chance(0.45); // castle-138 (Alexey 11.12: "50/50 or even a little more where he sleeps on")
          S.flags.bedStart = 1; return startScene(ctx, bedmate, true, habit ? wakeAct : undefined, [{ key: woke ? vary(ctx, `wake.${at < dayStart + 5 * 60 ? "night" : "morning"}.${bedmate}.1`) : vary(ctx, "wake.half.1"), params: { name: `name.${bedmate}` } }], undefined, woke ? undefined : "sleep");
        }
        extra.length = 0;
      }
      hero.asleep = true;
      advance(ctx, wake - S.now, false);
      hero.asleep = false;
      hero.arousal = Math.max(0, hero.arousal - 10);
      if (bedmate) (S.flags.breakfast = HEROINES.indexOf(bedmate) + 1), (S.flags.breakfastDay = Math.floor(S.now / DAY));
      const y = yesterday(ctx);
      const nl = nightWith(ctx, bedmate);
      // 08.12 night (Alexey: "which night scenes are missing - for the pictures chat"): the night with her gets its own frame in the morning report - `<her>_night_<what>` (e.g. veda_night_sleep_milk, lissa_night_wake_mouth, ingrid_night_ev85)
      const pic = nl.map((l) => /^night\.([a-z_]+)(?:\.\d)?$/.exec(l.key)?.[1] ?? /^ev\.(\d+)(\.cage)?$/.exec(l.key)?.[1]?.replace(/^/, "ev")).find((x) => x && x !== "sleep_hers");
      const SAME: Record<string, string> = { sleep_milk: "ev111", night_nurse: "ev72", isolde_serve: "ev114", marta_edge: "ev12", night_check: "night_check" }; // the same night drawn under the event's key
      if (bedmate && pic) { const k = pic.replace(`${bedmate}_`, ""); setMoment(S, [bedmate], k === "lissa_potion" ? "potion_sleep" : `night_${SAME[k] ?? k}`, 90); }
      // 09.12 night (pack_new apron_breakfast_bed, morning_mirror_dress): the morning after - breakfast in bed in nothing but an apron; Isolde has him lace her corset
      const morn: Line[] = [];
      if (bedmate && S.her[bedmate].mood >= 8 && !S.hero.task) {
        if (hero.arousal >= 30 && !ruleHolder(S, "cage") && !pic && ctx.rng.chance(0.3)) {
          // 09.12 night (pack_new morning_wood): she wakes first and finds him standing under the blanket
          setMoment(S, [bedmate], "morning_wood", 20);
          morn.push({ key: vary(ctx, "morning.morning_wood.1"), params: { name: `name.${bedmate}` } });
        } else if (bedmate === "isolde" ? ctx.rng.chance(0.35) : ctx.rng.chance(0.2)) {
          const k = bedmate === "isolde" ? "morning_mirror_dress" : "apron_breakfast_bed";
          setMoment(S, [bedmate], k, 20);
          morn.push({ key: vary(ctx, `morning.${k}.1`), params: { name: `name.${bedmate}` } });
        }
      }
      report(ctx, [...extra, ...nl, { key: "sleep.woke", params: { days: hero.daysDry } }, ...morn, ...(y ? [y] : [])]);
    },
  });

  api.actions.register({
    id: "castle/relieve",
    labelKey: "act.relieve",
    describe: (a) => ({ key: `act.relieve.${a.payload!.how}` }),
    // sheet rows 74-76: by hand, with a toy, with both; in the cage only the toy is left
    enumerate(state) {
      const S = cs(state);
      if (!free(state) || state.where[HERO] !== "bedchamber" || (S.effects.seal ?? 0) > S.now) return [];
      // 06.12 night: "you lock the door" while Lissa dusts the same room - not with someone in it
      if (HEROINES.some((h) => state.where[h] === "bedchamber" && S.her[h].doing !== "sleep" && S.her[h].doing !== "withHim")) return [];
      return (ruleHolder(S, "cage") ? ["toy"] : ["hand", "toy", "both"]).map((how) => ({ type: "castle/relieve", payload: { how } }));
    },
    apply(ctx, action) {
      // 05.12 (Alexey: "no scene mode for it, one click"): it opens a little scene of its own
      const how = action.payload!.how as string, S = cs(ctx.state);
      S.prompt = { kind: "solo", how, beats: 0, lines: [{ key: vary(ctx, `solo.start.${how}`) }] };
    },
  });

  api.actions.register({
    id: "castle/solo",
    labelKey: "act.solo",
    describe: (a) => ({ key: `solo.do.${a.payload!.do}` }),
    enumerate(state) {
      const S = cs(state), p = S.prompt;
      if (p?.kind !== "solo") return [];
      return ["slow", "fast", ...(S.hero.arousal >= 75 ? ["hold"] : []), ...(S.hero.arousal >= 85 ? ["cum"] : []), "stop"].map((d) => ({ type: "castle/solo", payload: { do: d } }));
    },
    apply(ctx, action) {
      const S = cs(ctx.state), p = S.prompt as Extract<NonNullable<typeof S.prompt>, { kind: "solo" }>, d = action.payload!.do as string, how = p.how;
      const lines: Line[] = [];
      if (d === "stop") return void ((S.prompt = null), report(ctx, [{ key: "solo.stopped" }]));
      if (d === "cum") return soloFinish(ctx, how);
      p.beats += 1;
      // 06.12 (Alexey: "never understood how to stretch myself"; answer: "alone, up to the end"): every beat with the toy counts, half of what her hands give,
      // the pliant potion doubles it; up to the size of the largest toy the castle has (bought at the market, made in the workshop)
      if (how !== "hand" && d !== "hold") {
        const cap = toyMax(S);
        if (S.hero.stretch >= cap) { if (S.flags.toySmall !== cap) (S.flags.toySmall = cap), lines.push({ key: "solo.toy_small", params: { cm: cmStr(STRETCH_CM[cap]!) } }); }
        else if ((S.hero.stretchWork += fx(S, "pliant") ? 1 : 0.5) >= 4 + S.hero.stretch) (S.hero.stretchWork = 0), (S.hero.stretch += 1), (S.flags.stretchAt = S.now), lines.push({ key: "solo.stretch", params: { cm: cmStr(STRETCH_CM[S.hero.stretch]!) } });
      }
      S.prompt = null;
      S.flags.inSolo = 1; // 06.12 night: the hour's "came untouched" must not fire in the middle of his own scene
      advance(ctx, d === "slow" ? 5 : d === "hold" ? 4 : 3);
      S.flags.inSolo = 0;
      if (S.prompt) {
        // 06.12 (Alexey: "she ran in while I was at it and nothing answered that"): the one at the door has seen everything
        if ((S.prompt as { kind: string }).kind === "approach") (S.prompt as { caught?: boolean; toy?: boolean }).caught = true, ((S.prompt as { toy?: boolean }).toy = how !== "hand"), (S.hero.arousal = Math.max(0, S.hero.arousal + 5));
        // castle-125 (#78 "she should just join at once"): if she wants him, she does not ask at the door - she joins
        const ap = S.prompt as { kind: string; who?: HeroineId };
        if (ap.kind === "approach" && ap.who && S.her[ap.who].desire >= 40 && ruleHolder(S, "no_touch") !== ap.who) { const w = ap.who; S.prompt = null; return joinCaught(ctx, w, how !== "hand"); }
        return;
      }
      // castle-121 (#12): holding on at the very edge does not always work - the closer, the likelier it slips
      if (d === "hold" && S.hero.arousal >= 88 && !ruleHolder(S, "cage") && ctx.rng.chance(0.2 + (S.hero.arousal - 88) * 0.04)) { S.flags.soloSlip = 1; S.hero.arousal = 100; return soloFinish(ctx, how, true); }
      const gain = (d === "slow" ? 9 : d === "hold" ? -6 : 18) * (how === "both" ? 1.3 : 1) * (S.hero.sens.penis ?? 1);
      S.hero.arousal = Math.max(0, S.hero.arousal + gain);
      const base = how === "toy" && `solo.toy.${d}.1` in ru ? `solo.toy.${d}.1` : `solo.${d}.1`;
      let sk = vary(ctx, base);
      if (ruleHolder(S, "cage") && /член/.test(ru[sk] ?? "")) { // 07.12: in the belt nothing "jumps by itself"; 07.12 night: pick from the lines without it, not four rerolls
        const ok = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => base.replace(/\.1$/, `.${n}`)).filter((k) => k in ru && !/член/.test(ru[k]!) && k !== sk);
        sk = ok.length ? ctx.rng.pick(ok) : "solo.cage.1" in ru ? vary(ctx, "solo.cage.1") : sk;
      }
      lines.push({ key: sk }); // 06.12 night: more of them, never the same twice running; the toy alone has its own (no hand)
      if (S.hero.arousal >= 100) return soloFinish(ctx, how, true);
      // R-5: caught at it - whoever is in the room (the maid looks in more often)
      const here = HEROINES.filter((id) => ctx.state.where[id] === ctx.state.where[HERO] && S.her[id].doing !== "sleep");
      const witness = here[0] ?? (S.her.lissa.doing === "cleaning" && ctx.rng.chance(0.06) ? "lissa" : null);
      if (witness && ruleHolder(S, "no_touch") !== witness) {
        if (S.her[witness].desire >= 50) {
          S.hero.arousal = Math.max(S.hero.arousal, 70);
          S.flags.stayHere = 1; // 06.12 night: she caught him at it and joins him right there
          // 07.12 (#24): she goes on with what he was doing - with the toy in him, her fingers take its place
          const back = how !== "hand" ? ["fingers_in", "toy_in"].find((id) => has(S, witness, id)) : undefined;
          startScene(ctx, witness, true, back ?? (has(S, witness, "hands") ? "hands" : undefined), [{ key: how === "hand" ? vary(ctx, "caught.join") : back ? vary(ctx, "caught.join.back") : ctx.rng.pick(["caught.join.back.2", "caught.join.back.3"]), params: { name: `name.${witness}` } }] /* 07.12 night: with the toy, not "looks at your hand" */);
          if (S.scene) S.scene.hisAct = back ?? "hands";
          return;
        }
        S.her[witness].desire = clamp(S.her[witness].desire + 20, 0, 100);
        // 06.12 night: she is seen at the door once; after that she just goes on watching (no line every beat)
        const seen = p.lines.some((l) => l.key.startsWith("caught.watch")) || S.flags.soloWatched === p.beats - 1;
        S.flags.soloWatched = p.beats;
        S.prompt = { kind: "solo", how, beats: p.beats, lines: seen ? lines : [...lines, { key: "caught.watch.start", params: { name: `name.${witness}` } }] };
        return;
      }
      S.prompt = { kind: "solo", how, beats: p.beats, lines };
    },
  });
}

/** The end of "by himself": the orgasm, and the rule he may have broken. */
function soloFinish(ctx: Ctx, how: string, over = false): void {
  const S = cs(ctx.state);
  S.prompt = null;
  // 06.12 night: solo.end already says how he came - the general "you came untouched" line after it was the same thing twice
  const slipped = !!S.flags.soloSlip; delete S.flags.soloSlip;
  const lines: Line[] = [{ key: over ? (slipped ? vary(ctx, "solo.slip.1") : "solo.over") : vary(ctx, `solo.end.${how}`) }, ...orgasm(ctx, how === "toy" ? "handsfree" : "self").filter((l) => !/^orgasm\.(handsfree|self)(\.long)?$/.test(l.key))];
  const witness = HEROINES.find((id) => ctx.state.where[id] === ctx.state.where[HERO] && S.her[id].doing !== "sleep");
  const holder = ruleHolder(S, "no_touch");
  // 06.12 night: alone does not mean free - a running term or "ask first" is broken too
  const tb = !holder ? ruleHolder(S, "ask_to_cum") : null; // a broken term speaks in orgasm()
  if (tb) (S.her[tb].mood = clamp(S.her[tb].mood - 6, -100, 100)), lines.push({ key: "fin.unasked", params: { holder: `name.${tb}` } });
  if (holder) {
    // he broke a rule: she either finds out (and takes her due) or it stays his secret
    if ((S.effects.misdirect ?? 0) > S.now ? ctx.rng.chance(0.2) : witness === holder || holder === "marta" || ctx.rng.chance(0.5)) { // row 36: "misdirect" hides it, unless she sees through the spell // M-3: Marta's enchanted key ring tells her everything
      const wish = nextWish(S, holder);
      S.her[holder].mood = clamp(S.her[holder].mood - 10, -100, 100);
      S.her[holder].sway = clamp(S.her[holder].sway + 2, -15, 15);
      if (wish) write(ctx, holder, wish, "punish", 3);
      lines.push({ key: wish ? "rule.no_touch.caught" : "rule.no_touch.scolded", params: { name: `name.${holder}`, clause: `clause.${wish ?? "no_touch"}` } });
      slip(ctx, lines);
    } else lines.push({ key: "rule.no_touch.secret", params: { name: `name.${holder}` } });
  }
  report(ctx, lines);
}
