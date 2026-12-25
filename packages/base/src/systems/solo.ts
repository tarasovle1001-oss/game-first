import { detail } from "./glance";
import { actOff, detailOff, flagOff } from "./kinks";
import { toyClass } from "./body";
import type { Ctx, GameState, ModApi } from "@tc/core";
import { content } from "../content";
import { think } from "./mind";
import { bs, clamp, HUSBAND, WIFE } from "../state";
import { fitOf, useBody } from "./body";
import { actById } from "./encounters";
import { changeHeroine } from "./heroine";
import { husbandNextTo } from "./places";

const S = content.day.shop;
const So = S.solo;
const BED = "home.bedroom";

/**
 * Her own drawer. A woman who is left wanting and will not go to another man still has somewhere to take it:
 * she buys a toy out of her own tips, uses it before the doors open, and when she has outgrown it she buys the next one.
 * This is how her body changes in a faithful game, and what her purse is for.
 */
export function registerSolo(api: ModApi) {
  // toys switched off (kinks.yaml), even in the middle of a game: what is in the drawer stays there, she has her fingers
  const owned = (state: GameState) => (flagOff(state, "toy_buy") ? [] : S.toys.filter((t) => bs(state).toys.includes(t.id)).sort((x, y) => x.size - y.size));

  // Morning: is it time for a bigger one, and can she pay for it herself?
  api.events.on("phase:enter", (ctx, e) => {
    if (e.payload!.phase !== "prep") return;
    const b = bs(ctx.state);
    const h = b.heroine;
    const mine = owned(ctx.state);
    const biggest = mine[mine.length - 1]?.size ?? 0;
    const fit = Math.max(fitOf(ctx.state, "vagina"), biggest ? 0 : So.firstSize);
    // none yet and she is wanting; or what she has no longer does anything for her
    // ...or she is simply curious about a size: what she has read about, seen in a man's trousers, or tried and could not take
    const curious = h.sizeTaste >= So.curious.sizeTaste && ctx.rng.chance(So.curious.chance + ((h.seenSize ?? 0) > b.husband.size + 6 ? So.curious.seen : 0));
    const wants = biggest === 0 ? h.frustration >= So.buyAt || curious : fit >= biggest - So.outgrown && (h.frustration >= So.buyAt / 2 || curious);
    // [24.12] not a box a day: after one she bought herself, the next size waits a few days (day.yaml shop.browse.toyGap)
    if (b.toyTrip !== undefined && ctx.state.time.day - b.toyTrip < S.browse.toyGap) return;
    if (!wants || flagOff(ctx.state, "toy_buy")) return; // toys switched off (kinks.yaml): she does not go for one
    const next = S.toys.filter((t) => !b.toys.includes(t.id) && t.size > Math.max(biggest, fit + 1.5) && t.size >= So.firstSize && t.size <= fit + S.toyStretchAbove).sort((x, y) => x.size - y.size)[0];
    if (!next || b.purse < next.price) return;
    // she does not have it the moment she wakes up: today she finds an hour to go to the shops for it (day.ts: her trip, browse)
    b.wantsToy = true;
  });
  api.events.on("her:bought", (ctx, e) => {
    if (e.payload!.kind !== "toy") return;
    const b = bs(ctx.state);
    b.wantsToy = false;
    const toy = S.toys.find((t) => t.id === e.payload!.id);
    if (toy) detail(ctx, { id: "toy_drawer", who: WIFE, tags: { tsize: String(toyClass(toy.size)) }, secret: b.mode === "hidden" });
  });

  // In the afternoon she shuts herself in for a while: the decision is taken in the morning, the time is hers.
  api.events.on("phase:enter", (ctx, e) => {
    if (e.payload!.phase !== "prep") return;
    const b = bs(ctx.state);
    const h = b.heroine;
    b.solo = undefined;
    if (b.soloDay === ctx.state.time.day || !b.day) return;
    // wanting drives her to it; with a toy in the drawer she also simply takes it out now and then, by how much she needs
    // ...and a size she could not take is something to work on
    const drive = So.idleBase + h.traits.libido * So.idlePerLibido + h.frustration * So.idlePerFrustration + ((h.wantSize ?? 0) > fitOf(ctx.state, "vagina") && owned(ctx.state).length > 0 ? So.train : 0);
    if (h.frustration < So.at && !(owned(ctx.state).length > 0 ? ctx.rng.chance(drive) : ctx.rng.chance(drive * So.fingersShare))) return;
    // some time in the afternoon, when she has a moment: the minute is picked on the first tick, once the length of the afternoon is known
    // (picked here it always came out as "half an hour before opening", and a husband who opens early never left her that half hour)
    b.solo = { at: -1, zone: "vagina" };
  });
  api.events.on("prep:tick", (ctx) => {
    const b = bs(ctx.state);
    const day = b.day;
    // [01.12 Alexey] more than once a day: an hour or two after one session she may shut herself in again, by how much she needs it
    if (b.solo?.done && b.solo.again === undefined && day) {
      const h = b.heroine;
      const n = b.solo.n ?? 1;
      const want = So.again.base + h.traits.libido * So.again.perLibido + h.frustration * So.again.perFrustration + ((h.wantSize ?? 0) > fitOf(ctx.state, "vagina") && owned(ctx.state).length > 0 ? So.again.train : 0);
      const at = day.left - ctx.rng.int(So.again.gap[0], So.again.gap[1]);
      if (n < So.again.perDay && at > 20 && ctx.rng.chance(want)) b.solo = { at, zone: "vagina", n: n + 1 };
      else b.solo.again = false;
      return;
    }
    if (!b.solo || b.solo.started !== undefined || !day) return;
    if (b.solo.at < 0) b.solo.at = Math.round(day.left * (So.window[0] + ctx.rng.float() * (So.window[1] - So.window[0])));
    if (day.left > b.solo.at) return;
    if (!day.her || ["away", "with_you", "shopping", "quiet", "wash"].includes(day.her.task) || day.herOut || b.night) return;
    if (b.sundayOut?.day === ctx.state.time.day) return; // [24.12] a day spent in another man's bed: she does not come home to her drawer
    if (ctx.state.where[HUSBAND] === BED) return; // not with him in the room
    const lastLine = ctx.state.log.at(-1);
    if (lastLine?.key.startsWith("log.day.date") && lastLine.minute === ctx.state.time.minute && lastLine.day === ctx.state.time.day) return; // [25.12] not in the very minute they come back from a date (her door shut before the line about whom they met on the way)
    const h = b.heroine;
    // the back way is for a woman who likes it, or whom a husband has taught to
    // ...or one curious about it from the start (her anal taste at setup): rarer, and only with a toy small enough for there.
    // Without this the back never opened at all: guests need it to take them, and only acts there taught her the taste
    // [01.12 Alexey] the back way on her own is a matter of who she is: a plain wife hardly, a shy one with curiosity now and then,
    // an open one often. Openness + taste for size against a bar (both grow in play); once she has liked it, it is hers.
    // (was: "taught" from stretch 6, which every wife has from the start - so even "ordinary" trained it to 27 cm in a month)
    const taught = (h.tastes.acts.anal ?? 0) > 0 || h.body.anus.stretch >= So.analTaughtAt;
    const lean = Math.max(0, Math.min(1, (h.traits.openness + h.sizeTaste - So.analBar) / So.analSpan));
    const fits = owned(ctx.state).some((t) => t.size <= fitOf(ctx.state, "anus") + content.day.shop.toyStretchAbove);
    const anal = (taught ? ctx.rng.chance(So.analChance) : fits && lean > 0 ? ctx.rng.chance(So.analChance * lean) : false) && !detailOff(ctx.state, "detail_toy_a") && !actOff(ctx.state, "anal");
    b.solo.zone = anal ? "anus" : "vagina";
    b.solo.started = ctx.state.time.minute;
    b.soloDay = ctx.state.time.day;
    const minutes = ctx.rng.int(So.minutes[0], So.minutes[1]);
    day.her = { task: "solo", left: minutes };
    b.solo.minutes = minutes;
    ctx.state.where[WIFE] = BED;
    const heard = husbandNextTo(ctx.state, BED);
    ctx.log(heard ? "log.solo.goes.heard" : "log.solo.goes", undefined, heard || b.mode !== "hidden" ? undefined : ["unseen"]);
  });
  // He opens the bedroom door on her.
  api.events.on("entity:moved", (ctx, e) => {
    const b = bs(ctx.state);
    if (e.payload!.id !== HUSBAND || e.payload!.to !== BED || b.day?.her?.task !== "solo" || !b.solo) return;
    // [24.12] only while it is going on: the afternoon's "solo" was still on the books in the evening, and walking in on her with a guest in their bed read "she freezes, then does not stop" as if she were alone
    if (ctx.state.time.phase !== "prep" || ctx.state.where[WIFE] !== BED || b.encounter) return;
    const h = b.heroine;
    const easy = b.mode === "open" || h.traits.openness >= So.watchOpenness || (h.marriage.desire >= 60 && h.arousal >= 60);
    if (easy) {
      // she does not stop: he may stay and look
      b.solo.watched = true;
      changeHeroine(ctx, "arousal", 6, "watched");
      ctx.log("log.solo.walkin.stays");
      return;
    }
    // "I'm changing!": she stops, he is out of the door, and she is cross with him for a while
    ctx.state.where[HUSBAND] = e.payload!.from as string;
    h.marriage.resent = clamp(h.marriage.resent + So.interrupted.resent);
    changeHeroine(ctx, "mood", So.interrupted.mood, "interrupted");
    ctx.log("log.solo.walkin.out");
    finishSolo(ctx, true);
  });
  api.events.on("solo:end", (ctx) => finishSolo(ctx, false));
  // [01.12 playtest 70] it is a scene with time in it, not one line at the end: a third and two thirds of the way in, what she is doing now
  // (with the toy and its size). He reads it only when he is in the room; the player who watches everything reads it marked as unseen.
  api.events.on("solo:minute", (ctx) => {
    const b = bs(ctx.state);
    const so = b.solo;
    const left = b.day?.her?.task === "solo" ? b.day.her.left : undefined;
    if (!so || so.done || !so.minutes || left === undefined) return;
    const stage = so.minutes - left >= (so.minutes * 2) / 3 ? 2 : so.minutes - left >= so.minutes / 3 ? 1 : 0;
    if (stage <= (so.said ?? 0)) return;
    so.said = stage;
    const zone = so.zone as "vagina" | "anus";
    const toy = owned(ctx.state).filter((t) => t.size <= fitOf(ctx.state, zone) + S.toyStretchAbove).sort((x, y) => y.size - x.size)[0];
    const kind = !toy ? "fingers" : zone === "anus" ? "anus" : "toy";
    ctx.log(`log.solo.mid.${kind}.${stage === 1 ? "a" : "b"}.${ctx.rng.int(1, 2)}`, toy ? { toy: `toy.${toy.id}`, size: toy.size } : undefined, so.watched && ctx.state.where[HUSBAND] === BED ? undefined : ["unseen"]);
  });
  // five o'clock comes in the middle of it: she finishes quickly and comes down
  api.events.on("phase:exit", (ctx, e) => {
    if (e.payload!.phase === "prep" && bs(ctx.state).day?.her?.task === "solo") finishSolo(ctx, false);
  }, 60);

  /** What a session does for her: by how long she had, and whether he burst in. */
  const finishSolo = (ctx: Ctx, cut: boolean) => {
    const b = bs(ctx.state);
    const h = b.heroine;
    const so = b.solo;
    if (!so || so.started === undefined || so.done) return;
    so.done = true;
    if (b.day?.her?.task === "solo") b.day.her.left = 0;
    const zone = so.zone as "vagina" | "anus";
    const anal = zone === "anus";
    const toy = owned(ctx.state).filter((t) => t.size <= fitOf(ctx.state, zone) + S.toyStretchAbove).sort((x, y) => y.size - x.size)[0];
    const heard = so.watched || ctx.state.where[HUSBAND] === BED || husbandNextTo(ctx.state, BED);
    const tags = heard || b.mode !== "hidden" ? undefined : ["unseen"];
    if (cut) {
      // nothing came of it: she is more wound up than before
      h.frustration = clamp(h.frustration + 3);
      changeHeroine(ctx, "arousal", 8, "interrupted");
      ctx.emit("solo:did", { zone, cut: true });
      return;
    }
    // who she thinks of: once she has seen what other men have, not always her husband. That is how a faithful wife moves with no man touching her.
    const seenBig = (h.seenSize ?? 0) > b.husband.size + 6;
    const fantasy = seenBig || h.sizeTaste >= So.curious.sizeTaste ? (toy ? 1 : So.fantasy.fingersShare) : 0;
    if (fantasy > 0) {
      h.traits.openness = clamp(h.traits.openness + So.fantasy.openness * fantasy);
      h.traits.fidelity = clamp(h.traits.fidelity - So.fantasy.fidelity * fantasy);
      h.sizeTaste = clamp(h.sizeTaste + So.fantasy.sizeTaste * fantasy);
      think(ctx, seenBig ? "thought.solo.fantasy.seen" : "thought.solo.fantasy", true);
    }
    if (!toy) {
      // only her fingers: it takes the edge off and changes nothing in her body
      h.frustration = clamp(h.frustration - So.relief / 2);
      h.orgasms += 1;
      changeHeroine(ctx, "arousal", -h.arousal * 0.5, "alone");
      ctx.log(heard ? "log.solo.fingers.heard" : "log.solo.fingers", undefined, tags);
      ctx.emit("solo:did", { zone });
      return;
    }
    useBody(ctx, actById(anal ? "anal" : "sex"), toy.size, S.solo.stretchShare); // half an hour of working at it on purpose is not one act with a guest
    h.frustration = clamp(h.frustration - So.relief);
    h.orgasms += 1;
    h.satisfied = S.toySatisfied;
    changeHeroine(ctx, "arousal", -h.arousal * 0.8, "alone");
    changeHeroine(ctx, "energy", -3, "alone");
    h.sizeTaste = clamp(h.sizeTaste + Math.min(2, Math.max(0, toy.size - b.husband.size) * 0.4));
    b.lastToy = { id: toy.id, size: toy.size, zone, day: ctx.state.time.day };
    ctx.log(`log.solo.${zone}${heard ? ".heard" : ""}`, { toy: `toy.${toy.id}` }, tags);
    detail(ctx, { id: anal ? "toy_a" : "toy_v", who: WIFE, tags: { tsize: String(toyClass(toy.size)), gape: String(Math.min(3, Math.floor(h.body[anal ? "anus" : "vagina"].stretch / 25))) }, secret: !heard });
    ctx.emit("solo:did", { zone, toy: toy.id, size: toy.size, heard });
  };
}
