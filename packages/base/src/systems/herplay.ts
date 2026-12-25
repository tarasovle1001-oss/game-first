// Her games with him (12.12, plan: claude/tavern-femdom-plan.md): femdom tied to NTR, on top of what was there (her nights in secrecy.ts,
// the bed, the cage). Content and numbers: play.yaml. Every game and every thing from the shops is under a kink switch (kinks.ts playOff).
//   evening - some time after closing she starts a game of her own: the ruler, the little finger, the laugh, the bored hand, him next to a guest
//   after   - what she says when he goes soft or is gone in a moment (pity, a laugh, a snap, her hand, "a guest would not have")
//   sleep   - she uses him while he sleeps, or wakes him to the edge and goes back to sleep
//   morning - he wakes hard, the lock is checked, the count of last night is read out
//   and the long evening itself: tea, a series, "how was your evening", and what she says on a quiet evening.
// The games run on the machinery of her nights (b.night.her: start, two beats, the end - secrecy.ts), so the waits, the picture and "he walks out" work the same.
import type { Ctx, GameState, ModApi } from "@tc/core";
import { actOf, content } from "../content";
import { bs, clamp, HUSBAND, WIFE } from "../state";
import { addMoney } from "./economy";
import { glance } from "./glance";
import { changeHeroine } from "./heroine";
import { cruelNow } from "./hernight";
import { actOff, flagOff, playOff } from "./kinks";
import { feel } from "./mind";
import { changeConfidence } from "./nerve";
import { inTown, isDayOff } from "./places";
import { passPrep } from "./day";
import { changeHim, himOf, onNightMinute, passNight } from "./rhythm";
import { resolveSized } from "./taking";
import { applyOutcome, stamp, tie, tiedOutcome } from "./tied";

export const USE_ITEM = "base/use-item";
export const TOGETHER = "base/together";
const P = content.play;
const BEDROOM = "home.bedroom";
type Kind = (typeof P.kinds)[number];
type End = Kind["end"];
const kindById = new Map(P.kinds.map((k) => [k.id, k]));
const goodById = new Map(P.goods.map((g) => [g.id, g]));
/** One of the games of play.yaml (as opposed to her older nights: fd_tease and the like). */
export const isPlayKind = (id: string | undefined) => !!id && kindById.has(id);
const THOUGHT = ["unseen", "thought"];
const SCENE_IDS = new Set(content.scenes.map((x) => x.id));

// --- things from the shops ---------------------------------------------------------------------------
export const hasItem = (state: GameState, id: string) => (bs(state).items?.[id] ?? 0) > 0;
/** One dose gone (a thing that is not used up stays). */
function useDose(ctx: Ctx, id: string) {
  const b = bs(ctx.state);
  const g = goodById.get(id);
  if (!g || g.doses === 0 || !b.items?.[id]) return;
  b.items[id] -= 1;
  if (b.items[id]! <= 0) delete b.items[id];
}
function gain(ctx: Ctx, id: string) {
  const b = bs(ctx.state);
  const g = goodById.get(id)!;
  b.items = b.items ?? {};
  b.items[id] = g.doses === 0 ? 1 : (b.items[id] ?? 0) + g.doses;
}
/** What he can buy where he stands: the things that are his to buy, not owned already (or run low). */
export function goodsToBuy(state: GameState): { id: string; price: number }[] {
  const b = bs(state);
  const here = state.where[HUSBAND];
  return P.goods
    .filter((g) => g.who !== "her" && g.shop === here && !playOff(state, g.id) && b.money >= g.price && (g.doses === 0 ? !hasItem(state, g.id) : (b.items?.[g.id] ?? 0) <= g.doses))
    .map((g) => ({ id: g.id, price: g.price }));
}
export function buyGood(ctx: Ctx, id: string) {
  const g = goodById.get(id)!;
  addMoney(ctx, -g.price, "item");
  gain(ctx, id);
  ctx.log(`log.buy.item.${id}`);
  ctx.emit("bought", { kind: "item", id });
}

// --- who was there today ------------------------------------------------------------------------------
/** A guest finished in her today: in her mouth or in her (`inside`: in her only). The man it went furthest with. */
function cameIn(state: GameState, inside: boolean) {
  const g = bs(state).guestCum;
  return g && g.day === state.time.day && bs(state).patrons[g.patron] && (g.inside || (!inside && g.mouth)) ? { id: g.patron } : null;
}
/** The guest it went furthest with on that day (her hand on him and further), if any. */
function guestOf(state: GameState, day = state.time.day) {
  const b = bs(state);
  const page = b.diary?.find((d) => d.day === day);
  let best: { id: string; tier: number; times: number } | null = null;
  for (const [who, acts] of Object.entries(page?.with ?? {})) {
    if (who === HUSBAND || !b.patrons[who]) continue;
    let tier = 0;
    let times = 0;
    for (const [a, n] of Object.entries(acts)) {
      const t = actOf(a)?.tier ?? 0;
      if (t >= 5) times += n;
      tier = Math.max(tier, t);
    }
    if (tier >= 5 && (!best || tier > best.tier || (tier === best.tier && times > best.times))) best = { id: who, tier, times };
  }
  return best;
}
const nameOf = (state: GameState, id: string) => `@name:${bs(state).patrons[id]!.name}`;
/** The biggest toy in her drawer, if it is bigger than he is. */
export const bigToy = (state: GameState) => {
  const b = bs(state);
  if (flagOff(state, "toy_buy")) return undefined;
  const t = content.day.shop.toys.filter((x) => b.toys.includes(x.id) && x.size > b.husband.size + 1).sort((x, y) => y.size - x.size)[0];
  return t;
};
const meets = (state: GameState, k: Kind) => {
  const b = bs(state);
  return k.needs.every((n) =>
    n === "free" ? !b.husband.caged : n === "hard" ? b.husband.spentDay !== state.time.day && (b.night?.had ?? 0) === 0 : n === "guest" ? !!guestOf(state) : n === "cameIn" ? !!cameIn(state, false) : n === "cameMouth" ? !!cameIn(state, false) && !!b.guestCum?.mouth : n === "cameInside" ? !!cameIn(state, true) : n === "told" ? b.mode === "open" : n === "secret" ? b.mode !== "open" : n === "toy" ? !!bigToy(state) : n === "gel" ? hasItem(state, "enhancer_gel") : n === "loving" ? b.heroine.marriage.desire >= 50 : n === "anytoy" ? b.toys.length > 0 && !flagOff(state, "toy_buy") : n === "cageable" ? !flagOff(state, "cage") && !b.husband.caged : n === "tieable" ? !playOff(state, "tied") && !b.husband.tied : n === "sauna" ? b.upgrades.includes("sauna") : n === "dilators" ? hasItem(state, "dilator_set") && (b.husband.dilator ?? 0) < P.dilators.steps : n === "hypno" ? hasItem(state, "hypno_book") : n === "trance2" ? (b.husband.trance ?? 0) >= 2 : n === "trance3" ? (b.husband.trance ?? 0) >= 3 : true,
  );
};
/** A game she could play now: her lead is on, the switch is on, she has the say for it, and what it needs is there. */
const openKind = (state: GameState, k: Kind) => !(k.workday && isDayOff(state)) && (k.needs.includes("secret") || k.needs.includes("loving") || !flagOff(state, "her_lead")) && !(k.act && actOff(state, k.act)) && !bs(state).husband.tied && !playOff(state, k.id) && bs(state).power >= k.power && meets(state, k); // (what she keeps secret is not "her lead")

