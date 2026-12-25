// The afternoon before opening: a budget of minutes, things to spend it on, the town with its shops,
// one-off upgrades for the cafe, and what she does with her own money while he is not looking.
import { glance } from "./glance";
import { pickTrip } from "./traits";
import { actOff, flagOff } from "./kinks";
import type { Ctx, GameState, ModApi } from "@tc/core";
import { content } from "../content";
import { bs, clamp, HUSBAND, WIFE } from "../state";
import { fitOf, toyClass, useBody } from "./body";
import { resolveSized } from "./taking";
import { addMoney, addReputation } from "./economy";
import { actById, CONSENT_FORMULA, verdictOf } from "./encounters";
import type { ConsentInput } from "./encounters";
import { changeHeroine } from "./heroine";
import { TIP_FORMULA } from "./shift";
import type { TipInput } from "./shift";
import { canDo, himOf } from "./rhythm";
import { buyGood, goodsToBuy } from "./herplay";

export const DAY_DO = "base/day";
export const BUY = "base/buy";
export const GIVE = "base/give";
export const SHOP_TOGETHER = "base/shop-together";
export const PREP_WAIT = "base/prep-wait";
export const DAY_STOP = "base/day-stop";
const FIRST_OVER = 1.5; // [01.12 playtest 70] a toy she buys is one that does something: clearly above what she already takes
const D = content.day;
const bal = content.balance;
const canPay = (state: GameState, cost: number) => bs(state).money >= cost || bs(state).debt < bal.debtLimit;
const has = (state: GameState, id: string) => bs(state).upgrades.includes(id);
export const hasUpgrade = has;

import { dayEndsAt, inTown, isDayOff, nextPhase, TICKS_PER_SHIFT } from "./places";
/** Where an activity can be done: "cafe" = anywhere at home, otherwise one place in town. */
const isAt = (state: GameState, at: string | undefined) => {
  const here = state.where[HUSBAND];
  return !at || (at === "cafe" ? !inTown(here) : here === at);
};
type Activity = (typeof D.activities)[number];

/** What an activity does for her, by the share of it that was actually done. */
function herShare(ctx: Ctx, a: Activity, share: number) {
  const b = bs(ctx.state);
  for (const [k, v] of Object.entries(a.her ?? {})) {
    if (k === "desire" || k === "resent") b.heroine.marriage[k] = clamp(b.heroine.marriage[k] + v * share);
    else changeHeroine(ctx, k as "mood", v * share, a.id);
  }
}
/** What an afternoon activity does once the time for it has been put in. */
function finish(ctx: Ctx, a: Activity) {
  const b = bs(ctx.state);
  const spent = b.day!.busy?.spent ?? a.minutes;
  b.day!.busy = undefined;
  if (a.gradual) {
    // done a minute at a time: there is nothing left to hand out at the end, and it can be taken up again
    ctx.log(`log.day.${a.id}`, { money: 0, cost: 0, stock: b.stock });
    herShare(ctx, a, spent / a.minutes);
    ctx.emit("day:did", { do: a.id, share: spent / a.minutes });
    return;
  }
  b.day!.done.push(a.id);
  if (a.money) addMoney(ctx, a.money, a.id);
  if (a.clean) b.clean = clamp(b.clean + a.clean);
  if (a.arrivals) b.day!.arrivals += a.arrivals;
  if (a.stock) b.stock += a.stock;
  herShare(ctx, a, 1);
  if (a.gym) gym(ctx, a.gym === "together");
  else if (a.gossip) {
    // what he hears depends on how much there is to hear; hearing it is not the same as knowing
    const G = content.secrecy.gossip;
    const level = b.gossip < G.noticeFrom ? "none" : b.gossip < 40 ? "some" : b.gossip < 70 ? "much" : "all";
    ctx.log(`log.day.ask_around.${level}`);
    if (level !== "none" && b.mode === "hidden") b.suspicion = clamp(b.suspicion + (level === "some" ? 4 : level === "much" ? 9 : 15) * content.secrecy.styleFactor[b.husband.style]);
  } else ctx.log(`log.day.${a.id}`, { money: a.money ?? 0, cost: a.cost ?? 0, stock: b.stock });
  ctx.emit("day:did", { do: a.id });
}

