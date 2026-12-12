// Tied to the bed (13.12 Alexey: the tying from the castle, on the bed; "with some chance she ties him to the bed for the shift and comes up
// to play - sometimes to the end, sometimes she ruins it, sometimes she leaves him on the edge"). Numbers: play.yaml tied. Switch: play "tied".
// It begins as a game of hers in the evening (herplay.ts: tie_bed), in his sleep (night_sleep_tie), or in the morning; from then on he lies in
// the bedroom until she lets him go: for the night, for a few hours, or until the doors close. Tied, he can wait, sleep, talk and ask.
import type { Ctx, GameState, ModApi } from "@tc/core";
import { content } from "../content";
import { bs, clamp, HUSBAND, WIFE } from "../state";
import { glance } from "./glance";
import { changeHeroine } from "./heroine";
import { cruelNow } from "./hernight";
import { endingOff, flagOff, playOff } from "./kinks";
import { changeConfidence } from "./nerve";
import { inTown } from "./places";
import { changeHim, onNightMinute } from "./rhythm";

export const TIED = "base/tied";
const T = content.play.tied;
const BEDROOM = "home.bedroom";
const THOUGHT = ["unseen", "thought"];
/** The clock that never runs back: minutes since the game began. */
export const stamp = (state: GameState) => state.time.day * 1440 + state.time.minute;
export const isTied = (state: GameState) => !!bs(state).husband.tied;
/** What a tied man cannot do: everything that takes hands or legs. Waiting, sleeping, talking and answering stay. */
const BLOCKED = new Set([
  "core/move", "base/day", "base/buy", "base/give", "base/shop-together", "base/wash", "base/nap", "base/send-wash", "base/wash-together", "base/bath-do", "base/use-item", "base/together",
  "base/table", "base/join", "base/night-act", "base/upstairs", "base/night-self", "base/serve", "base/work", "base/evening-out", "base/open-early", "base/buy-supplies", "base/phone-peek",
  "base/alone", "base/alone-do", "base/hole", "base/room-door", "base/group", "base/strip", "base/wake-her", "base/loan-pay", "base/buyout", "base/call-wife", "base/crowd", "base/guest", "base/doors",
]);

/** She ties him (or leaves him tied) until `until` on the never-back clock. */
export function tie(ctx: Ctx, until: number) {
  const b = bs(ctx.state);
  const now = stamp(ctx.state);
  b.husband.tied = { since: b.husband.tied?.since ?? now, until, nextAt: now + ctx.rng.int(T.visitEvery[0], T.visitEvery[1]), visits: b.husband.tied?.visits ?? 0 };
  ctx.state.where[HUSBAND] = BEDROOM;
  if (b.day) b.day.busy = undefined;
}
export function untie(ctx: Ctx, key: string | null) {
  const b = bs(ctx.state);
  if (!b.husband.tied) return;
  b.husband.tied = undefined;
  if (key) ctx.log(key);
  ctx.emit("husband:untied", {});
}
/** How one of her visits to a tied man ends: on the edge, ruined, or all the way. */
export function tiedOutcome(ctx: Ctx): "edge" | "ruined" | "full" {
  const b = bs(ctx.state);
  const spent = b.husband.spentDay === ctx.state.time.day || !!b.husband.caged;
  const W = T.outcome;
  const options = [
    { item: "edge" as const, weight: W.edge },
    ...(!endingOff(ctx.state, "ruined") && !spent ? [{ item: "ruined" as const, weight: W.ruined + (cruelNow(b) ? W.cruel : 0) }] : []),
    ...(!spent ? [{ item: "full" as const, weight: W.full + (b.heroine.mood >= 65 ? W.goodMood : 0) }] : []),
  ];
  return ctx.rng.weighted(options);
}
export function applyOutcome(ctx: Ctx, how: "edge" | "ruined" | "full") {
  const b = bs(ctx.state);
  if (how === "edge") changeHim(ctx, "arousal", T.edgeArousal, "tied");
  else if (how === "ruined") {
    b.husband.cumOn = content.look.marks.onHim;
    b.husband.ruinedTurn = ctx.state.turn;
    changeHim(ctx, "arousal", -content.body.his.ruinedRelief, "ruined");
    b.power = clamp(b.power + T.power);
    changeConfidence(ctx, -1, "tied");
  } else {
    b.husband.spentDay = ctx.state.time.day;
    b.denied = -1;
    b.husband.cumOn = content.look.marks.onHim;
    ctx.emit("husband:came_touch", { from: "tied" });
  }
}

