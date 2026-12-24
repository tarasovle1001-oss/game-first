// Tied to the bed (13.12 Alexey: the tying from the castle, on the bed; "with some chance she ties him to the bed for the shift and comes up
// to play - sometimes to the end, sometimes she ruins it, sometimes she leaves him on the edge"). Numbers: play.yaml tied. Switch: play "tied".
// It begins as a game of hers in the evening (herplay.ts: tie_bed), in his sleep (night_sleep_tie), or in the morning; from then on he lies in
// the bedroom until she lets him go: for the night, for a few hours, or until the doors close. Tied, he can wait, sleep, talk and ask.
// [13.12 Alexey: "tied: 1-2 more rooms; a guest by the tied husband"] He may be tied in the staff room of the cafe (a chair, for a whole shift)
// or in the bathroom at home (the towel rail, a few hours of the afternoon). On some of her visits during the shift a guest comes too:
//   open marriage   - she brings a man from the hall in and has him in front of her husband (tied_watch)
//   hidden marriage - she blindfolds him first and "plays with a toy" beside him; the toy is a guest (only the eyes that see everything read it)
//   any             - she comes straight from a guest and he gets what is left of it, or she uses her biggest toy on herself in front of him
import type { Ctx, GameState, ModApi } from "@tc/core";
import { actById, content } from "../content";
import { bs, clamp, HUSBAND, WIFE } from "../state";
import { glance } from "./glance";
import { changeHeroine } from "./heroine";
import { cruelNow } from "./hernight";
import { endingOff, flagOff, playOff } from "./kinks";
import { changeConfidence } from "./nerve";
import { HALL, inTown, isDayOff } from "./places";
import { changeHim, onNightMinute } from "./rhythm";
import { actOff } from "./kinks";
import { hallVisits } from "./shift";
import { resolveSized } from "./taking";
import { sawSize } from "./body";
import { bigToy } from "./herplay";

export const TIED = "base/tied";
const T = content.play.tied;
const BEDROOM = "home.bedroom";
const THOUGHT = ["unseen", "thought"];
/** The clock that never runs back: minutes since the game began. */
export const stamp = (state: GameState) => state.time.day * 1440 + state.time.minute;
export const isTied = (state: GameState) => !!bs(state).husband.tied;
/** Where he lies tied: the bed unless she tied him somewhere else. */
export const tiedRoom = (state: GameState) => bs(state).husband.tied?.room ?? BEDROOM;
const STAFF = "cafe.staff";
const BATH = "home.bathroom";
/** The scene ids of a room: the bed, the chair in the staff room, the towel rail in the bathroom. */
const SCENE: Record<string, string> = { [BEDROOM]: "tied", [STAFF]: "tied_chair", [BATH]: "tied_bath" };
/** What a tied man cannot do: everything that takes hands or legs. Waiting, sleeping, talking and answering stay. */
const BLOCKED = new Set([
  "core/move", "base/day", "base/buy", "base/give", "base/shop-together", "base/wash", "base/nap", "base/send-wash", "base/wash-together", "base/bath-do", "base/use-item", "base/together",
  "base/table", "base/join", "base/night-act", "base/upstairs", "base/night-self", "base/serve", "base/work", "base/evening-out", "base/open-early", "base/buy-supplies", "base/phone-peek",
  "base/alone", "base/alone-do", "base/hole", "base/room-door", "base/group", "base/strip", "base/wake-her", "base/loan-pay", "base/buyout", "base/call-wife", "base/crowd", "base/guest", "base/doors",
]);