/** What she does with her own afternoon, one thing after another. */
function herNext(ctx: Ctx) {
  const b = bs(ctx.state);
  const day = b.day!;
  if (day.herOut) {
    // out on her own until late in the afternoon. She says where she is going; it is not where she is
    day.her = { task: "away", left: Math.min(day.left, D.herDay.awayMinutes) };
    day.cover = ctx.rng.pick(D.herDay.trips);
    day.tripped = true; // [24.12] one outing a day: twenty minutes after coming back from this one she left a second note and was gone again
    const told = ctx.state.where[HUSBAND] === ctx.state.where[WIFE];
    ctx.state.where[WIFE] = "town.far";
    // [24.12] with nothing hidden she has already said where she is going ("I have a date. Mark."): a note "gone to the market" on top of it
    // was a second, different story. While she hides things the note stays: it is the cover he can go and check.
    // [24.12] ...and it is said when she goes, after the morning's coffee and whatever else the morning had: her "I am off" used to come
    // first, stamped two hours late, with the morning in bed told after it
    const lover = day.outWith ? b.patrons[day.outWith] : undefined;
    if (lover && b.mode === "open") ctx.log("log.her.out.open", { name: `@name:${lover.name}` });
    else if (lover) {
      ctx.log("log.her.out");
      ctx.log("log.her.out.truth", { name: `@name:${lover.name}` }, ["unseen"]);
    }
    if (b.mode !== "open" || !lover) ctx.log(told ? "log.her.trip" : "log.her.trip.note", { where: `loc.${day.cover}` });
    return;
  }
  // once a day she may have an errand of her own in town: the shops, the market, the gym. This one is what it looks like
  // [13.12] on Sunday she waits to be taken out: no errands of her own before late afternoon unless the date has been
  const waitsForDate = isDayOff(ctx.state) && ctx.state.time.minute < content.play.sunday.errandsFrom * 60; // (and after the date she stays with him a while)
  if (day.her && !day.tripped && !waitsForDate && day.left > D.herDay.tripMinutes[1] + 60 && (b.wantsToy || b.wantsOutfit || ctx.rng.chance(D.herDay.tripChance))) {
    day.tripped = true;
    const adult = content.outfits.find((o) => o.id === b.wantsOutfit)?.shop === "adult";
    const to = b.wantsToy || adult ? SEXSHOP : b.wantsOutfit ? "town.shops" : pickTrip(ctx, D.herDay.trips); // with something to buy she goes on purpose
    day.her = { task: "away", left: ctx.rng.int(D.herDay.tripMinutes[0], D.herDay.tripMinutes[1]) };
    // she says it to his face only if he is there to hear it; otherwise he finds a note
    const told = ctx.state.where[HUSBAND] === ctx.state.where[WIFE];
    ctx.state.where[WIFE] = to;
    day.browse = to === "town.shops" || to === SEXSHOP;
    // where she says she is going: while she hides things, that shop is simply "the shops"
    const says = to === SEXSHOP && b.mode === "hidden" ? "town.shops" : to;
    ctx.log(told ? "log.her.trip" : "log.her.trip.note", { where: `loc.${says}` });
    return;
  }
  // [01.12] once an afternoon she takes a shower of her own accord; wanting him, she may call him in (from anywhere but town)
  const R = content.day.rhythm.bath;
  if (day.her && !day.washed && day.her.task !== "wash" && day.left > R.own.minutes + 30 && ctx.rng.chance(R.own.chance)) {
    day.washed = true;
    day.her = { task: "wash", left: R.own.minutes };
    ctx.state.where[WIFE] = "home.bathroom";
    const h = b.heroine;
    const hearing = !inTown(ctx.state.where[HUSBAND]) && ctx.state.where[HUSBAND] !== "home.bathroom";
    if (hearing && h.marriage.desire >= R.call.desire && ctx.rng.chance(Math.min(0.9, R.call.chance + (h.marriage.desire - R.call.desire) * R.call.perDesire))) {
      day.her.calls = true;
      ctx.log("log.bath.calls");
    } else ctx.log("log.bath.own", undefined, inTown(ctx.state.where[HUSBAND]) ? ["unseen"] : undefined);
    return;
  }
  const options = D.herDay.tasks.filter((t) => t.id !== day.her?.task);
  // the day starts behind the bar, then one thing after another
  const t = day.her ? ctx.rng.pick(options) : D.herDay.tasks.find((x) => x.id === "bar")!;
  day.her = { task: t.id, left: ctx.rng.int(t.minutes[0], t.minutes[1]) };
  ctx.state.where[WIFE] = t.loc;
}
function herDone(ctx: Ctx) {
  const b = bs(ctx.state);
  const day = b.day!;
  const t = D.herDay.tasks.find((x) => x.id === day.her?.task);
  if (day.her?.task === "away") {
    day.herOut = false; // she is back
    const logged = ctx.state.log.length;
    if (day.browse) {
      browse(ctx);
      ctx.emit("her:browsed", {}); // [12.12] herplay.ts: the pharmacy counter and the other shelf
      ctx.flush(); // [24.12] now, not when his four-hour job ends: the tube from the pharmacy was "bought" two hours after she came home
    }
    day.browse = false;
    // (back from a Sunday spent with someone else she has her own line: sunday.ts; a purchase he sees says "she comes back with a box" itself)
    const boxed = ctx.state.log.slice(logged).some((e) => /^log\.her\.buys\.(toy|outfit)$/.test(e.key) && !e.tags?.includes("unseen"));
    // [24.12] the hour with a man for hire is told when she is back from it (it was told at nine in the morning, "comes back late" included)
    if (day.gigolo) ctx.log(b.mode === "open" ? "log.her.gigolo" : "log.her.gigolo.late");
    else if (!boxed && !(b.sundayOut?.day === ctx.state.time.day && !b.sundayOut.back)) ctx.log("log.her.back");
    day.gigolo = false;
  }
  if (day.her?.task === "shopping") ctx.log("log.her.shop_done");
  if (day.her?.task === "solo") ctx.emit("solo:end");
  if (day.her?.task === "quiet") changeHeroine(ctx, "energy", D.rhythm.quiet.her, "quiet hour");
  if (t?.clean) b.clean = clamp(b.clean + t.clean);
  for (const [k, v] of Object.entries(t?.her ?? {})) changeHeroine(ctx, k as "mood", v, t!.id);
  herNext(ctx);
}

/** The afternoon moves a minute at a time: his work gets done, she goes about hers. */
/** Small talk while they do something together: what is on her mind, by how things stand between them. Never the same line twice in a row. */
const CHAT_OUTDOORS = ["log.chat.plain.1", "log.chat.plain.5", "log.chat.plain.8", "log.chat.plain.12", "log.chat.size.1", "log.chat.power.2", "log.chat.power.3"];
const CHAT = { plain: 12, money: 3, hidden: 3, open: 3, power: 3, size: 3 };
function chatter(ctx: Ctx) {
  const b = bs(ctx.state);
  const h = b.heroine;
  const pools: (keyof typeof CHAT)[] = ["plain", "plain"];
  if (b.debt > 0) pools.push("money");
  if (b.mode === "hidden" && h.traits.fidelity < 60) pools.push("hidden");
  if (b.mode === "open") pools.push("open");
  if (b.power >= 25 && !flagOff(ctx.state, "her_lead")) pools.push("power");
  if (h.sizeTaste >= 65) pools.push("size");
  const said = (b.chatSaid = b.chatSaid ?? []);
  for (let i = 0; i < 6; i++) {
    const pool = ctx.rng.pick(pools);
    const key = `log.chat.${pool}.${ctx.rng.int(1, CHAT[pool])}`;
    if (said.includes(key) || (CHAT_OUTDOORS.includes(key) && !inTown(ctx.state.where[HUSBAND]))) continue; // street lines only on the street
    said.push(key);
    if (said.length > 10) said.shift();
    // what she only thinks is hers: the player who watches everything reads it, the husband does not
    return void ctx.log(key, undefined, pool === "size" || pool === "hidden" ? ["unseen", "thought"] : undefined);
  }
}