/** What a game (or her answer) comes to. */
function applyEnd(ctx: Ctx, end: End, reason: string) {
  const b = bs(ctx.state);
  if (end.power) b.power = clamp(b.power + end.power);
  if (end.confidence) changeConfidence(ctx, end.confidence, reason);
  if (end.arousal) changeHim(ctx, "arousal", end.arousal, reason);
  if (end.mood) changeHeroine(ctx, "mood", end.mood, reason);
  if (end.contempt) feel(ctx, "contempt", end.contempt, 1, reason);
  if (end.pity) feel(ctx, "pity", end.pity, 1, reason);
  if (end.comes) hisTouch(ctx, reason);
}
/** He comes from her hand alone: that is all of him for today. */
function hisTouch(ctx: Ctx, from: string) {
  const b = bs(ctx.state);
  b.husband.spentDay = ctx.state.time.day;
  b.denied = -1;
  b.husband.cumOn = content.look.marks.onHim;
  ctx.emit("husband:came_touch", { from });
}
/** Nothing else is going on between them right now: the two of them, awake, in one room. */
const quiet = (state: GameState) => {
  const b = bs(state);
  const n = b.night;
  return state.time.phase === "night" && !!n && !n.sex && !n.her && !n.watch && !n.up && !n.rest?.wants && n.herAsleep === undefined && !n.himAsleep && !b.complaint && !b.approach && !b.caught && state.where[HUSBAND] === state.where[WIFE];
};

// --- what he earns (13.12, Alexey: "rewards as in the castle") ---------------------------------------
const rewardsOn = (state: GameState) => !flagOff(state, "her_lead") && bs(state).power >= P.reward.power && P.kinds.some((k) => k.when === "reward" && !playOff(state, k.id) && !(k.act && actOff(state, k.act)));
/** He has earned one: she remembers it until she pays (the last reason is the one she names). */
function earn(ctx: Ctx, why: "came" | "served" | "quiet") {
  if (!rewardsOn(ctx.state)) return;
  bs(ctx.state).merit = { why, day: ctx.state.time.day };
}
/** Why she rewards him tonight, if she does: what he earned (certain if she promised it over breakfast), or now and then a gift. */
function rewardWhy(ctx: Ctx): string | null {
  const b = bs(ctx.state);
  const R = P.reward;
  if (!rewardsOn(ctx.state) || (b.owes ?? 0) > 0) return null; // what he owes her comes first
  const mood = b.heroine.mood;
  if (b.merit) return b.rewardDue === ctx.state.time.day || (mood >= R.mood && ctx.rng.chance(R.chance)) ? b.merit.why : null;
  return mood >= R.giftMood && ctx.rng.chance(R.giftChance) ? "gift" : null;
}
/** What a game's opening line is told with: a guest's name, a toy, the session of her course. */
function paramsOf(state: GameState, k: Kind): Record<string, string | number> | undefined {
  const g = k.id.startsWith("cum_") ? cameIn(state, false) : guestOf(state);
  const toy = bigToy(state);
  if ((k.id === "sph_compare_guest" || k.id.startsWith("cum_")) && g) return { name: nameOf(state, g.id) };
  if (k.id === "sph_toy_compare" && toy) return { toy: `toy.${toy.id}` };
  if (k.id === "dilator_course") return { n: (bs(state).husband.dilator ?? 0) + 1, of: P.dilators.steps };
  return undefined;
}

/** She starts one of her games: from here secrecy.ts plays its beats by the night's clock. */
function startGame(ctx: Ctx, kind: string, params?: Record<string, string | number>) {
  const b = bs(ctx.state);
  const n = b.night!;
  n.scene = kind;
  n.asked = true; // tonight is hers
  n.wants = false;
  n.herAsleep = undefined;
  n.her = { kind, at: n.minute ?? 0, said: 0 };
  b.playLast = [...(b.playLast ?? []), kind].slice(-P.evening.remember);
  ctx.log(`log.lead.${kind}.start`, params);
  // (her thought about it comes with the last beat - "lead:ended" below: most of them look back at how it went)
  if (kindById.get(kind)?.phone) phoneLine(ctx);
  ctx.emit("lead", { kind });
}
/** [13.12 Alexey] She has her phone in her hand while it goes on: what is on the screen. Before there has been anyone - other men to look at;
 * once there has been a guest - his messages and photos: aloud when nothing is hidden (some of the time), otherwise her thought. */
function phoneLine(ctx: Ctx) {
  const b = bs(ctx.state);
  const F = P.phone;
  const man = Object.values(b.patrons)
    .filter((p) => p.memory.tier >= F.tier)
    .sort((x, y) => Number(y.memory.hasNumber) - Number(x.memory.hasNumber) || y.memory.tier - x.memory.tier || x.id.localeCompare(y.id))[0];
  if (!man) return void ctx.log(`thought.phone.plain.${ctx.rng.int(1, F.plain)}`, undefined, THOUGHT);
  const name = { name: nameOf(ctx.state, man.id) };
  if (b.mode === "open" && ctx.rng.chance(F.aloudChance)) ctx.log(`log.phone.aloud.${ctx.rng.int(1, F.aloud)}`, name);
  else ctx.log(`thought.phone.cheat.${ctx.rng.int(1, F.cheat)}`, name, THOUGHT);
}
function pickKind(ctx: Ctx, when: Kind["when"]): Kind | undefined {
  const open = P.kinds.filter((k) => k.when === when && k.weight > 0 && openKind(ctx.state, k));
  if (open.length === 0) return undefined;
  const last = bs(ctx.state).playLast ?? [];
  const fresh = open.filter((k) => !last.includes(k.id));
  return ctx.rng.weighted((fresh.length > 0 ? fresh : open).map((k) => ({ item: k, weight: k.weight })));
}

/** Her mood about a man who has just failed her: decides which words she has for it. */
type Mood = "laugh" | "angry" | "pity" | "guest";
function moodAbout(ctx: Ctx, kindly: boolean): Mood | null {
  const b = bs(ctx.state);
  const h = b.heroine;
  const A = P.after;
  const options: { item: Mood; weight: number }[] = [];
  if (!kindly && !playOff(ctx.state, "after_guest") && b.mode === "open" && b.power >= 25 && guestOf(ctx.state)) options.push({ item: "guest", weight: 4 });
  if (!kindly && !playOff(ctx.state, "after_laugh") && (b.power >= A.laughPower || cruelNow(b))) options.push({ item: "laugh", weight: 3 });
  if (!kindly && !playOff(ctx.state, "after_angry") && (h.frustration >= A.angryFrustration || h.marriage.resent >= A.angryResent)) options.push({ item: "angry", weight: 3 });
  if (!playOff(ctx.state, "after_pity")) options.push({ item: "pity", weight: kindly ? 4 : 2 });
  return options.length > 0 ? ctx.rng.weighted(options) : null;
}