/** She ties him (or leaves him tied) until `until` on the never-back clock. */
export function tie(ctx: Ctx, until: number, room?: string) {
  const b = bs(ctx.state);
  const now = stamp(ctx.state);
  const where = room ?? b.husband.tied?.room ?? BEDROOM;
  b.husband.tiedDay = ctx.state.time.day; // (terms.ts: a day spent tied is not a day he "never came near her")
  b.husband.tied = { since: b.husband.tied?.since ?? now, until, nextAt: now + ctx.rng.int(T.visitEvery[0], T.visitEvery[1]), visits: b.husband.tied?.visits ?? 0, ...(where !== BEDROOM ? { room: where } : {}) };
  ctx.state.where[HUSBAND] = where;
  if (b.day) b.day.busy = undefined;
}
export function untie(ctx: Ctx, key: string | null) {
  const b = bs(ctx.state);
  if (!b.husband.tied) return;
  const room = b.husband.tied.room;
  b.husband.tied = undefined;
  if (key) ctx.log(key);
  // from the staff room he walks back out into the hall (or, after closing, up to bed); from the bathroom into the bedroom
  if (room === STAFF) ctx.state.where[HUSBAND] = ctx.state.time.phase === "shift" ? HALL : BEDROOM;
  else if (room === BATH) ctx.state.where[HUSBAND] = BEDROOM;
  ctx.emit("husband:untied", {});
}
/** How one of her visits to a tied man ends: on the edge, ruined, or all the way. */
export function tiedOutcome(ctx: Ctx): "edge" | "ruined" | "full" {
  const b = bs(ctx.state);
  const spent = b.husband.spentDay === ctx.state.time.day || !!b.husband.caged;
  const W = T.outcome;
  const options = [
    { item: "edge" as const, weight: W.edge },
    // [24.12] (two endings a tie at most: a day on the bed had three "into nothing" and a full one within six hours)
    ...(!endingOff(ctx.state, "ruined") && !spent && (b.husband.tied?.ends ?? 0) < 2 ? [{ item: "ruined" as const, weight: W.ruined + (cruelNow(b) ? W.cruel : 0) }] : []),
    ...(!spent && (b.husband.tied?.ends ?? 0) < 2 ? [{ item: "full" as const, weight: W.full + (b.heroine.mood >= 65 ? W.goodMood : 0) }] : []),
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

const G = T.guest;
/** The man from the hall she would bring: one she has gone far with who wants her and is not busy. */
const guestFor = (state: GameState) => {
  const b = bs(state);
  return hallVisits(b.shift?.visits ?? [])
    .filter((v) => !v.away && !v.at)
    .map((v) => b.patrons[v.patron])
    .filter((p): p is NonNullable<typeof p> => !!p && !p.lender && p.memory.tier >= G.fromTier && p.memory.interest >= G.interest)
    .sort((x, y) => y.memory.tier - x.memory.tier || y.memory.interest - x.memory.interest || x.id.localeCompare(y.id))[0];
};
/** One of her visits during the shift turns into one with a guest in it. Returns false when it stays an ordinary visit. */
function guestVisit(ctx: Ctx): boolean {
  const b = bs(ctx.state);
  const h = b.heroine;
  const t = b.husband.tied!;
  if (playOff(ctx.state, "tied_guest") || (t.guests ?? 0) >= G.perTie || b.encounter || b.hole || !ctx.rng.chance(G.chance)) return false;
  const room = t.room ?? BEDROOM;
  const open = b.mode === "open";
  const tired = (h.spent ?? 0) >= content.intimacy.fatigue.enoughAt;
  const man = !tired && h.traits.openness >= G.openness && (open || h.traits.fidelity < G.fidelityBelow) ? guestFor(ctx.state) : undefined;
  const cum = b.guestCum?.day === ctx.state.time.day && (b.guestCum.inside || b.guestCum.mouth) ? b.guestCum : undefined;
  const toy = bigToy(ctx.state);
  const options = [
    ...(man && open ? [{ item: "watch" as const, weight: G.weights.watch }] : []),
    ...(man && !open ? [{ item: "blind" as const, weight: G.weights.blind }] : []),
    ...(cum && b.patrons[cum.patron] && !playOff(ctx.state, "cum_kiss") ? [{ item: "after" as const, weight: G.weights.after }] : []),
    ...(toy && !actOff(ctx.state, "dildo") ? [{ item: "toy" as const, weight: G.weights.toy }] : []),
  ];
  if (!options.length) return false;
  const kind = ctx.rng.weighted(options);
  t.guests = (t.guests ?? 0) + 1;
  const sh = b.shift;
  if (sh) {
    sh.awayUntil = Math.max(sh.awayUntil ?? 0, sh.tick + G.minutes);
    sh.wifeFreeAt = Math.max(sh.wifeFreeAt ?? 0, sh.tick + G.minutes);
    sh.interrupt = true;
  }
  t.sceneAt = ctx.state.turn;
  const r = room === STAFF ? "chair" : room === BATH ? "bath" : "bed";
  if (kind === "watch" || kind === "blind") {
    const p = man!;
    const name = { name: `@name:${p.name}` };
    const sexOk = h.traits.openness >= G.sexOpenness && !actOff(ctx.state, "sex") && ctx.rng.chance(G.sexChance);
    const how = sexOk ? "sex" : actOff(ctx.state, "blowjob") ? "handjob" : "blowjob";
    sawSize(ctx, p.size);
    p.memory.sizeKnown = true;
    const out = resolveSized(ctx, actById(how), { size: p.size, minutes: G.minutes }, p.name);
    const done = how === "sex" && out.act.id !== "sex" ? "blowjob" : how;
    p.memory.tier = Math.max(p.memory.tier, actById(done).tier);
    p.memory.acts[done] = (p.memory.acts[done] ?? 0) + 1;
    p.memory.interest = clamp(p.memory.interest + 5);
    if (out.came) p.memory.orgasms += 1;
    changeHeroine(ctx, "arousal", G.herArousal, "tied");
    if (done !== "handjob") b.guestCum = { day: ctx.state.time.day, patron: p.id, ...(done === "blowjob" || b.guestCum?.mouth ? { mouth: true } : {}), ...(done === "sex" || (b.guestCum?.day === ctx.state.time.day && b.guestCum.inside) ? { inside: true } : {}) };
    const act = done === "sex" ? "sex" : "bj";
    t.scene = `tied_${kind}_${act}${out.came ? "_cum" : ""}`; // he finished: the finish frame (scenes.yaml)
    t.with = p.id;
    if (kind === "watch") {
      // open: he sees all of it
      ctx.log(`log.tied.guest.watch.${r}`, name);
      ctx.log(`log.tied.guest.watch.${act}.${ctx.rng.int(1, 2)}`, name);
      ctx.log(`thought.tied.guest.watch.${ctx.rng.int(1, 2)}`, name, THOUGHT);
      changeHim(ctx, "arousal", G.watchArousal, "tied");
      changeConfidence(ctx, -2, "tied");
      b.power = clamp(b.power + G.power);
    } else {
      // hidden: a blindfold and "a toy"; he hears it, the truth is for the eyes that see everything
      b.secretActsToday += 1;
      ctx.log(`log.tied.guest.blind.${r}`);
      ctx.log(`log.tied.guest.blind.${act}.${ctx.rng.int(1, 2)}`);
      ctx.log(`log.tied.guest.blind.truth.${act}`, name, ["unseen"]);
      ctx.log(`thought.tied.guest.blind.${ctx.rng.int(1, 2)}`, name, THOUGHT);
      changeHim(ctx, "arousal", G.watchArousal, "tied");
      b.power = clamp(b.power + G.power / 2);
    }
    ctx.emit("tied:guest", { kind, patron: p.id, act: done, came: out.came });
  } else if (kind === "after") {
    // straight from a guest: what is left of him on her, and her husband is the one to clean it
    const p = b.patrons[cum!.patron]!;
    const name = { name: `@name:${p.name}` };
    const where = cum!.inside && !actOff(ctx.state, "facesitting") ? "inside" : "mouth";
    t.scene = `tied_after_${where}`;
    t.with = undefined;
    ctx.log(`log.tied.guest.after.${where}.${open ? "open" : "hidden"}`, name);
    ctx.log(`thought.tied.guest.after.${ctx.rng.int(1, 2)}`, name, THOUGHT);
    b.guestCum = undefined; // it is gone now
    changeHim(ctx, "arousal", G.watchArousal / 2, "tied");
    changeConfidence(ctx, -2, "tied");
    b.power = clamp(b.power + G.power);
  } else {
    // her biggest toy, in front of him: "this is what I need"
    const g = Object.values(b.patrons).filter((p) => p.memory.tier >= 7).sort((x, y) => y.size - x.size)[0];
    t.scene = "tied_toy";
    t.with = undefined;
    ctx.log(`log.tied.guest.toy.${r}`, { toy: `toy.${toy!.id}` });
    ctx.log(open && g ? "log.tied.guest.toy.like" : `log.tied.guest.toy.${ctx.rng.int(1, 2)}`, g ? { name: `@name:${g.name}` } : undefined);
    ctx.log(g ? "thought.tied.guest.toy.him" : "thought.tied.guest.toy.plain", g ? { name: `@name:${g.name}` } : undefined, THOUGHT);
    changeHeroine(ctx, "arousal", G.herArousal, "tied");
    h.orgasms += 1;
    changeHim(ctx, "arousal", G.watchArousal, "tied");
    b.power = clamp(b.power + G.power);
  }
  // and him: left on the edge, or allowed to come watching
  const end = b.husband.spentDay === ctx.state.time.day || b.husband.caged || !ctx.rng.chance(G.letHimCome) ? "edge" : "full";
  ctx.log(`log.tied.guest.end.${end}`);
  if (end === "full") applyOutcome(ctx, "full");
  ctx.emit("tied:visit", { how: end });
  return true;
}

export function registerTied(api: ModApi) {
  api.actions.gate((state, a) => !isTied(state) || !BLOCKED.has(a.type) || (a.type === "core/move" && a.actor !== HUSBAND));
  // [24.12] ...and what takes hands or legs among the things that have a spoken side too: tied to the chair in the staff room he was
  // offered "step in and stop it", "lead her away", "walk out", "sit down, watch and stroke", "join in"; tied to the bed - a hug and a
  // hand under her skirt. He can still say things: cheer, set a limit, send them elsewhere, talk.
  const HANDS = new Set(["lead_away", "leave", "watch_stroke", "join"]);
  api.actions.gate((state, a) => {
    if (!isTied(state)) return true;
    if (a.type === "base/react-stop" || a.type === "base/caught-stop") return false;
    if (a.type === "base/react" && HANDS.has(String(a.payload?.how))) return false;
    if (a.type === "base/talk" && a.payload?.group === "touch") return false;
    return true;
  });

  const who = [{ id: WIFE, role: "wife" }, { id: HUSBAND, role: "husband" }];
  /** She is free to come up: not with a guest, not out, not asleep. */
  const herFree = (state: GameState) => {
    const b = bs(state);
    // [24.12] her afternoon task counts in the afternoon only: left on the books as "away" or "solo" it kept her from coming up for the whole shift (a man tied to the chair from three to eleven saw nobody)
    const task = state.time.phase === "prep" ? b.day?.her?.task : undefined;
    if (b.encounter || b.caught || b.hole || inTown(state.where[WIFE]) || task === "away" || task === "solo") return false;
    if (state.time.phase === "night") return b.night?.herAsleep === undefined && !b.night?.sex && !b.night?.her && !b.night?.up;
    return state.time.phase === "prep" || state.time.phase === "shift";
  };
  /** One pass of the clock for a tied man: she lets him go when it is time, or comes up to play. */
  const pass = (ctx: Ctx) => {
    const b = bs(ctx.state);
    const t = b.husband.tied;
    if (!t) return;
    const now = stamp(ctx.state);
    const room = t.room ?? BEDROOM;
    if (t.scene && t.sceneAt !== undefined && ctx.state.turn - t.sceneAt > 3) {
      t.scene = undefined; // the guest has gone back down: the picture is him alone again
      t.with = undefined;
    }
    if (ctx.state.where[HUSBAND] !== room) ctx.state.where[HUSBAND] = room;
    if (now >= t.until) {
      if (ctx.state.time.phase === "night" && b.night?.herAsleep !== undefined) return; // she is asleep: in the morning
      if (b.night?.her || b.night?.sex) return; // [24.12] not in the middle of what she is doing with him ("you are free" between two beats of her sitting on his face)
      return void untie(ctx, room === STAFF ? "log.tied.untie.chair" : room === BATH ? "log.tied.untie.bath" : `log.tied.untie.${ctx.rng.int(1, 2)}`);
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
    if (ctx.state.time.phase === "shift" && guestVisit(ctx)) return;
    const how = tiedOutcome(ctx);
    // from the hall she is gone for ten minutes
    const sh = b.shift;
    if (sh) {
      sh.awayUntil = Math.max(sh.awayUntil ?? 0, sh.tick + T.visitMinutes);
      sh.wifeFreeAt = Math.max(sh.wifeFreeAt ?? 0, sh.tick + T.visitMinutes);
      sh.interrupt = true;
    }
    const room = t.room ?? BEDROOM;
    // the bed has its own lines; the chair and the towel rail one each per ending
    const r = room === STAFF ? "chair." : room === BATH ? "bath." : "";
    // [24.12] not the same visit told twice running, and her thought not at every one of them (ten visits in a day on the bed read as three lines on a loop)
    const many = how === "edge" ? 3 : 2;
    let line = ctx.rng.int(1, many);
    if (`${how}.${line}` === t.lastLine) line = (line % many) + 1;
    t.lastLine = `${how}.${line}`;
    if (how !== "edge") t.ends = (t.ends ?? 0) + 1;
    ctx.log(`log.tied.visit.${r}${how}.${line}`);
    // ("a full hall downstairs" is a thought of the shift: not at ten in the morning with the doors locked)
    let th = r === "" && !sh ? ctx.rng.int(2, 3) : ctx.rng.int(1, 3);
    if (th === t.lastThought) th = r === "" && !sh ? (th === 2 ? 3 : 2) : (th % 3) + 1;
    if (t.visits <= 1 || ctx.rng.chance(0.5)) {
      t.lastThought = th;
      ctx.log(`thought.tied.visit.${r}${th}`, undefined, THOUGHT);
    }
    applyOutcome(ctx, how);
    glance(ctx, `${SCENE[room]}_visit${how === "full" ? "_cum" : ""}`, room, who, undefined, 3, true);
    ctx.emit("tied:visit", { how });
  };
  api.events.on("prep:tick", pass);
  // he lets the rest of the afternoon go by in one move ("wait until opening"): what would have happened in it, happened
  api.events.on("phase:exit", (ctx, e) => {
    const b = bs(ctx.state);
    const t = b.husband.tied;
    if (e.payload!.phase !== "prep" || !t) return;
    const left = b.day?.left ?? 0;
    const skipped = Math.min(left, Math.max(0, t.until - stamp(ctx.state)));
    // [24.12] the lines of the skipped hours carry their own time, and a tie that ran out in them ends in them
    // (was: all stamped with the minute he started waiting, and "a couple of hours" lasted until the first tick of the shift)
    const m0 = ctx.state.time.minute;
    const n = Math.min(3, Math.floor(skipped / T.visitEvery[1]));
    for (let i = 0; i < n && b.husband.tied; i++) {
      ctx.state.time.minute = m0 + Math.round(((i + 1) * skipped) / (n + 1));
      visit(ctx);
    }
    if (b.husband.tied && t.until - stamp({ ...ctx.state, time: { ...ctx.state.time, minute: m0 } } as GameState) <= left) {
      ctx.state.time.minute = m0 + skipped;
      const room = t.room ?? BEDROOM;
      untie(ctx, room === BATH ? "log.tied.untie.bath" : `log.tied.untie.${ctx.rng.int(1, 2)}`);
    }
    ctx.state.time.minute = m0;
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
      // (a day off has no shift to lie through: then it is a few hours)
      const shift = longer && b.power >= T.shiftPower && ctx.rng.chance(T.shiftShare) && !isDayOff(ctx.state);
      if (b.husband.tied) {
        if (!longer) return void untie(ctx, "log.tied.untie.morning");
        tie(ctx, shift ? closing : now + ctx.rng.int(T.hours[0], T.hours[1]) * 60);
        ctx.log(shift ? "log.tied.stays.shift" : "log.tied.stays.hours"); // kept where he lay: the bed
        ctx.log("thought.tied.stays", undefined, THOUGHT);
        return;
      }
      // [24.12] (not on the morning he woke from his own dream "and she was already up": she does not also strap him down "before he is properly awake")
      if (!on || b.husband.caged || b.husband.wetDay === ctx.state.time.day || b.day?.her?.task === "rest" || b.power < T.dayPower || !ctx.rng.chance(T.morningChance)) return;
      // a fresh tie of the day: the staff room for a shift (he is at hand there), the bathroom for a few hours, otherwise the bed
      const room = shift ? (ctx.rng.chance(T.rooms.staff) ? STAFF : BEDROOM) : ctx.rng.chance(T.rooms.bath) ? BATH : BEDROOM;
      // [24.12] the chair in the staff room is "before opening": she does it when the afternoon ends, not at nine in the morning
      // (it was fourteen hours on a chair, with "let him lie there, upstairs" for a thought)
      if (room === STAFF) return void (b.chairDay = ctx.state.time.day);
      tie(ctx, shift ? closing : now + ctx.rng.int(T.hours[0], T.hours[1]) * 60, room);
      b.power = clamp(b.power + T.power);
      ctx.log(shift ? "log.tied.morning.shift" : room === BATH ? "log.tied.morning.bath" : "log.tied.morning.hours");
      ctx.log("thought.tied.stays", undefined, THOUGHT);
    },
    -35,
  );
  api.events.on(
    "phase:enter",
    (ctx, e) => {
      const b = bs(ctx.state);
      if (e.payload!.phase !== "shift" || b.chairDay !== ctx.state.time.day) return;
      b.chairDay = undefined;
      // (only a man who is there to be led to the chair, and a wife who is there to lead him)
      if (b.husband.tied || b.husband.caged || inTown(ctx.state.where[HUSBAND]) || inTown(ctx.state.where[WIFE]) || b.night?.sex || playOff(ctx.state, "tied") || flagOff(ctx.state, "her_lead")) return;
      tie(ctx, ctx.state.time.day * 1440 + (content.balance.shift.opensAt + content.balance.shift.hours) * 60 + 5, STAFF);
      b.power = clamp(b.power + T.power);
      ctx.log("log.tied.morning.chair");
      ctx.log("thought.tied.stays.chair", undefined, THOUGHT);
    },
    -80,
  );
  // the phase changes around him: he stays where he lies
  api.events.on("phase:enter", (ctx) => void (isTied(ctx.state) && (ctx.state.where[HUSBAND] = tiedRoom(ctx.state))), -200);
  // the cafe closes with him in the staff room: she lets him go there (in the bathroom an afternoon tie never reaches the night; if it did, she moves him to the bed)
  api.events.on("phase:exit", (ctx, e) => {
    const t = bs(ctx.state).husband.tied;
    if (!t || e.payload!.phase !== "shift" || !t.room) return;
    if (t.room === STAFF) return void untie(ctx, "log.tied.untie.chair");
    t.room = undefined;
    ctx.state.where[HUSBAND] = BEDROOM;
  }, 25);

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

  // [24.12] a guest by the tied man (or her toy, or what a guest left) outranks the hall's small moments for the eyes that see everything:
  // for those minutes she is with him, not at the tables (was: "serving" in the hall stayed the picture)
  api.scenes.register({
    id: "base.tied.guest",
    priority: 75,
    match(state) {
      const b = bs(state);
      const t = b.husband.tied;
      const room = t?.room ?? BEDROOM;
      if (!t || !t.scene || t.sceneAt === undefined || state.turn - t.sceneAt > 3 || state.where[HUSBAND] !== room || b.night?.sex || b.night?.her) return null;
      const with_ = t.with && b.patrons[t.with] ? [{ id: t.with, role: "patron" }] : [];
      return { type: t.scene, location: room, participants: [{ id: WIFE, role: "wife" }, { id: HUSBAND, role: "husband" }, ...with_] };
    },
  });
  api.scenes.register({
    id: "base.tied",
    priority: 15,
    match(state) {
      const b = bs(state);
      const t = b.husband.tied;
      const room = t?.room ?? BEDROOM;
      if (!t || state.where[HUSBAND] !== room || b.night?.sex || b.night?.her) return null;
      if (state.where[WIFE] === BEDROOM && room === BEDROOM && state.time.phase === "night") return null; // the night's own picture
      // a guest scene by him is shown for a few moves
      if (t.scene && t.sceneAt !== undefined && state.turn - t.sceneAt <= 3) {
        const with_ = t.with && b.patrons[t.with] ? [{ id: t.with, role: "patron" }] : [];
        return { type: t.scene, location: room, participants: [{ id: WIFE, role: "wife" }, { id: HUSBAND, role: "husband" }, ...with_] };
      }
      return { type: room === BEDROOM ? "tied_left" : `${SCENE[room]}_left`, location: room, participants: [{ id: HUSBAND, role: "husband" }] };
    },
  });

  api.invariants.add("tied", (s) => {
    const t = bs(s).husband.tied;
    if (t && s.where[HUSBAND] !== (t.room ?? BEDROOM)) return "he is tied and somewhere else";
    if (t?.room === STAFF && s.time.phase !== "shift" && s.time.phase !== "prep") return "tied in the staff room outside the cafe's day";
    if (t && t.until < t.since) return "tied until before it began";
    return null;
  });
}