/** What of hers is a scene on the afternoon screen right now: for the eyes that see it. A wait stops when this changes. */
export const herScene = (state: GameState, all: boolean): string => {
  const b = bs(state);
  const solo = b.day?.her?.task === "solo" && !b.solo?.done;
  return solo && (all || (b.solo?.watched === true && state.where[HUSBAND] === state.where[WIFE])) ? `solo:${b.solo?.said ?? 0}` : "";
};
export function passPrep(ctx: Ctx, minutes: number, all = false) {
  const scene0 = herScene(ctx.state, all);
  const b = bs(ctx.state);
  const day = b.day;
  if (!day || ctx.state.time.phase !== "prep") return;
  for (let i = 0; i < minutes && day.left > 0; i++) {
    day.left -= 1;
    ctx.state.time.minute = Math.max(ctx.state.time.minute, dayEndsAt(ctx.state) - day.left); // never back: see shift.ts
    // run dry, either of them simply lies down for an hour
    if (!day.busy && himOf(ctx.state).energy <= 0 && !b.night && !inTown(ctx.state.where[HUSBAND])) {
      day.busy = { id: "nap", left: Math.min(D.rhythm.collapse.minutes, day.left) }; // run into the ground he sleeps for hours, not for one
      ctx.log("log.quiet.him");
    }
    if (b.heroine.energy <= 0 && !b.night && !day.herOut && !["quiet", "away"].includes(day.her?.task ?? "")) {
      day.her = { task: "quiet", left: D.rhythm.quiet.minutes };
      ctx.state.where[WIFE] = "home.bedroom";
      ctx.log("log.quiet.her");
    }
    if (day.busy) {
      const a = D.activities.find((x) => x.id === day.busy!.id)!;
      day.busy.left -= 1;
      if (a.gradual) {
        // every minute of it counts at once: stop when you like, what is done is done
        day.busy.spent = (day.busy.spent ?? 0) + 1;
        if (a.clean) b.clean = clamp(b.clean + cleanPerMinute(b.clean, a.clean / a.minutes));
        if (a.clean && b.clean >= CLEAN_ENOUGH) day.busy.left = 0; // nothing left worth cleaning
      }
      // [01.12 Alexey] an hour together is not an hour of silence: every twenty minutes or so one of them says something
      if (a.withHer && day.her?.task === "with_you" && (a.minutes - day.busy.left) % 20 === 10) chatter(ctx);
      if (day.busy.left <= 0) finish(ctx, a);
    }
    if (day.her && day.her.task !== "with_you") {
      day.her.left -= 1;
      if (day.her.task === "solo") (ctx.emit("solo:minute"), ctx.flush());
      if (day.her.left <= 0) herDone(ctx);
    } else if (day.her?.task === "with_you" && !day.busy) herNext(ctx);
    // five o'clock: the doors open whether he is back or not. She stands behind the bar; he may still be in town
    if (day.left <= 0 && !day.opening && !b.night?.sex) {
      day.opening = true;
      nextPhase(ctx);
    }
    if (day.left % 10 === 0) {
      const h = b.heroine;
      h.annoyance = Math.max(0, (h.annoyance ?? 0) - content.manners.talk.annoy.coolPrep);
      ctx.emit("prep:tick", { left: day.left });
    }
    // a scene of hers began, moved on or ended in front of the one who sees it: he picks again (as in the evening)
    if (i + 1 < minutes && herScene(ctx.state, all) !== scene0) break;
  }
}

/**
 * She has been round the shops on her own. Mostly she only looks: at a dress a step bolder than hers, at the window of
 * the shop with the toys. What catches her eye depends on what is on her mind; now and then she comes back with a box.
 */
const SEXSHOP = "town.sexshop";
/** From what openness a thing is hers to want: a see-through one is first of all for the night. */
const wantsFrom = (o: (typeof content.outfits)[number]) => Math.min(o.openness, o.sheer?.night ?? o.openness);
/** The toy she would pick next: a step up from what she has and takes, within what she could work up to. */
function nextToy(state: GameState) {
  const b = bs(state);
  const fit = fitOf(state, "vagina");
  const biggest = Math.max(0, ...D.shop.toys.filter((t) => b.toys.includes(t.id)).map((t) => t.size));
  return D.shop.toys
    .slice()
    .sort((x, y) => x.size - y.size)
    .find((t) => !b.toys.includes(t.id) && t.size > Math.max(biggest, fit + FIRST_OVER) && t.size >= D.shop.solo.firstSize && t.size <= fit + D.shop.toyStretchAbove);
}
/** [01.12] The size of the toy she would be weighing at the shelf: the next one up, or the biggest she has. */
export const shopToyClass = (state: GameState) => {
  const next = nextToy(state);
  const b = bs(state);
  const size = next?.size ?? Math.max(D.shop.solo.firstSize, ...D.shop.toys.filter((t) => b.toys.includes(t.id)).map((t) => t.size));
  return String(toyClass(size));
};
/** She stands at the shelf with one in her hands, weighing it: the picture of that moment. */
function holdsToy(ctx: Ctx, size: number) {
  glance(ctx, "her_shop_toy", SEXSHOP, [{ id: WIFE, role: "wife" }], { tsize: String(toyClass(size)) });
}
function browse(ctx: Ctx) {
  const b = bs(ctx.state);
  const h = b.heroine;
  const B = D.shop.browse;
  const hidden = b.mode !== "open";
  const tags = hidden ? ["unseen"] : undefined;
  // [01.12 playtest 70] what the morning made her mind up about is bought here, on a trip he can see her leave for - not out of thin air at dawn
  const dress = content.outfits.find((o) => o.id === b.wantsOutfit);
  b.wantsOutfit = undefined;
  if (dress && !b.owned.includes(dress.id) && b.purse >= dress.price) {
    b.purse -= dress.price;
    b.owned.push(dress.id);
    ctx.log("log.her.buys.outfit", { outfit: `outfit.${dress.id}` });
    ctx.emit("her:bought", { kind: "outfit", id: dress.id });
    return;
  }
  const fit = fitOf(ctx.state, "vagina");
  const want = h.wantSize ?? 0;
  // the shop with the toys draws her by how much size is on her mind, how badly she is left wanting, and what she failed to take
  const pull = B.toysBase + h.sizeTaste * B.perTaste + h.frustration * B.perFrustration + (want > fit ? B.failed : 0);
  // [24.12] a box a day was too much (hungry wife, week 3): after a toy of her own she lets a few days pass, unless her mind is already made up
  const recent = b.toyTrip !== undefined && ctx.state.time.day - b.toyTrip < B.toyGap;
  if (!flagOff(ctx.state, "toy_buy") && (b.wantsToy || (!recent && ctx.rng.chance(Math.min(B.toysMax, pull))))) {
    const biggest = Math.max(0, ...D.shop.toys.filter((t) => b.toys.includes(t.id)).map((t) => t.size));
    const picked = D.shop.toys.find((t) => t.id === b.wantsToyId && !b.toys.includes(t.id));
    b.wantsToyId = undefined;
    // [24.12] this was the trip, whatever came of it: too dear or nothing her size, she does not walk back there every morning of the week
    const meant = !!b.wantsToy;
    b.wantsToy = false;
    b.toyTrip = ctx.state.time.day;
    const next = picked ?? D.shop.toys
      .slice()
      .sort((x, y) => x.size - y.size)
      .find((t) => !b.toys.includes(t.id) && t.size > Math.max(biggest, fit + FIRST_OVER) && t.size >= D.shop.solo.firstSize && t.size <= fit + D.shop.toyStretchAbove);
    ctx.log(`log.her.browse.toys.${ctx.rng.int(1, 3)}`, undefined, tags);
    if (!next) return ctx.log(`log.her.browse.toys.bigger.${ctx.rng.int(1, 2)}`, undefined, ["unseen", "thought"]);
    const keen = meant || want > fit || h.frustration >= D.shop.solo.buyAt / 2 || h.sizeTaste >= B.buyTaste;
    if (!keen) return ctx.log(`log.her.browse.toys.notyet.${ctx.rng.int(1, 2)}`, undefined, ["unseen", "thought"]);
    if (b.purse < next.price) return ctx.log("log.her.browse.toys.dear", { toy: `toy.${next.id}`, price: next.price }, ["unseen", "thought"]);
    b.purse -= next.price;
    b.toys.push(next.id);
    b.herToys = [...(b.herToys ?? []), next.id];
    ctx.log(hidden ? "log.her.buys.toy.hidden" : "log.her.buys.toy", { toy: `toy.${next.id}` }, tags);
    ctx.emit("her:bought", { kind: "toy", id: next.id });
    return;
  }
  const outfit = content.outfits
    .slice()
    .sort((x, y) => x.order - y.order)
    .find((o) => !b.owned.includes(o.id));
  if (outfit && ctx.rng.chance(B.outfit)) return ctx.log(`log.her.browse.outfit.${ctx.rng.int(1, 3)}`, { outfit: `outfit.${outfit.id}` }, tags);
  ctx.log(`log.her.browse.plain.${ctx.rng.int(1, 3)}`, undefined, tags);
}