/** [25.12] The pace slider as a multiplier: 0 -> x0.25, 25 -> x0.5, 50 -> x1, 75 -> x2, 100 -> x4. */
export const paceOf = (state: GameState): number => Math.pow(2, ((bs(state).pace ?? 50) - 50) / 25);
export function registerHerPlay(api: ModApi) {
  // === things from the shops ===========================================================================
  // she brings one home from a trip to the shops, from her own purse: at most one thing a trip
  api.events.on("her:browsed", (ctx) => {
    const b = bs(ctx.state);
    const h = b.heroine;
    const H = P.use.herBuys;
    if (!ctx.rng.chance(H.chance)) return;
    const upstairs = Object.values(b.lodgers).some((l) => (b.patrons[l.patron]?.memory.tier ?? 0) >= content.balance.hotel.nightVisitTier);
    const wants = [
      !flagOff(ctx.state, "her_lead") && (b.power >= H.sleeping_pills.power || (upstairs && h.traits.fidelity < 50)) ? "sleeping_pills" : null,
      !flagOff(ctx.state, "her_lead") && b.power >= H.enhancer_gel.power ? "enhancer_gel" : null,
      !flagOff(ctx.state, "her_lead") && b.power >= H.dilator_set.power && !actOff(ctx.state, "dildo_him") ? "dilator_set" : null,
      !flagOff(ctx.state, "her_lead") && b.power >= H.hypno_book.power ? "hypno_book" : null,
      h.traits.openness >= H.arousal_drops.openness ? "arousal_drops" : null,
    ].filter((id): id is string => !!id && !playOff(ctx.state, id) && !hasItem(ctx.state, id) && b.purse >= goodById.get(id)!.price);
    const id = wants[0];
    if (!id) return;
    b.purse -= goodById.get(id)!.price;
    gain(ctx, id);
    // the pills are never shown to him; the rest she does not hide once nothing is hidden
    ctx.log(`log.her.buys.item.${id}`, undefined, b.mode === "open" && id !== "sleeping_pills" ? undefined : ["unseen"]);
    ctx.emit("her:bought", { kind: "item", id });
  });
  // the drops: before the evening, when she feels like an easier one
  api.events.on("shift:start", (ctx) => {
    const b = bs(ctx.state);
    const D = P.use.drops;
    if (!hasItem(ctx.state, "arousal_drops") || playOff(ctx.state, "arousal_drops") || b.heroine.traits.openness < D.openness || !ctx.rng.chance(D.shiftChance)) return;
    useDose(ctx, "arousal_drops");
    changeHeroine(ctx, "arousal", D.arousal, "drops");
    ctx.log("log.drops.shift", undefined, b.mode === "open" ? undefined : ["unseen"]);
  });
  // the pump wears off by the morning
  api.events.on("phase:enter", (ctx, e) => {
    const hu = bs(ctx.state).husband;
    if (e.payload!.phase !== "prep" || !hu.pumped || hu.pumped.day >= ctx.state.time.day) return;
    hu.size -= hu.pumped.cm;
    hu.pumped = undefined;
  }, 60);
  // she notices the pump the first time they are at it that day
  api.events.on("bed:started", (ctx) => {
    const b = bs(ctx.state);
    const hu = b.husband;
    if (hu.pumped?.day !== ctx.state.time.day || hu.pumpSeen === ctx.state.time.day) return;
    hu.pumpSeen = ctx.state.time.day;
    const mocks = b.power >= 30 && !flagOff(ctx.state, "her_lead") && !playOff(ctx.state, "sph_laugh");
    ctx.log(mocks ? "log.pump.seen.mock" : "log.pump.seen.kind");
    if (mocks) {
      b.power = clamp(b.power + P.use.pump.power);
      changeConfidence(ctx, -P.use.pump.confidence, "pump");
    } else changeHeroine(ctx, "mood", 1, "pump");
  });
  api.actions.register({
    id: USE_ITEM,
    labelKey: "action.use_item",
    describe: (a) => ({ key: `action.use_item.${a.payload!.id}`, params: { minutes: P.use.pump.minutes } }),
    enumerate(state) {
      const b = bs(state);
      const hu = b.husband;
      const day = state.time.day;
      if (state.time.phase === "summary" || b.night?.sex || b.night?.her || b.night?.watch || b.caught || b.encounter || b.complaint || hu.caged || inTown(state.where[HUSBAND])) return [];
      if (state.time.phase === "shift") return [];
      if (state.time.phase === "prep" && (!b.day || b.day.busy)) return [];
      const out: { type: string; payload: Record<string, string | number> }[] = [];
      if (hasItem(state, "delay_spray") && hu.sprayDay !== day) out.push({ type: USE_ITEM, payload: { id: "delay_spray" } });
      const room = state.time.phase === "prep" ? (b.day?.left ?? 0) > P.use.pump.minutes : true;
      if (hasItem(state, "pump") && hu.pumped?.day !== day && room) out.push({ type: USE_ITEM, payload: { id: "pump" } });
      return out;
    },
    apply(ctx, a) {
      const b = bs(ctx.state);
      const hu = b.husband;
      const id = a.payload!.id as string;
      if (id === "delay_spray") {
        hu.sprayDay = ctx.state.time.day;
        useDose(ctx, id);
        ctx.log("log.use.delay_spray", { left: b.items?.[id] ?? 0 });
        if (ctx.state.time.phase === "night") passNight(ctx, 2);
        else passPrep(ctx, 2);
        return;
      }
      const U = P.use.pump;
      hu.pumped = { day: ctx.state.time.day, cm: U.cm };
      hu.size += U.cm;
      ctx.log("log.use.pump", { cm: U.cm });
      if (ctx.state.time.phase === "night") passNight(ctx, U.minutes);
      else passPrep(ctx, U.minutes);
    },
  });

  // === the evening: her plans for tonight ==============================================================
  api.events.on(
    "phase:enter",
    (ctx, e) => {
      const b = bs(ctx.state);
      const n = b.night;
      if (e.payload!.phase !== "night" || !n) return;
      const E = P.evening;
      n.play = { at: ctx.rng.int(E.from, E.to), ...(n.play?.sure ? { sure: true } : {}) }; // sure: a night she would have led the old way, left to these games (secrecy.ts)
      // the pills: on a night she has plans of her own he gets one in his tea
      const U = P.use.pills;
      const upstairs = Object.values(b.lodgers).some((l) => (b.patrons[l.patron]?.memory.tier ?? 0) >= content.balance.hotel.nightVisitTier);
      const plans = (b.power >= U.power && P.kinds.some((k) => k.when === "sleep" && openKind(ctx.state, k))) || (upstairs && b.heroine.traits.fidelity < 50);
      if (hasItem(ctx.state, "sleeping_pills") && !playOff(ctx.state, "sleeping_pills") && !flagOff(ctx.state, "her_lead") && plans && ctx.rng.chance(U.chance)) {
        useDose(ctx, "sleeping_pills");
        n.play.drugged = true;
        n.play.rolled = true; // [24.12] tonight she is waiting for him to fall asleep: no evening game of hers on top of the pill ("on your knees" to a man she has just drugged)
        ctx.log("log.pills.slipped", undefined, ["unseen"]);
      } else if (plans && (b.husband.trance ?? 0) >= 3 && !playOff(ctx.state, "hypno_sleep") && !flagOff(ctx.state, "her_lead") && ctx.rng.chance(P.hypno.sleepChance)) {
        // [13.12] no pill needed: a snap of her fingers and he sleeps the night through
        n.play.drugged = true;
        n.play.rolled = true;
        n.play.drowsy = true;
        changeHim(ctx, "energy", P.use.pills.energy, "hypno");
        ctx.log("log.hypno.sleep_snap");
        ctx.log("thought.hypno.sleep_snap", undefined, THOUGHT);
      }
      // the drops, on a night she wants him
      const D = P.use.drops;
      if (n.wants && hasItem(ctx.state, "arousal_drops") && !playOff(ctx.state, "arousal_drops") && ctx.rng.chance(D.nightChance)) {
        useDose(ctx, "arousal_drops");
        changeHeroine(ctx, "arousal", D.arousal, "drops");
        // [25.12] on an evening she cannot look him in the eye (secrecy.ts: log.hint.guilty) she does not look at him over the cup either
        ctx.log(ctx.state.log.slice(-8).some((e) => e.key === "log.hint.guilty" && e.day === ctx.state.time.day) ? "log.drops.night.quiet" : "log.drops.night");
      }
    },
    -50, // after the night itself has been set up (marriage.ts, secrecy.ts)
  );
  onNightMinute((ctx) => {
    const b = bs(ctx.state);
    const n = b.night;
    const pl = n?.play;
    if (!n || !pl) return;
    const minute = n.minute ?? 0;
    // the pill takes hold
    if (pl.drugged && !pl.drowsy && minute >= P.use.pills.drowsyAt && !n.sex) {
      pl.drowsy = true;
      changeHim(ctx, "energy", P.use.pills.energy, "pills");
      ctx.log("log.pills.drowsy");
    }
    // --- a game of hers, some time after closing ---
    if (!pl.rolled && minute >= (pl.at ?? 0)) {
      const did = n.asked || n.herAsleep !== undefined || n.himAsleep; // her night has been (or he has asked and been answered), or the day is over
      // not now: a talk, a scene, she wants him, they have just been at it and are still lying there, he is out of the room - a little later
      if (!did && (!quiet(ctx.state) || n.wants || n.rest)) {
        if (minute > P.evening.to + 90) pl.rolled = true;
        else pl.at = minute + 10;
      } else {
        pl.rolled = true;
        const E = P.evening;
        // a guest finished in her today: first of all she may bring that home (its own chance, no "night after" cut)
        const secretOk = b.mode === "open" || b.heroine.traits.fidelity < E.cumSecretFidelity;
        if (!did && secretOk && cameIn(ctx.state, false) && ctx.rng.chance(E.cum)) {
          const ck = pickKind(ctx, "cum");
          const g = cameIn(ctx.state, false);
          if (ck && g) {
            b.playDay = ctx.state.time.day;
            return void startGame(ctx, ck.id, { name: nameOf(ctx.state, g.id) });
          }
        }
        // what he has earned (or a gift): he is allowed to come tonight
        const why = did ? null : rewardWhy(ctx);
        const rk = why ? pickKind(ctx, "reward") : undefined;
        if (why && rk) {
          b.playDay = ctx.state.time.day;
          b.merit = undefined;
          b.rewardDue = undefined;
          ctx.log(`log.reward.why.${why}`);
          return void startGame(ctx, rk.id);
        }
        const again = b.playDay !== undefined && ctx.state.time.day - b.playDay <= 1 ? E.again : 1;
        if (!did && (pl.sure || ctx.rng.chance(Math.min(E.max, E.chanceBase + b.power * E.chancePerPower) * again))) {
          let k = pickKind(ctx, "evening");
          const gel = kindById.get("one_stroke_gel");
          if (k?.touch && gel && openKind(ctx.state, gel) && ctx.rng.chance(P.use.gel.chance)) {
            k = gel;
            useDose(ctx, "enhancer_gel");
          }
          if (k) {
            b.playDay = ctx.state.time.day;
            startGame(ctx, k.id, paramsOf(ctx.state, k));
            return;
          }
        }
      }
    }
    // --- while he sleeps ---
    if (n.himAsleep && !pl.sleepDone && !n.sex && !n.her && !n.up && !n.watch) {
      if (pl.sleepAt === undefined) pl.sleepAt = minute + ctx.rng.int(P.sleep.from, P.sleep.to);
      else if (minute >= pl.sleepAt) return void sleepGame(ctx, false);
    }
    // --- a quiet evening: she says something now and then ---
    if (quiet(ctx.state) && !n.wants && !pl.sleepDone && !n.himAsleep) { // (not in the small hours after she woke him for her own use)
      const C = P.chatter;
      if (pl.chatHold) {
        pl.chatHold = false;
        pl.chatAt = Math.max(pl.chatAt ?? 0, minute + 30);
      }
      if (pl.chatAt === undefined) pl.chatAt = minute + C.every;
      else if (minute >= pl.chatAt) {
        pl.chatAt = minute + C.every + ctx.rng.int(0, 15);
        eveningLine(ctx);
      }
    }
  });
  /** What she says, or only thinks, on a quiet evening. */
  const eveningLine = (ctx: Ctx) => {
    const b = bs(ctx.state);
    const C = P.chatter;
    const guest = guestOf(ctx.state);
    const pools: { id: "plain" | "guest" | "power" | "dayoff"; n: number }[] = [{ id: "plain", n: C.plain }, { id: "plain", n: C.plain }];
    // (in a hidden marriage her thoughts of the guest are "he sits there and knows nothing": not on an evening she has just told him)
    // [24.12] ...and in any marriage: he has just said "not again" and she lowered her head - no "he was on form tonight" an hour later
    const scolded = b.retroSaid?.day === ctx.state.time.day && b.retroSaid.say === "dont";
    const sore = b.complainedOf?.day === ctx.state.time.day && b.complainedOf.patron === guest?.id; // ("he would not take a no" - not "he was on form tonight")
    if (guest && !scolded && !sore && !(b.mode !== "open" && b.retroDay === ctx.state.time.day)) pools.push({ id: "guest", n: C.guest }, { id: "guest", n: C.guest });
    if (b.power >= 25 && !flagOff(ctx.state, "her_lead") && !b.night?.play?.drugged) pools.push({ id: "power", n: C.power }); // (no errands for a man she wants asleep)
    if (isDayOff(ctx.state)) pools.push({ id: "dayoff", n: C.dayoff });
    const said = (b.eveSaid = b.eveSaid ?? []);
    for (let i = 0; i < 6; i++) {
      const pool = ctx.rng.pick(pools);
      // about a guest she speaks aloud only when nothing is hidden; otherwise it stays a thought
      const aloud = pool.id !== "guest" || b.mode === "open";
      const key = `log.eve.${pool.id}${aloud ? "" : ".thought"}.${ctx.rng.int(1, pool.n)}`;
      if (said.includes(key)) continue;
      if (isDayOff(ctx.state) && /^log\.eve\.plain\.[245]$/.test(key)) continue; // [24.12] "closing earlier was a good idea", "what played in the hall all evening", "my feet are humming": lines of a working day
      // [24.12] she asked to be taken out and was not: no "it was a good day" and no "on Sundays I remember we are married" that evening
      if (/^log\.eve\.dayoff\.[12]$/.test(key) && b.sundayOut?.day === ctx.state.time.day) continue; // (nor after a Sunday she spent with another man)
      if (/^log\.eve\.dayoff\.[12]$/.test(key) && b.sundayAsk === ctx.state.time.day && !b.day?.done.some((d) => d.startsWith("date_") || d === "date")) continue;
      said.push(key);
      if (said.length > 8) said.shift();
      return void ctx.log(key, guest && pool.id === "guest" ? { name: nameOf(ctx.state, guest.id) } : undefined, aloud ? undefined : THOUGHT);
    }
  };
  /** While he sleeps: she takes what she wants of him, or wakes him to the edge. `late`: the night is ending and it had not come to it yet. */
  const sleepGame = (ctx: Ctx, late: boolean) => {
    const b = bs(ctx.state);
    const n = b.night;
    const pl = n?.play;
    if (!n || !pl || pl.sleepDone) return;
    pl.sleepDone = true;
    const h = b.heroine;
    const S = P.sleep;
    if (ctx.state.where[HUSBAND] !== BEDROOM || (h.spent ?? 0) >= content.intimacy.fatigue.enoughAt) return;
    // a man with a room upstairs, asleep: some nights it is his door she opens
    if (lodgerNight(ctx, late)) return;
    if (!ctx.rng.chance(Math.min(S.max, S.chanceBase + h.frustration * S.perFrustration + b.power * S.perPower + Math.max(0, h.marriage.desire - 50) * S.perDesire + (pl.drugged ? 0.25 : 0)))) return;
    const canWake = !late && !pl.drugged; // otherwise he sleeps through whatever it is
    // [24.12] "Not in the mood" three times, "how many times can he ask" - and at four in the morning her mouth is on him because "she felt like it":
    // on a night she turned him down, the gentle things are not what wakes him
    const turnedDown = (n.asks ?? 0) > 0 && (n.had ?? 0) === 0;
    const options = P.kinds.filter((k) => k.when === "sleep" && openKind(ctx.state, k) && !(!canWake && k.wakes === "always") && !(turnedDown && k.needs.includes("loving")));
    if (options.length === 0) return;
    const last = b.playLast ?? [];
    const fresh = options.filter((k) => !last.includes(k.id));
    const k = ctx.rng.weighted((fresh.length > 0 ? fresh : options).map((x) => ({ item: x, weight: x.weight })));
    const through = k.wakes === "never" || (k.wakes !== "always" && (!canWake || !ctx.rng.chance(S.wakes)));
    if (through) {
      // nobody but her knows: the player who watches everything reads it, and in the morning something is a little off
      ctx.log(`log.sleepuse.${k.id}`, undefined, ["unseen"]);
      ctx.log(`thought.play.${k.id}`, undefined, THOUGHT);
      const { confidence: _c, arousal: _a, ...rest } = k.end; // what he does not know does nothing to him
      void _c, void _a;
      applyEnd(ctx, rest, k.id);
      if (k.id === "night_use_ride" || k.id === "night_sleep_grind") rideRelief(ctx);
      if (k.id === "night_sleep_cage_on") b.husband.caged = { day: ctx.state.time.day };
      if (k.id === "night_sleep_tie") tie(ctx, stamp(ctx.state) + 24 * 60); // the morning decides how long (tied.ts)
      b.usedHint = { day: ctx.state.time.day, kind: k.id };
      b.playLast = [...(b.playLast ?? []), k.id].slice(-P.evening.remember);
      ctx.emit("lead", { kind: k.id, asleep: true });
      return;
    }
    startGame(ctx, k.id);
  };
  /** She lets herself into a lodger's room while her husband sleeps: her mouth, her hand, or she climbs on. He sleeps on, or wakes. */
  const lodgerNight = (ctx: Ctx, late: boolean): boolean => {
    const b = bs(ctx.state);
    const h = b.heroine;
    const L = P.lodgerNight;
    if (playOff(ctx.state, "lodger_night") || (b.mode !== "open" && h.traits.fidelity >= L.fidelityBelow)) return false;
    const rooms = Object.entries(b.lodgers)
      .filter(([, l]) => (b.patrons[l.patron]?.memory.tier ?? 0) >= L.tier)
      .sort((x, y) => (b.patrons[y[1].patron]!.memory.affinity - b.patrons[x[1].patron]!.memory.affinity) || x[0].localeCompare(y[0]));
    if (rooms.length === 0 || !ctx.rng.chance(L.chance)) return false;
    const [room, l] = rooms[0]!;
    const p = b.patrons[l.patron]!;
    const how = h.traits.openness >= L.rideOpenness && !actOff(ctx.state, "riding") && ctx.rng.chance(0.4) ? "ride" : actOff(ctx.state, "blowjob") || ctx.rng.chance(0.3) ? "hj" : "bj";
    const wakes = ctx.rng.chance(L.wakes);
    const name = { name: nameOf(ctx.state, p.id) };
    const out = resolveSized(ctx, actOf(how === "ride" ? "riding" : how === "bj" ? "blowjob" : "handjob")!, { size: p.size, minutes: L.minutes }, p.name);
    const done = how === "ride" && out.act.id !== "riding" ? "bj" : how;
    const actId = done === "ride" ? "riding" : done === "bj" ? "blowjob" : "handjob";
    p.memory.sizeKnown = true;
    p.memory.tier = Math.max(p.memory.tier, actOf(actId)!.tier);
    p.memory.acts[actId] = (p.memory.acts[actId] ?? 0) + 1;
    p.memory.interest = clamp(p.memory.interest + 6);
    p.memory.affinity = clamp(p.memory.affinity + (wakes ? 5 : 2), -100, 100);
    if (out.came) p.memory.orgasms += 1;
    if (done !== "hj") b.guestCum = { day: ctx.state.time.day, patron: p.id, ...(done === "bj" ? { mouth: true } : { inside: true }) };
    h.marriage.desire = clamp(h.marriage.desire - 1);
    if (b.mode !== "open") b.secretActsToday += 1;
    ctx.log(`log.lodger.sleep.${done}.${wakes ? "wakes" : "sleeps"}`, name, b.mode === "open" ? undefined : ["unseen"]);
    ctx.log(`thought.lodger.sleep.${ctx.rng.int(1, 3)}`, name, THOUGHT);
    if (!late) glance(ctx, `lodger_sleep_${done}`, room, [{ id: WIFE, role: "wife" }, { id: p.id, role: "patron" }], { outfit: "naked", bare: "all" }); // [24.12] the night scenes are drawn with her naked (the generation plan), these too
    b.nightHint = { day: ctx.state.time.day, kind: "out" };
    b.playLast = [...(b.playLast ?? []), "lodger_night"].slice(-P.evening.remember);
    ctx.emit("night:slipped_out", { patron: p.id, came: out.came, noticed: b.mode === "open" });
    return true;
  };
  const rideRelief = (ctx: Ctx) => {
    const h = bs(ctx.state).heroine;
    h.frustration = clamp(h.frustration - P.sleep.ride.relief);
    h.satisfied = Math.max(h.satisfied, P.sleep.ride.satisfied);
  };
  // he sleeps straight through to the morning: what was going to happen, happened without him
  api.events.on("phase:exit", (ctx, e) => {
    const n = bs(ctx.state).night;
    if (e.payload!.phase !== "night" || !n?.play || n.play.sleepDone || n.sex || n.her) return;
    sleepGame(ctx, true);
  }, 60);

  // --- what a game comes to (secrecy.ts tells us when its last beat has been said) ---
  api.events.on("lead:ended", (ctx, e) => {
    const b = bs(ctx.state);
    const n = b.night;
    const k = kindById.get(e.payload!.kind as string);
    if (!k) return;
    const spentBefore = b.husband.spentDay === ctx.state.time.day;
    // [24.12] her thought closes the game: at its start "he came and said thank you" read as a spoiler of the scene
    ctx.log(`thought.play.${k.id}`, paramsOf(ctx.state, k), THOUGHT);
    if (n?.play) n.play.chatHold = true; // [24.12] no "you will sleep when I say" in the minute her gentle reward ends
    applyEnd(ctx, k.end, k.id);
    if (k.id === "night_use_ride" || k.id === "night_sleep_grind" || k.id === "night_wake_ride") rideRelief(ctx);
    // [13.12 Alexey: "nearly every scene needs its orgasm frame"] the finish is a picture of its own for its ten minutes:
    // his - <game>_cum (only if he really came just now), hers - <game>_her (scenes.yaml, the generation list)
    const fin = k.end.comes && !spentBefore && b.husband.spentDay === ctx.state.time.day ? `${k.id}_cum` : k.herComes ? `${k.id}_her` : undefined;
    if (n && fin && SCENE_IDS.has(fin)) {
      n.scene = fin;
      n.sceneAt = ctx.state.time.day * 1440 + ctx.state.time.minute;
    }
    if (k.herComes || k.id.startsWith("cum_cleanup") || k.id === "night_sleep_facesit" || k.id === "night_sleep_69") {
      // she came on his face: the evening has given her what she wanted
      const h = b.heroine;
      h.orgasms += 1;
      h.satisfied = Math.max(h.satisfied, 80);
      h.frustration = clamp(h.frustration - 20);
    }
    if (P.reward.served.includes(k.id)) earn(ctx, "served");
    if (k.id === "hypno_pendulum") {
      // one deeper each time: from the second she can make him do things in a trance, from the third a word or a snap is enough
      const hu = b.husband;
      hu.trance = Math.min(P.hypno.max, (hu.trance ?? 0) + 1);
      ctx.log(`log.hypno.depth.${Math.min(hu.trance, 3)}`);
    }
    if (k.id === "dilator_course") {
      // one more session of her course: a size up, and his body takes a little more from now on
      const hu = b.husband;
      hu.dilator = Math.min(P.dilators.steps, (hu.dilator ?? 0) + 1);
      hu.stretch = clamp(hu.stretch + P.dilators.stretch);
      ctx.log(`log.dilator.step.${hu.dilator}`);
    }
    if (k.id === "tie_bed") {
      // tied and played with: how it ends, and whether she unties him afterwards
      const how = tiedOutcome(ctx);
      ctx.log(`log.tied.end.${how}`);
      applyOutcome(ctx, how);
      const Tt = P.tied;
      if (!playOff(ctx.state, "tied") && b.power >= Tt.nightPower && ctx.rng.chance(Tt.nightChance)) {
        tie(ctx, stamp(ctx.state) + 24 * 60); // until the morning decides (tied.ts)
        ctx.log("log.tied.left.night");
        if (n) {
          n.herAsleep = n.minute ?? 0;
          n.scene = "sleeping";
        }
      } else ctx.log("log.tied.end.untie");
    }
    if (k.id === "one_stroke_gel") {
      const mood = moodAbout(ctx, false) ?? "pity";
      ctx.log(`log.one_stroke.${mood === "guest" ? "laugh" : mood}`);
    }
    // after a game in the small hours she simply goes back to sleep
    if (k.when === "sleep" && n) {
      n.herAsleep = n.minute ?? 0;
      n.scene = "sleeping";
    }
  });

  // === a guest far bigger than her husband ============================================================
  // The act is the guest's (encounters.ts); here is what is said and thought around it: the first look, the forearm, two hands, only the tip.
  const BIG_ACT: Record<string, string> = { handjob: "two_hands", blowjob: "tip", deepthroat: "tip", titfuck: "tj" };
  api.events.on("encounter:started", (ctx, e) => {
    const b = bs(ctx.state);
    const h = b.heroine;
    const { patron, act, intimate, witnessed } = e.payload as { patron: string; act: string; intimate: boolean; witnessed: boolean };
    const p = b.patrons[patron];
    const H = P.huge;
    if (!p || !intimate || !p.memory.sizeKnown || p.size < H.from) return;
    const tags = witnessed || b.mode === "open" ? undefined : ["unseen"];
    const name = { name: `@name:${p.name}` };
    // the first look: once for every such man (about one guest in six is one)
    if (!p.memory.awed) {
      h.awedSize = Math.max(h.awedSize ?? 0, p.size);
      p.memory.awed = 1;
      h.sizeTaste = clamp(h.sizeTaste + H.taste);
      ctx.log(`log.huge.awe.${ctx.rng.int(1, 6)}`, name, tags);
      ctx.log(`thought.huge.awe.${ctx.rng.int(1, 2)}`, undefined, THOUGHT);
      return;
    }
    if (p.memory.awed === 1 && h.sizeTaste >= H.measureTaste && ctx.rng.chance(H.measureChance)) {
      p.memory.awed = 2;
      ctx.log(`log.huge.measure.${ctx.rng.int(1, 2)}`, name, tags);
      ctx.log("thought.huge.measure", undefined, THOUGHT);
      return;
    }
    if (!ctx.rng.chance(H.actChance)) return;
    const how = BIG_ACT[act];
    // each of these once a day at most: the third "only the tip" of an evening is not news
    const said = b.hugeSaid?.day === ctx.state.time.day ? b.hugeSaid.list : [];
    if (said.includes(how ?? "inside")) return;
    b.hugeSaid = { day: ctx.state.time.day, list: [...said, how ?? "inside"] };
    if (how) ctx.log(`log.huge.${how}.${how === "tj" ? 1 : ctx.rng.int(1, 2)}`, name, tags);
    else if (actOf(act)?.tier === 7 || act === "anal") ctx.log(`thought.huge.inside.${ctx.rng.int(1, 2)}`, undefined, THOUGHT);
  });
  // a guest finishes in her mouth or in her: remembered for the day (the cum games)
  api.events.on("encounter:came", (ctx, e) => {
    const b = bs(ctx.state);
    const { patron, act } = e.payload as { patron: string; act: string };
    const zones = (actOf(act)?.zones ?? []) as string[];
    const mouth = zones.includes("mouth");
    const inside = zones.includes("vagina") || zones.includes("anus");
    if (!b.patrons[patron] || (!mouth && !inside)) return;
    const was = b.guestCum?.day === ctx.state.time.day && b.guestCum.patron === patron ? b.guestCum : undefined; // [24.12] this man's, not "Alex came in my mouth" when that was someone else at noon
    b.guestCum = { day: ctx.state.time.day, patron, ...(mouth || was?.mouth ? { mouth: true } : {}), ...(inside || was?.inside ? { inside: true } : {}) };
  });
  api.events.on("encounter:ended", (ctx, e) => {
    const b = bs(ctx.state);
    const { patron, act } = e.payload as { patron: string; act: string };
    const p = b.patrons[patron];
    if (!p || (actOf(act)?.tier ?? 0) < 7 || p.size - b.husband.size < P.huge.afterGap || !ctx.rng.chance(P.huge.afterChance)) return;
    ctx.log(`thought.huge.after.${ctx.rng.int(1, 3)}`, undefined, THOUGHT);
  });

  // he made her come himself: that is remembered
  // [24.12] no small talk in the minute it ends ("my legs are still shaking after Henry, shall I tell you?" as he rolls off her)
  api.events.on("bed:ended", (ctx) => {
    const n = bs(ctx.state).night;
    if (n?.play) n.play.chatHold = true; // (counted from the next minute of the evening: the scene's own minutes are not on that clock)
  });
  api.events.on("bed:ended", (ctx, e) => {
    const { came, alone } = e.payload as { came?: boolean; alone?: boolean };
    if (came && !alone) earn(ctx, "came");
    // [24.12] ...and it takes a little of her power over him back (once a day): the one way it goes down by itself
    const b = bs(ctx.state);
    if (came && !alone && b.power > 0 && b.powerBack !== ctx.state.time.day) {
      b.powerBack = ctx.state.time.day;
      b.power = clamp(b.power - P.pace.hisNight);
    }
  });
  // [24.12] the pace of her power (play.yaml pace): the morning weighs what yesterday added
  api.events.on(
    "phase:enter",
    (ctx, e) => {
      const b = bs(ctx.state);
      if (e.payload!.phase !== "prep") return;
      if (b.powerMorning !== undefined) {
        // [25.12 Alexey: "sliders must matter: some want the slide in a week or two, some play for months"] the pace slider scales the
        // day's change of her power and of her traits, both ways; the daily cap moves with it
        const m = paceOf(ctx.state);
        const gain = (b.power - b.powerMorning) * (Math.abs(b.power - b.powerMorning) <= 40 ? m : 1);
        const cap = P.pace.perDay * m;
        // (a leap of dozens in a day is not play: a cheat, a scenario or a test set it - that stays as set)
        b.power = clamp(b.powerMorning + (gain > cap && gain <= 40 * m ? cap + (gain - cap) * P.pace.over : gain));
        if (m !== 1 && b.traitsMorning) {
          const h = b.heroine;
          for (const [k, was] of Object.entries(b.traitsMorning)) {
            const now = k === "sizeTaste" ? h.sizeTaste : (h.traits as Record<string, number>)[k];
            if (now === undefined || Math.abs(now - was) > 25) continue; // (set by hand or by a scenario)
            const scaled = clamp(was + (now - was) * m);
            if (k === "sizeTaste") h.sizeTaste = scaled;
            else (h.traits as Record<string, number>)[k] = scaled;
          }
        }
      }
      b.powerMorning = b.power;
      b.traitsMorning = { ...(b.heroine.traits as Record<string, number>), sizeTaste: b.heroine.sizeTaste };
    },
    90, // before anything of the morning reads her power
  );
  // a day he did not pester her, while he has gone without for a while
  api.events.on("phase:exit", (ctx, e) => {
    const b = bs(ctx.state);
    const n = b.night;
    if (e.payload!.phase !== "night" || !n || b.merit) return;
    if (b.denied >= P.reward.quietDenied && (n.asks ?? 0) === 0 && !n.selfAsked && (n.had ?? 0) === 0) earn(ctx, "quiet");
  }, 65);

  // === her answer when he fails her ====================================================================
  api.events.on(
    "bed:ended",
    (ctx, e) => {
      const b = bs(ctx.state);
      const n = b.night;
      const h = b.heroine;
      const { outcome, alone } = e.payload as { outcome: string; alone?: boolean };
      const soft = outcome === "went_soft";
      const quick = outcome === "too_soon" || outcome === "premature";
      if (!n || alone || (!soft && !quick)) return;
      // in a marriage where things are hidden, what she compares him to stays in her head
      const guest = guestOf(ctx.state);
      if (guest && b.mode !== "open" && !playOff(ctx.state, "after_guest")) ctx.log(`thought.limp.guest`, { name: nameOf(ctx.state, guest.id) }, THOUGHT);
      // she is already asking him for something else, or it has begun: that is her answer
      if (n.sex || n.rest?.wants || !ctx.rng.chance(P.after.chance)) return;
      const A = P.after;
      const kindly = soft && h.marriage.desire >= content.body.bed.reward.lovingDesire;
      // her hand: she tries to bring it back. Now and then it works - for exactly one stroke
      if (soft && !playOff(ctx.state, "after_hj") && h.marriage.desire >= A.hjDesire && b.husband.spentDay !== ctx.state.time.day && !b.husband.caged && ctx.rng.chance(0.35)) {
        n.scene = "limp_hj";
        if (ctx.rng.chance(A.hjWorks)) {
          ctx.log("log.limp.hj.ok");
          hisTouch(ctx, "limp_hj");
          applyEnd(ctx, A.pity, "limp_hj");
        } else {
          ctx.log("log.limp.hj.fail");
          changeConfidence(ctx, A.pity.confidence ?? 0, "limp_hj");
        }
        ctx.log("thought.limp.hj", undefined, THOUGHT);
        return;
      }
      const mood = moodAbout(ctx, kindly);
      if (!mood) return;
      const cage = quick && b.husband.uncagedDay === ctx.state.time.day;
      n.scene = soft ? (mood === "guest" ? "limp_after_guest" : `limp_${mood}`) : "one_stroke";
      ctx.log(soft ? `log.limp.${mood}` : cage ? `log.one_stroke.cage.${mood === "guest" ? "laugh" : mood}` : `log.one_stroke.${mood}`, mood === "guest" && guest ? { name: nameOf(ctx.state, guest.id) } : undefined);
      ctx.log(`thought.limp.${mood}`, mood === "guest" && guest ? { name: nameOf(ctx.state, guest.id) } : undefined, THOUGHT);
      applyEnd(ctx, A[mood], `after_${mood}`);
    },
    -30, // after everything else that follows the end of a scene
  );

  // === the morning =====================================================================================
  api.events.on(
    "phase:enter",
    (ctx, e) => {
      const b = bs(ctx.state);
      if (e.payload!.phase !== "prep" || ctx.state.time.day < 2) return;
      const M = P.morning;
      const hint = b.usedHint;
      b.usedHint = undefined;
      const OWN_HINT: Record<string, string> = { night_sleep_cage_on: "log.morning.found.cage", night_sleep_mark: "log.morning.found.mark", night_sleep_left_hard: "log.morning.found.hard" };
      if (hint && ctx.state.time.day - hint.day <= 1 && hint.kind !== "night_sleep_tie") {
        // [25.12] the two wordings take turns (the same morning line three days out of five)
        const roll = ctx.rng.int(1, 2);
        const bb = b as unknown as { hintUsed?: number };
        const n = OWN_HINT[hint.kind] ? roll : (bb.hintUsed = bb.hintUsed === roll ? 3 - roll : roll);
        ctx.log(OWN_HINT[hint.kind] ?? `log.morning.hint.used.${n}`);
      }
      const lead = !flagOff(ctx.state, "her_lead");
      const who = [{ id: WIFE, role: "wife" }, { id: HUSBAND, role: "husband" }];
      // an open marriage, a guest yesterday: over breakfast she tells him how many times
      const guest = guestOf(ctx.state, ctx.state.time.day - 1);
      // [24.12] (tied to the bed since he woke, nobody is "setting a coffee in front of him": no count over coffee and no promise over it)
      if (guest && b.mode === "open" && lead && b.power >= 25 && !b.husband.tied && !playOff(ctx.state, "morning_report") && ctx.rng.chance(M.report.chance)) {
        ctx.log("log.morning.report", { name: nameOf(ctx.state, guest.id), n: guest.times });
        b.power = clamp(b.power + M.report.power);
        changeHim(ctx, "arousal", M.report.his, "report");
        changeConfidence(ctx, M.report.confidence, "report");
        ctx.log("thought.morning.report", undefined, THOUGHT);
        return;
      }
      if (b.day?.her?.task === "rest") return; // she is still asleep
      // [24.12] in the order it happens: what the bed has for him first, the coffee and her promise after it
      const inBed = () => {
        if (b.husband.caged) {
          if (lead && !playOff(ctx.state, "cage_check") && hint?.kind !== "night_sleep_cage_on" && ctx.rng.chance(M.cageCheck.chance)) { // (nor the lock check in the same breath)
            ctx.log("log.morning.cage_check");
            b.power = clamp(b.power + M.cageCheck.power);
            glance(ctx, "cage_check", BEDROOM, who, undefined, undefined, true);
          }
          return;
        }
        const W = M.wood;
        // [24.12] not on a morning that already has its own waking: tied before he is awake, or left hard in his sleep ("you wake hard" twice over)
        if (b.husband.tied || b.husband.wetDay === ctx.state.time.day || (hint && ctx.state.time.day - hint.day <= 1)) return; // (nor after a wet dream, nor when she used him in his sleep: "you wake heavy-headed" and "you wake hard" together)
        if (!lead || playOff(ctx.state, "morning_wood") || b.power < W.power || (himOf(ctx.state).arousal < W.arousal && b.denied < 1) || !ctx.rng.chance(W.chance)) return;
        const laughs = (b.power >= W.laughPower || cruelNow(b)) && !playOff(ctx.state, "sph_laugh") && ctx.rng.chance(W.laughShare);
        ctx.log(`log.morning.wood.${laughs ? "laugh" : "tease"}`);
        ctx.log(`thought.morning.wood.${laughs ? "laugh" : "tease"}`, undefined, THOUGHT);
        changeHim(ctx, "arousal", W.his, "morning");
        if (laughs) {
          b.power = clamp(b.power + W.laugh);
          changeConfidence(ctx, -1, "morning");
        }
        glance(ctx, "morning_wood", BEDROOM, who, undefined, undefined, true);
      };
      inBed();
      // he has earned something: some mornings she says so, and then the evening is his
      if (b.merit && rewardsOn(ctx.state) && (b.owes ?? 0) === 0 && !b.husband.caged && !b.husband.tied && b.heroine.mood >= P.reward.mood && ctx.rng.chance(P.reward.morningChance)) {
        b.rewardDue = ctx.state.time.day;
        ctx.log(`log.morning.reward.promise.${b.merit.why}`);
      }
    },
    -36, // after the morning has been set up and the cage decided - and after she has tied him, if she does this morning (tied.ts: -35)
  );

  // === the long evening: things to do together before bed ==============================================
  api.actions.register({
    id: TOGETHER,
    labelKey: "action.together",
    describe: (a) => ({ key: `action.together.${a.payload!.do}`, params: { minutes: P.together.find((t) => t.id === a.payload!.do)?.minutes ?? 0 } }),
    enumerate(state) {
      const n = bs(state).night;
      if (!quiet(state) || !n) return [];
      const b = bs(state);
      const done = n.play?.together ?? [];
      // [24.12] "how was your evening" needs an evening in the hall: not on the day off
      // ...and not on an evening she has already told him about it herself ("today I... are you angry?" - then "how was it?" - "the usual")
      return P.together.filter((t) => !done.includes(t.id) && !(t.id === "listen" && (isDayOff(state) || (b.mode !== "open" && b.retroDay === state.time.day)))).map((t) => ({ type: TOGETHER, payload: { do: t.id } }));
    },
    apply(ctx, a) {
      const b = bs(ctx.state);
      const h = b.heroine;
      const n = b.night!;
      const t = P.together.find((x) => x.id === a.payload!.do)!;
      n.play = n.play ?? {};
      n.play.together = [...(n.play.together ?? []), t.id];
      b.togetherDay = ctx.state.time.day; // (terms.ts: "you did not come near me once yesterday" is not said after an evening like this)
      for (const [k, v] of Object.entries(t.her)) {
        if (k === "desire" || k === "resent") h.marriage[k] = clamp(h.marriage[k] + v);
        else changeHeroine(ctx, k as "mood", v, t.id);
      }
      for (const [k, v] of Object.entries(t.his)) changeHim(ctx, k as "mood", v, t.id);
      if (t.id === "listen") {
        // how was your evening: she tells what she tells. With nothing hidden it is all of it, and it does something to him
        const guest = guestOf(ctx.state);
        if (guest && b.mode === "open") {
          ctx.log("log.together.listen.open", { name: nameOf(ctx.state, guest.id) });
          changeHim(ctx, "arousal", 8, "listen");
        } else if (guest) {
          ctx.log("log.together.listen");
          ctx.log("thought.together.listen", { name: nameOf(ctx.state, guest.id) }, THOUGHT);
        } else ctx.log("log.together.listen");
      } else ctx.log(`log.together.${t.id}`);
      n.scene = "evening_together";
      passNight(ctx, t.minutes);
      n.play.chatAt = (n.minute ?? 0) + P.chatter.every; // the next quiet word is a while off
      ctx.emit("couple:evening", { do: t.id });
    },
  });

  api.invariants.add("play", (s) => {
    const b = bs(s);
    for (const [id, left] of Object.entries(b.items ?? {})) if (!goodById.has(id) || !(left > 0)) return `bad item: ${id}=${left}`;
    if (b.night?.her && isPlayKind(b.night.her.kind) && s.time.phase !== "night") return "a game of hers is running outside the night";
    return null;
  });
}