export function registerTied(api: ModApi) {
  api.actions.gate((state, a) => !isTied(state) || !BLOCKED.has(a.type) || (a.type === "core/move" && a.actor !== HUSBAND));

  const who = [{ id: WIFE, role: "wife" }, { id: HUSBAND, role: "husband" }];
  /** She is free to come up: not with a guest, not out, not asleep. */
  const herFree = (state: GameState) => {
    const b = bs(state);
    if (b.encounter || b.caught || b.hole || inTown(state.where[WIFE]) || b.day?.her?.task === "away" || b.day?.her?.task === "solo") return false;
    if (state.time.phase === "night") return b.night?.herAsleep === undefined && !b.night?.sex && !b.night?.her && !b.night?.up;
    return state.time.phase === "prep" || state.time.phase === "shift";
  };
  /** One pass of the clock for a tied man: she lets him go when it is time, or comes up to play. */
  const pass = (ctx: Ctx) => {
    const b = bs(ctx.state);
    const t = b.husband.tied;
    if (!t) return;
    const now = stamp(ctx.state);
    if (ctx.state.where[HUSBAND] !== BEDROOM) ctx.state.where[HUSBAND] = BEDROOM;
    if (now >= t.until) {
      if (ctx.state.time.phase === "night" && b.night?.herAsleep !== undefined) return; // she is asleep: in the morning
      return void untie(ctx, `log.tied.untie.${ctx.rng.int(1, 2)}`);
    }
    if (now < t.nextAt || !herFree(ctx.state)) return;
    t.nextAt = now + ctx.rng.int(T.visitEvery[0], T.visitEvery[1]);
    visit(ctx);
  };
  /** She comes up to him. */
  const visit = (ctx: Ctx) => {
    const b = bs(ctx.state);
    const t = b.husband.tied!;
    t.visits += 1;
    const how = tiedOutcome(ctx);
    // from the hall she is gone for ten minutes
    const sh = b.shift;
    if (sh) {
      sh.awayUntil = Math.max(sh.awayUntil ?? 0, sh.tick + T.visitMinutes);
      sh.wifeFreeAt = Math.max(sh.wifeFreeAt ?? 0, sh.tick + T.visitMinutes);
      sh.interrupt = true;
    }
    ctx.log(`log.tied.visit.${how}.${ctx.rng.int(1, how === "edge" ? 3 : 2)}`);
    ctx.log(`thought.tied.visit.${ctx.rng.int(1, 3)}`, undefined, THOUGHT);
    applyOutcome(ctx, how);
    glance(ctx, how === "full" ? "tied_visit_cum" : "tied_visit", BEDROOM, who, undefined, 3, true);
    ctx.emit("tied:visit", { how });
  };
  api.events.on("prep:tick", pass);
  // he lets the rest of the afternoon go by in one move ("wait until opening"): what would have happened in it, happened
  api.events.on("phase:exit", (ctx, e) => {
    const b = bs(ctx.state);
    const t = b.husband.tied;
    if (e.payload!.phase !== "prep" || !t) return;
    const skipped = Math.min(b.day?.left ?? 0, Math.max(0, t.until - stamp(ctx.state)));
    for (let i = 0, n = Math.min(3, Math.floor(skipped / T.visitEvery[1])); i < n; i++) visit(ctx);
  });
  api.events.on("shift:tick", pass);
  onNightMinute((ctx) => void (isTied(ctx.state) && (bs(ctx.state).night?.minute ?? 0) % 10 === 0 && pass(ctx)));

  // the morning: she unties him, keeps him there a while longer, or - on an ordinary morning - ties him for part of the day
  api.events.on(
    "phase:enter",
    (ctx, e) => {
      const b = bs(ctx.state);
      if (e.payload!.phase !== "prep" || ctx.state.time.day < 2) return;
      const now = stamp(ctx.state);
      const closing = ctx.state.time.day * 1440 + (content.balance.shift.opensAt + content.balance.shift.hours) * 60 + 5;
      const on = !playOff(ctx.state, "tied") && !flagOff(ctx.state, "her_lead");
      const longer = on && b.power >= T.dayPower && ctx.rng.chance(T.dayChance + (b.heroine.mood < 40 ? T.badMood : 0));
      const shift = longer && b.power >= T.shiftPower && ctx.rng.chance(T.shiftShare);
      if (b.husband.tied) {
        if (!longer) return void untie(ctx, "log.tied.untie.morning");
        tie(ctx, shift ? closing : now + ctx.rng.int(T.hours[0], T.hours[1]) * 60);
        ctx.log(shift ? "log.tied.stays.shift" : "log.tied.stays.hours");
        ctx.log("thought.tied.stays", undefined, THOUGHT);
        return;
      }
      if (!on || b.husband.caged || b.day?.her?.task === "rest" || b.power < T.dayPower || !ctx.rng.chance(T.morningChance)) return;
      tie(ctx, shift ? closing : now + ctx.rng.int(T.hours[0], T.hours[1]) * 60);
      b.power = clamp(b.power + T.power);
      ctx.log(shift ? "log.tied.morning.shift" : "log.tied.morning.hours");
      ctx.log("thought.tied.stays", undefined, THOUGHT);
    },
    -35,
  );
  // the phase changes around him: he stays where he lies
  api.events.on("phase:enter", (ctx) => void (isTied(ctx.state) && (ctx.state.where[HUSBAND] = BEDROOM)), -200);

  // He asks to be let go: she decides.
  api.actions.register({
    id: TIED,
    labelKey: "action.tied.ask",
    enumerate(state) {
      const b = bs(state);
      const t = b.husband.tied;
      if (!t || state.time.phase === "summary" || b.night?.her || b.night?.sex || (t.askedAt !== undefined && stamp(state) - t.askedAt < T.askEvery)) return [];
      return [{ type: TIED }];
    },
    apply(ctx) {
      const b = bs(ctx.state);
      const t = b.husband.tied!;
      t.askedAt = stamp(ctx.state);
      // she hears him only if she is in the house
      if (inTown(ctx.state.where[WIFE]) || b.night?.herAsleep !== undefined) return void ctx.log("log.tied.ask.nobody");
      const yes = b.power < T.askPower || (b.heroine.mood >= 60 && ctx.rng.chance(T.askChance));
      if (yes) return void untie(ctx, "log.tied.ask.yes");
      b.power = clamp(b.power + 0.5);
      changeHeroine(ctx, "mood", 1, "tied");
      ctx.log(`log.tied.ask.no.${ctx.rng.int(1, 2)}`);
    },
  });
  // the switch turned off in the middle of it: he is free at once
  api.events.on("kinks:changed", (ctx) => void (isTied(ctx.state) && playOff(ctx.state, "tied") && untie(ctx, null)));

  api.scenes.register({
    id: "base.tied",
    priority: 15,
    match(state) {
      const b = bs(state);
      if (!b.husband.tied || state.where[HUSBAND] !== BEDROOM || b.night?.sex || b.night?.her) return null;
      if (state.where[WIFE] === BEDROOM && state.time.phase === "night") return null; // the night's own picture
      return { type: "tied_left", location: BEDROOM, participants: [{ id: HUSBAND, role: "husband" }] };
    },
  });

  api.invariants.add("tied", (s) => {
    const t = bs(s).husband.tied;
    if (t && s.where[HUSBAND] !== BEDROOM) return "he is tied to the bed and somewhere else";
    if (t && t.until < t.since) return "tied until before it began";
    return null;
  });
}