/** What she buys or does with her own purse, at most one thing a day. */
function herMorning(ctx: Ctx) {
  const b = bs(ctx.state);
  const h = b.heroine;
  const hidden = b.mode !== "open";
  // 1. something to wear, once she is nearly bold enough for it
  const outfit = content.outfits
    .slice()
    .sort((x, y) => x.order - y.order)
    .find((o) => !b.owned.includes(o.id) && h.traits.openness >= wantsFrom(o) - D.shop.herOutfitMargin);
  if (outfit && b.purse >= outfit.price) {
    b.wantsOutfit = outfit.id; // bought on today's trip to town (browse)
    return;
  }
  // 2. a toy, when her husband is not enough: never much bigger than she can take, always bigger than the last one
  const biggest = Math.max(0, ...D.shop.toys.filter((t) => b.toys.includes(t.id)).map((t) => t.size));
  const fit = fitOf(ctx.state, "vagina");
  // curious about the back way and nothing small enough for it in the drawer: this time a small one for there
  // (the ladder there starts much lower; once it opens, the toys she has for the front follow it up)
  const backFit = fitOf(ctx.state, "anus") + D.shop.toyStretchAbove;
  const backBest = Math.max(0, ...D.shop.toys.filter((t) => b.toys.includes(t.id) && t.size <= backFit).map((t) => t.size));
  const forBack =
    b.toys.length > 0 && (h.tastes.acts.anal ?? 0) + h.traits.openness + h.sizeTaste > D.shop.solo.analBar && backBest < fitOf(ctx.state, "anus") + 2
      ? D.shop.toys.filter((t) => !b.toys.includes(t.id) && t.size > backBest && t.size <= backFit && b.purse >= t.price).sort((x, y) => y.size - x.size)[0]
      : undefined;
  const toy =
    forBack ??
    D.shop.toys
      .slice()
      .sort((x, y) => y.size - x.size)
      .find((t) => !b.toys.includes(t.id) && t.size > biggest && t.size <= fit + D.shop.toyStretchAbove && b.purse >= t.price);
  const justBought = b.toyTrip !== undefined && ctx.state.time.day - b.toyTrip < D.shop.browse.toyGap; // [24.12]
  if (toy && !justBought && !flagOff(ctx.state, "toy_buy") && (h.marriage.resent >= 20 || h.sizeTaste >= 25 || h.traits.libido >= 65)) {
    b.wantsToy = true; // bought on today's trip to the shop with the dark window (browse)
    b.wantsToyId = toy.id;
    return;
  }
  // 3. an afternoon "with a friend": a lover who has her number does not have to wait for the evening
  const A = D.shop.affair;
  const lover = Object.values(b.patrons)
    .filter((p) => p.memory.hasNumber && p.memory.tier >= 7 && p.memory.affinity >= A.affinity)
    .sort((x, y) => y.memory.affinity - x.memory.affinity || x.id.localeCompare(y.id))[0];
  if (lover && h.traits.fidelity < A.fidelityBelow && !isDayOff(ctx.state) && b.sundayOut?.day !== ctx.state.time.day && ctx.rng.chance(A.chance)) { // (a Sunday out with him is its own thing: sunday.ts)
    const logged = ctx.state.log.length;
    const out = resolveSized(ctx, actById("sex"), { size: lover.size, minutes: 40 });
    // [25.12] decided in the morning, lived in the afternoon: her thought about how it went does not stand at nine, above "I am seeing him today"
    for (let i = ctx.state.log.length - 1; i >= logged; i--) if (ctx.state.log[i]!.key.startsWith("thought.take.")) ctx.state.log.splice(i, 1);
    lover.memory.acts.sex = (lover.memory.acts.sex ?? 0) + 1;
    lover.memory.affinity = clamp(lover.memory.affinity + (out.came ? 6 : 2), -100, 100);
    if (out.came) lover.memory.orgasms += 1;
    b.day!.herOut = true;
    b.day!.outWith = lover.id;
    // [24.12] (it used to take two hours off his afternoon as well - "she is back late" - and then she was away on top of that. She is the
    // one who is out; his day is his)
    if (hidden) {
      b.secretActsToday += 1;
      b.suspicion = clamp(b.suspicion + A.suspicion * content.secrecy.styleFactor[b.husband.style]);
    } else b.power = clamp(b.power + content.secrecy.powerPerTold);
    ctx.emit("her:afternoon", { patron: lover.id, came: out.came });
    return;
  }
  // 4. a man for hire, the biggest money can buy
  const g = D.shop.gigolo;
  if (b.purse >= g.price && h.traits.fidelity < g.fidelityBelow && h.sizeTaste >= g.sizeTasteFrom && !isDayOff(ctx.state) && ctx.rng.chance(g.chance)) {
    b.purse -= g.price;
    if (hidden) ctx.log("log.her.gigolo.hidden", undefined, ["unseen"]); // [25.12] said before what came of it (her "I took him" thought used to stand above this line)
    // as big as she can hope to take: a step above her own
    const out = resolveSized(ctx, actById("sex"), { size: Math.min(g.size, Math.round(fitOf(ctx.state, "vagina") + 4)), minutes: g.minutes });
    // [02.12 playtest 76: "after the man for hire she should be stretched"] an hour with a man who knows his work: even when the
    // first try did not go, by the end of it she has taken what she could - her body keeps that
    if (out.act.id !== "sex") useBody(ctx, actById("sex"), Math.round(fitOf(ctx.state, "vagina") + 2));
    h.marriage.desire = clamp(h.marriage.desire - 2);
    if (hidden) {
      b.secretActsToday += 1;
      b.suspicion = clamp(b.suspicion + g.suspicion * content.secrecy.styleFactor[b.husband.style]);
    } else b.power = clamp(b.power + content.secrecy.powerPerTold);
    b.day!.herOut = true; // [24.12] she is out for it, like any other afternoon of her own, and comes back at the end of it
    b.day!.gigolo = true;
    ctx.emit("her:gigolo", { came: out.came });
  }
}

/** An hour and a half at the gym in town. He trains; if she came along, the women's changing room is out of his sight. */
function gym(ctx: Ctx, together: boolean) {
  const b = bs(ctx.state);
  const G = D.gym;
  const base = content.body.husband.minutes;
  b.husband.fitness = clamp((b.husband.fitness ?? 0) + G.fitness);
  b.husband.minutes = Math.min(Math.max(b.husband.minutes, base + G.minutesMax), b.husband.minutes + G.minutesPerSession);
  ctx.log(together ? "log.gym.together" : "log.gym.alone");
  // the men's changing room: nobody hides anything there
  if (ctx.rng.chance(G.lockerChance)) ctx.log(`log.gym.locker.${b.husband.size < 14 ? "small" : "plain"}.${ctx.rng.int(1, 3)}`);
  if (!together) return;
  // her side of the wall: a man she knows from the cafe trains here too
  const known = Object.values(b.patrons)
    .filter((p) => p.regular && p.memory.affinity >= G.meetAffinity)
    .sort((x, y) => y.memory.interest - x.memory.interest || x.id.localeCompare(y.id))[0];
  if (!known || !ctx.rng.chance(G.meetChance)) return;
  const tier = Math.max(1, Math.min(known.memory.tier + 1, G.maxTier));
  const options = content.acts.filter((a) => a.tier === tier && !a.only && a.id !== "drink" && !a.at && !actOff(ctx.state, a.id));
  if (options.length === 0) return;
  const act = ctx.rng.pick(options);
  const input: ConsentInput = { act: act.id, partner: known.id, loc: "town.gym", offer: 0, pressure: 0 };
  const res = ctx.engine.evaluate<ConsentInput>(CONSENT_FORMULA, ctx.state, input);
  const verdict = verdictOf(res.total);
  const open = b.mode === "open";
  const name = `@name:${known.name}`;
  b.proposals.push({ day: ctx.state.time.day, tick: -1, patron: known.id, act: act.id, loc: "town.gym", verdict, seen: open, total: res.total, rows: res.rows });
  if (b.proposals.length > 12) b.proposals.shift();
  if (verdict === "refuse") {
    known.memory.refusals += 1;
    ctx.log("log.gym.met.no", { name }, open ? undefined : ["unseen"]);
    return;
  }
  known.memory.tier = Math.max(known.memory.tier, act.tier);
  known.memory.acts[act.id] = (known.memory.acts[act.id] ?? 0) + 1;
  known.memory.interest = clamp(known.memory.interest + act.effects.interest + 4);
  known.memory.affinity = clamp(known.memory.affinity + act.effects.affinity + 2, -100, 100);
  changeHeroine(ctx, "arousal", act.effects.arousal, act.id);
  const intimate = act.place === "private";
  if (intimate) {
    const out = resolveSized(ctx, act, { size: known.size, minutes: act.minutes }, known.name);
    known.memory.sizeKnown = true;
    if (out.came) known.memory.orgasms += 1;
    b.sizeToday = Math.max(b.sizeToday ?? 0, known.size);
  }
  if (open) {
    ctx.log(intimate ? "log.gym.met.open.long" : "log.gym.met.open", { name, act: `act.${act.id}` });
    if (intimate) b.power = clamp(b.power + 2);
  } else {
    if (intimate) {
      b.secretActsToday += 1;
      b.suspicion = clamp(b.suspicion + G.lateSuspicion * content.secrecy.styleFactor[b.husband.style]);
      ctx.log("log.gym.late"); // what he sees: she took a long time in the showers
    }
    ctx.log(intimate ? "log.gym.met.truth.long" : "log.gym.met.truth", { name, act: `act.${act.id}` }, ["unseen"]);
  }
  ctx.emit("gym:met", { patron: known.id, act: act.id, intimate });
}

/** She gets the thing in her hands: only now does she have something to say about it. */
function present(ctx: Ctx, kind: "outfit" | "toy", id: string, inShop: boolean) {
  const b = bs(ctx.state);
  const h = b.heroine;
  const S = D.herDay.shopping;
  if (kind === "outfit") {
    const o = content.outfits.find((x) => x.id === id)!;
    b.owned.push(o.id);
    // a present she is not ready for is still a present, but it stays in the wardrobe; trying it on herself helps
    const ready = h.traits.openness + content.manners.askOutfitBonus + (inShop ? S.tryOn : 0) >= wantsFrom(o);
    changeHeroine(ctx, "mood", ready ? 4 : 1, "present");
    ctx.log(`log.${inShop ? "buy" : "give"}.outfit${ready ? "" : ".shy"}`, { outfit: `outfit.${o.id}` });
  } else {
    const t = D.shop.toys.find((x) => x.id === id)!;
    b.toys.push(t.id);
    const ok = h.traits.openness >= 40;
    if (ok) changeHeroine(ctx, "arousal", 5, "present");
    else changeHeroine(ctx, "mood", -2, "present");
    // a toy bigger than him says something about him, and she hears it
    if (t.size > b.husband.size + 2) b.power = clamp(b.power + 2);
    ctx.log(`log.${inShop ? "buy" : "give"}.toy${ok ? "" : ".shy"}`, { toy: `toy.${t.id}` });
  }
  ctx.emit("presented", { kind, id });
}

// [01.12 playtest 70: "cleaning should give diminishing returns"] the first minutes with a rag do the most: a filthy hall gets twice the base
// rate, a half-clean one the base rate, an almost clean one next to nothing - so a quick wipe is worth it and polishing is not.
const CLEAN_ENOUGH = 95;
const cleanPerMinute = (clean: number, rate: number) => Math.max(0.1, rate * 2 * (1 - clean / 100));
export function registerDay(api: ModApi) {
  // What he bought without her waits in a bag until they are in one room.
  api.actions.register({
    id: GIVE,
    labelKey: "action.give",
    describe: (a) => ({ key: "action.give.item", params: { item: `${a.payload!.kind}.${a.payload!.id}` } }),
    enumerate(state) {
      const b = bs(state);
      if (!b.bag?.length || state.time.phase === "summary" || b.encounter || b.caught || b.reaction || b.night?.sex || b.day?.busy) return [];
      if (state.where[HUSBAND] !== state.where[WIFE]) return [];
      return b.bag.filter((x) => x.kind !== "toy" || !flagOff(state, "toy_buy")).map((x) => ({ type: GIVE, payload: { kind: x.kind, id: x.id } }));
    },
    apply(ctx, action) {
      const b = bs(ctx.state);
      const { kind, id } = action.payload as { kind: "outfit" | "toy"; id: string };
      b.bag = (b.bag ?? []).filter((x) => x.id !== id);
      present(ctx, kind, id, false);
    },
  });
  // "Come to the shops with me": she walks there with him and stays a while, so what he buys she sees and tries on.
  api.actions.register({
    id: SHOP_TOGETHER,
    labelKey: "action.shop_together",
    enumerate(state) {
      const b = bs(state);
      const day = b.day;
      const S = D.herDay.shopping;
      if (state.time.phase !== "prep" || !day || day.busy || day.herOut || day.her?.task === "away" || day.her?.task === "shopping" || b.night) return [];
      if (state.where[HUSBAND] !== state.where[WIFE] || inTown(state.where[HUSBAND])) return [];
      return day.left >= D.herDay.walkToTown * 2 + S.minutes / 2 ? [{ type: SHOP_TOGETHER }] : [];
    },
    apply(ctx) {
      const b = bs(ctx.state);
      const S = D.herDay.shopping;
      ctx.log("log.shop_together");
      passPrep(ctx, D.herDay.walkToTown + D.herDay.walkInTown);
      ctx.state.where[HUSBAND] = "town.shops";
      ctx.state.where[WIFE] = "town.shops";
      b.day!.her = { task: "shopping", left: S.minutes };
      changeHeroine(ctx, "mood", S.mood, "out together");
      ctx.emit("day:shopping");
    },
  });

  // [24.12] The afternoon is over: whatever she was doing in it is over too. Her task stayed on the books through the evening and the
  // night ("away", "solo", "wash"), and things that ask "is she out? is she at her drawer?" answered yes for hours: she never came up to
  // a tied husband during the shift, a walk into the bedroom at night read as walking in on her alone.
  api.events.on("phase:exit", (ctx, e) => {
    const day = bs(ctx.state).day;
    if (e.payload!.phase !== "prep" || !day?.her) return;
    day.her = { task: "bar", left: 0 };
    day.herOut = false;
  }, -90);
  api.events.on(
    "phase:enter",
    (ctx, e) => {
      if (e.payload!.phase !== "prep") return;
      const b = bs(ctx.state);
      // the first day starts at noon; after that the day is as long as he made it by getting up
      // (the clock was set for the morning a moment ago: the afternoon is what is left of it until opening)
      const ends = dayEndsAt(ctx.state);
      const left = ctx.state.time.day > 1 ? Math.max(60, ends - ctx.state.time.minute) : D.minutes;
      b.day = { left, done: [], arrivals: D.upgrades.filter((u) => u.arrivals && b.upgrades.includes(u.id)).reduce((s, u) => s + u.arrivals!, 0) }; // the sign, the terrace: every evening
      ctx.state.time.minute = Math.max(ctx.state.time.day > 1 ? ctx.state.time.minute : 0, ends - left);
      // asleep late, she is still in bed: nothing of her morning happens until she is up
      const lie = Math.round(b.herSleepsIn ?? 0);
      b.herSleepsIn = undefined;
      if (ctx.state.time.day > 1 && lie >= 20 && b.day && !b.stayedUp) {
        b.day.her = { task: "rest", left: Math.min(lie, b.day.left) };
        ctx.state.where[WIFE] = "home.bedroom";
        if (lie >= 90) ctx.log("log.morning.she_sleeps.long", { hours: Math.max(2, Math.round(lie / 60)) }); // [24.12] not "another 132 minutes"
        else ctx.log("log.morning.she_sleeps", { minutes: Math.max(10, Math.round(lie / 10) * 10) });
        return;
      }
      if (ctx.state.time.day > 1) herMorning(ctx);
      if (b.day.herOut) b.day.her = { task: "bar", left: 1 }; // (she goes once the morning has been told: the handler below)
      else herNext(ctx);
    },
    -10, // after the clock is set for the phase
  );
  api.events.on("phase:enter", (ctx, e) => void (e.payload!.phase === "prep" && bs(ctx.state).day?.herOut && bs(ctx.state).day?.her?.task === "bar" && herNext(ctx)), -150);
  api.events.on("shift:end", (ctx) => {
    const b = bs(ctx.state);
    if (b.clean < D.clean.dirtyBelow) {
      addReputation(ctx, -D.clean.dirtyReputation);
      ctx.log("log.day.dirty");
    }
  });

  api.actions.register({
    id: DAY_DO,
    labelKey: "action.day",
    describe: (a) => {
      const act = D.activities.find((x) => x.id === a.payload!.do)!;
      return { key: `action.day.${act.id}`, params: { minutes: act.minutes, cost: act.cost ?? 0, money: act.money ?? 0 } };
    },
    enumerate(state) {
      const b = bs(state);
      if (state.time.phase !== "prep" || !b.day || b.day.busy || b.night?.sex) return [];
      const day = b.day;
      // doing something together needs her within reach: at home with him, or not out on her own
      // [24.12] (nor out of the shower or out of the bedroom she has locked: "sit with her" used to fetch her to the bar from under the water)
      const herFree = (a: Activity) => !a.withHer || (!day.herOut && !["away", "wash", "solo"].includes(day.her?.task ?? ""));
      return D.activities
        .filter((a) => (a.gradual ? day.left > 0 : !day.done.includes(a.id) && a.minutes <= day.left) && isAt(state, a.at) && herFree(a) && canDo(state, a.energy) && (!a.cost || b.money >= a.cost) && !(a.clean && b.clean >= 95))
        .filter((a) => !a.dayOff || (isDayOff(state) && !day.done.some((d) => d.startsWith("date_")) && b.sundayOut?.day !== state.time.day)) // the Sunday dates: one a Sunday, and not after a Sunday spent with someone else
        .filter((a) => !(a.arrivals && isDayOff(state))) // [25.12] no flyers and no guitarist on the day the doors stay shut (he could pay 250 for an evening that does not happen)
        .map((a) => ({ type: DAY_DO, payload: { do: a.id } }));
    },
    apply(ctx, action) {
      const b = bs(ctx.state);
      const a = D.activities.find((x) => x.id === action.payload!.do)!;
      if (a.cost) addMoney(ctx, -a.cost, a.id);
      // cleaning takes as long as there is dirt: an almost clean hall is a few minutes, not the full hour
      let need = a.minutes;
      if (a.gradual && a.clean) {
        need = 0;
        for (let c = b.clean; c < CLEAN_ENOUGH && need < a.minutes; need++) c += cleanPerMinute(c, a.clean / a.minutes);
        need = Math.max(1, need);
      }
      b.day!.busy = { id: a.id, left: Math.min(a.minutes, need, b.day!.left) };
      if (a.withHer) {
        // she comes along and stays with him for as long as it takes
        ctx.state.where[WIFE] = ctx.state.where[HUSBAND]!;
        b.day!.her = { task: "with_you", left: a.minutes };
        // out in town together: the picture is of the two of them, hand in hand
        if ((ctx.state.where[HUSBAND] ?? "").startsWith("town.")) glance(ctx, "him_hug", ctx.state.where[HUSBAND], [{ id: WIFE, role: "wife" }, { id: HUSBAND, role: "husband" }]);
      }
      ctx.log("log.day.start", { what: `day.${a.id}`, minutes: a.minutes });
      ctx.emit("day:started", { do: a.id });
    },
  });
  // Dropping it half way: the time is gone, and so is the money.
  api.actions.register({
    id: DAY_STOP,
    labelKey: "action.day.stop",
    enumerate: (state) => (state.time.phase === "prep" && bs(state).day?.busy ? [{ type: DAY_STOP }] : []),
    apply(ctx) {
      const day = bs(ctx.state).day!;
      const a = D.activities.find((x) => x.id === day.busy!.id)!;
      const spent = day.busy!.spent ?? 0;
      ctx.log(a.gradual ? "log.day.stop.gradual" : "log.day.stop", { what: `day.${a.id}`, minutes: spent });
      day.busy = undefined;
      if (a.gradual && spent > 0) {
        herShare(ctx, a, spent / a.minutes);
        ctx.emit("day:did", { do: a.id, share: spent / a.minutes });
      }
    },
  });
  // The afternoon is waited through like the evening: a stretch at a time, or until what he is doing is done.
  api.actions.register({
    id: PREP_WAIT,
    labelKey: "action.wait",
    describe: (a) => (a.payload?.until ? { key: "action.wait.done" } : { key: "action.wait.minutes", params: { minutes: a.payload!.minutes as number } }),
    enumerate(state) {
      const day = bs(state).day;
      if (state.time.phase !== "prep" || !day || day.left <= 0 || bs(state).night?.sex) return [];
      const all = bs(state).viewAll === true;
      const flags: Record<string, number> = all ? { all: 1 } : {};
      const out: { type: string; payload: Record<string, string | number> }[] = (herScene(state, all) ? [1, 5, 15] : [5, 15, 60]).filter((m) => m <= Math.max(5, day.left)).map((m) => ({ type: PREP_WAIT, payload: { minutes: m, ...flags } }));
      if (day.busy) out.push({ type: PREP_WAIT, payload: { until: "done" } });
      return out;
    },
    accepts: (state, a) => state.time.phase === "prep" && !!bs(state).day && (a.payload?.until === "done" ? !!bs(state).day!.busy : Number.isInteger(a.payload?.minutes) && (a.payload!.minutes as number) > 0),
    apply(ctx, action) {
      const day = bs(ctx.state).day!;
      passPrep(ctx, action.payload?.until ? (day.busy?.left ?? 0) : (action.payload!.minutes as number), action.payload?.all === 1);
    },
  });
  // Walking takes time too; walking off in the middle of something drops it.
  api.events.on("entity:moved", (ctx, e) => {
    if (e.payload!.id !== HUSBAND || ctx.state.time.phase !== "prep") return;
    const day = bs(ctx.state).day;
    if (!day) return;
    if (day.busy) {
      // walking off in the middle of something they were doing together is not the same as going to open up
      const withHer = D.activities.find((x) => x.id === day.busy!.id)?.withHer && day.her?.task === "with_you";
      ctx.log("log.day.stop", { what: `day.${day.busy.id}` });
      day.busy = undefined;
      if (withHer) {
        changeHeroine(ctx, "mood", D.leftHer.mood, "left alone");
        bs(ctx.state).heroine.marriage.resent = clamp(bs(ctx.state).heroine.marriage.resent + D.leftHer.resent);
        ctx.log("log.day.left_her");
      }
    }
    // he walks into that shop and she is there, at the shelf: she had not said where exactly she was going
    if (e.payload!.to === SEXSHOP && ctx.state.where[WIFE] === SEXSHOP && day.her?.task === "away" && !day.metAtShop) {
      day.metAtShop = true;
      const h = bs(ctx.state).heroine;
      const toy = nextToy(ctx.state);
      ctx.log(h.traits.openness >= D.herDay.shopping.boldOpenness ? "log.sexshop.meets.bold" : "log.sexshop.meets.shy");
      if (bs(ctx.state).mode === "hidden") bs(ctx.state).suspicion = clamp(bs(ctx.state).suspicion + 3);
      if (toy) holdsToy(ctx, toy.size);
    }
    // out shopping together and he turns into that door: she comes in with him, or stands outside until he asks twice
    if (e.payload!.to === SEXSHOP && day.her?.task === "shopping" && ctx.state.where[WIFE] === "town.shops") {
      const h = bs(ctx.state).heroine;
      ctx.state.where[WIFE] = SEXSHOP;
      const bold = h.traits.openness >= D.herDay.shopping.boldOpenness;
      ctx.log(bold ? "log.sexshop.together.bold" : "log.sexshop.together.shy");
      changeHeroine(ctx, "arousal", bold ? 4 : 2, "the shop");
      const toy = nextToy(ctx.state);
      if (toy) holdsToy(ctx, toy.size);
    }
    // she said she would be here, and she is not
    if (day.herOut && day.cover === e.payload!.to && !day.coverSeen && bs(ctx.state).mode === "hidden") {
      day.coverSeen = true;
      bs(ctx.state).suspicion = clamp(bs(ctx.state).suspicion + D.herDay.notThereSuspicion * content.secrecy.styleFactor[bs(ctx.state).husband.style]);
      ctx.log("log.her.not_there", { where: `loc.${day.cover}` });
    }
    const far = inTown(e.payload!.from as string) !== inTown(e.payload!.to as string);
    passPrep(ctx, far ? D.herDay.walkToTown : inTown(e.payload!.to as string) ? D.herDay.walkInTown : 1);
  });
  // The town is a place for the afternoon; he is back behind the door by opening time.
  // he does not set out for town with no time to get back - but once there he can always walk on and walk home (the clock simply stops at opening time)
  // During the evening he can go out too, leaving the bar to her, only not in its last hour and a half.
  api.locations.guard((state, actor, from, to) => {
    if (actor !== HUSBAND || !inTown(to) || inTown(from)) return true;
    if (state.time.phase === "prep") return (bs(state).day?.left ?? 0) > D.herDay.walkToTown * 2;
    const sh = bs(state).shift;
    return state.time.phase === "shift" && !!sh && !bs(state).caught && !bs(state).night?.sex && sh.tick < TICKS_PER_SHIFT + (sh.early ?? 0) - bal.shift.awayLastMinutes;
  });
  api.events.on(
    "phase:enter",
    (ctx, e) => {
      if (e.payload!.phase !== "shift") return;
      // he may still be out: the evening starts without him, and she is behind the bar
      const b = bs(ctx.state);
      if (inTown(ctx.state.where[HUSBAND])) {
        b.shift!.awaySince = 0;
        ctx.log("log.away.opens");
      }
      if (inTown(ctx.state.where[WIFE])) ctx.state.where[WIFE] = "cafe.bar";
      if (b.day) b.day.busy = undefined;
    },
    50,
  );

  // Shops (in town) and upgrades (any afternoon).
  api.actions.register({
    id: BUY,
    labelKey: "action.buy",
    describe: (a) => ({ key: `action.buy.${a.payload!.kind}`, params: { item: `${a.payload!.kind === "upgrade" ? "upgrade" : a.payload!.kind}.${a.payload!.id}`, cost: a.payload!.cost as number } }),
    enumerate(state) {
      const b = bs(state);
      if ((state.time.phase !== "prep" && !(state.time.phase === "shift" && inTown(state.where[HUSBAND]))) || !b.day || b.night?.sex) return [];
      const out: { type: string; payload: Record<string, string | number> }[] = [];
      if (b.day.busy) return [];
      if (state.where[HUSBAND] === "town.shops") {
        const bag = (b.bag ?? []).map((x) => x.id);
        for (const o of content.outfits) if (!o.shop && !b.owned.includes(o.id) && !bag.includes(o.id) && b.money >= o.price) out.push({ type: BUY, payload: { kind: "outfit", id: o.id, cost: o.price } });
      }
      if (state.where[HUSBAND] === SEXSHOP) {
        const bag = (b.bag ?? []).map((x) => x.id);
        if (!flagOff(state, "toy_buy")) for (const t of D.shop.toys) if (!b.toys.includes(t.id) && !bag.includes(t.id) && b.money >= t.price) out.push({ type: BUY, payload: { kind: "toy", id: t.id, cost: t.price } });
        for (const n of content.outfits) if (n.shop === "adult" && !b.owned.includes(n.id) && !bag.includes(n.id) && b.money >= n.price) out.push({ type: BUY, payload: { kind: "outfit", id: n.id, cost: n.price } });
      }
      for (const g of goodsToBuy(state)) out.push({ type: BUY, payload: { kind: "item", id: g.id, cost: g.price } }); // [12.12] the pharmacy counter and the shelf next to the toys (play.yaml)
      if (["town.shops", "town.square"].includes(state.where[HUSBAND] ?? "")) // not among the toys or at the market stalls
        for (const u of D.upgrades) if (!b.upgrades.includes(u.id) && canPay(state, u.cost) && state.time.day >= (u.fromDay ?? 0) && (!u.after || b.upgrades.includes(u.after))) out.push({ type: BUY, payload: { kind: "upgrade", id: u.id, cost: u.cost } });
      return out;
    },
    apply(ctx, action) {
      const b = bs(ctx.state);
      const { kind, id } = action.payload as { kind: string; id: string };
      if (kind === "item") return void buyGood(ctx, id);
      if (kind === "outfit" || kind === "toy") {
        const price = kind === "outfit" ? content.outfits.find((x) => x.id === id)!.price : D.shop.toys.find((x) => x.id === id)!.price;
        addMoney(ctx, -price, kind);
        // she is there to see it and try it on, or it goes home in a bag until he gives it to her
        if (ctx.state.where[WIFE] === ctx.state.where[HUSBAND]) {
          present(ctx, kind, id, true);
          if (kind === "toy") holdsToy(ctx, D.shop.toys.find((x) => x.id === id)!.size); // she turns the box over in her hands
        }
        else {
          (b.bag = b.bag ?? []).push({ kind, id });
          ctx.log(`log.buy.${kind}.bag`, { [kind]: `${kind}.${id}` });
        }
      } else {
        const u = D.upgrades.find((x) => x.id === id)!;
        if (b.money < u.cost) ctx.log("log.supplies.credit");
        addMoney(ctx, -u.cost, "upgrade");
        b.upgrades.push(u.id);
        b.today.supplies += u.cost;
        if (u.bill) b.billBonus += u.bill;
        if (u.reputation) addReputation(ctx, u.reputation);
        ctx.log(`log.buy.upgrade.${u.id}`);
      }
      ctx.emit("bought", { kind, id });
    },
  });

  api.formulas.addFactor<TipInput>(TIP_FORMULA, {
    id: "tip.clean",
    labelKey: "factor.tip.clean",
    order: 32,
    eval: (state, { bill }) => Math.round(((bill * D.clean.tipShare * (bs(state).clean - 50)) / 50 / 4) * 10) / 10 || null,
  });
  api.formulas.addFactor<TipInput>(TIP_FORMULA, {
    id: "tip.interior",
    labelKey: "factor.tip.interior",
    order: 33,
    eval: (state, { bill }) => {
      const share = D.upgrades.filter((u) => u.tip && has(state, u.id)).reduce((s, u) => s + u.tip!, 0);
      return share ? (bill * share) / 4 : null;
    },
  });

  api.invariants.add("day", (s) => {
    const b = bs(s);
    if (b.clean < 0 || b.clean > 100) return `cleanliness out of range: ${b.clean}`;
    if (b.purse < 0) return `her purse is negative: ${b.purse}`;
    if (b.day && (b.day.left < 0 || b.day.left > 1440)) return `afternoon minutes out of range: ${b.day.left}`;
    if (b.day?.busy && !D.activities.some((a) => a.id === b.day!.busy!.id)) return `unknown activity in progress: ${b.day.busy.id}`;
    for (const id of b.owned) if (!content.outfits.some((o) => o.id === id)) return `unknown outfit owned: ${id}`;
    if (!b.owned.includes(b.heroine.outfit)) return `she wears an outfit she does not own: ${b.heroine.outfit}`;
    return null;
  });
}
