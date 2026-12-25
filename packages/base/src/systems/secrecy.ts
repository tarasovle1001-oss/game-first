// NTR and NTS. While it is hidden, what he notices turns into suspicion. Walking in on them,
// or a confession, opens it for good. Once open, his presence stops being a wall and her power over him grows.
import { onNightMinute } from "./rhythm";
import type { Ctx, ModApi } from "@tc/core";
import { content } from "../content";
import { bs, clamp, HUSBAND, WIFE } from "../state";
import { actById, endEncounter, isIntimate } from "./encounters";
import { changeHeroine } from "./heroine";
import { actOff, flagOff } from "./kinks";
import { NIGHT_ACTS, hisActOpen } from "./bed/acts";
import { HALL, husbandNextTo, husbandSees, isDayOff } from "./places";

/** Minutes into her night at which its beats come: two on the way, then the end. */
const HER_NIGHT = [3, 7, 11];
export const CAUGHT_STOP = "base/caught-stop";
export const CAUGHT_WATCH = "base/caught-watch";
export const CONFRONT = "base/confront";
const S = content.secrecy;

function suspect(ctx: Ctx, amount: number) {
  const b = bs(ctx.state);
  if (b.mode !== "hidden") return;
  b.suspicion = clamp(b.suspicion + amount * S.styleFactor[b.husband.style]);
}

/** One-way: from here on she does not hide it. */
export function goOpen(ctx: Ctx, reason: string) {
  const b = bs(ctx.state);
  if (b.mode === "open") return;
  b.mode = "open";
  b.suspicion = 100;
  b.secretKnows = false;
  b.caught = null;
  ctx.log("log.mode.open");
  ctx.emit("mode:changed", { mode: "open", reason });
}

export const DOOR = "base/door";
export function registerSecrecy(api: ModApi) {
  api.events.on("encounter:started", (ctx, e) => {
    const b = bs(ctx.state);
    const { witnessed, tier, intimate } = e.payload as { witnessed: boolean; tier: number; intimate: boolean };
    if (b.mode === "hidden") {
      if (witnessed && tier >= 2) suspect(ctx, tier * S.sawPublicPerTier);
      if (!witnessed && intimate) {
        b.secretActsToday += 1;
        const { patron, loc } = e.payload as { patron: string; loc: string };
        const name = `@name:${b.patrons[patron]!.name}`;
        // (once, when they go: not at every new thing they do behind the door, and not for a man of the company who was in there already)
        const inside = (e.payload as { switched?: boolean }).switched || b.shift?.visits.find((v) => v.patron === patron)?.group;
        if (husbandSees(ctx.state, HALL) && !inside) {
          // he watches them walk off together
          suspect(ctx, S.sawThemLeave);
          // [24.12] (her excuse a line above has already told it: "I am out of napkins" - and he gets up a minute later. "You see him whisper
          // to her and they walk out together" right after it was the same exit told a second, different way)
          if (!ctx.state.log.some((x) => x.turn === ctx.state.turn && /^log\.leave\.(excuse|offer)/.test(x.key))) ctx.log("log.hint.left_together", { name, room: `loc.${loc}` });
          if (b.shift) b.shift.interrupt = true;
        } else if (husbandNextTo(ctx.state, loc) && !(loc === "cafe.staff" && b.upgrades.includes("soundproof"))) {
          // he is next door: he hears something
          suspect(ctx, S.heardNextDoor);
          ctx.log("log.hint.noise", { room: `loc.${loc}` });
          if (b.shift) b.shift.interrupt = true;
        }
      }
    } else if (tier >= 2) {
      b.power = clamp(b.power + (witnessed ? S.powerPerSeen : intimate ? S.powerPerTold : 0));
    }
  });

  // Things that do not add up, noticed when the evening is over.
  api.events.on("shift:end", (ctx, e) => {
    const b = bs(ctx.state);
    if (b.mode !== "hidden" || b.secretKnows) return;
    const { income, tips } = e.payload as { income: number; tips: number };
    if (tips > income * S.oddTipsShare && b.secretActsToday > 0) {
      suspect(ctx, S.oddTips);
      ctx.log("log.hint.tips", { tips });
    }
  });
  // The morning after: a woman with nothing to hide looks you in the eye.
  api.events.on("phase:enter", (ctx, e) => {
    const b = bs(ctx.state);
    if (e.payload!.phase !== "night" || b.mode !== "hidden" || b.secretKnows || b.secretActsToday === 0) return;
    if (ctx.rng.chance((100 - b.heroine.traits.honesty) / 100 + 0.2 + ((b.heroine.attrs?.wit ?? 50) - 50) * content.mind.attributes.wit.guiltyLook)) return; // she carries it off
    suspect(ctx, S.guiltyLook);
    // [24.12] the suspicion stays, the line does not on an evening she has just come to him with it herself ("Listen. Today..." and "at home she is silent" together)
    if (b.retroDay !== ctx.state.time.day) ctx.log("log.hint.guilty");
  });

  api.events.on("day:end", (ctx) => {
    const b = bs(ctx.state);
    if (b.mode === "hidden" && !b.secretKnows) {
      suspect(ctx, Math.min(S.traceMaxPerDay, b.secretActsToday * S.tracePerSecretAct)); // [01.12 playtest 70] capped: a busy evening is one evening of traces, not five
      b.suspicion = clamp(b.suspicion - S.fadePerDay);
    }
    b.secretActsToday = 0;
  });

  // He opens the door at the wrong moment.
  api.events.on("entity:moved", (ctx, e) => {
    const b = bs(ctx.state);
    const { id, from, to } = e.payload as { id: string; from: string; to: string };
    if (id !== HUSBAND || b.mode !== "hidden") return;
    const enc = b.encounter;
    const af = b.shift?.after;
    if (af && !enc && to === af.loc && b.shift!.tick < af.until && ctx.state.where[WIFE] === af.loc) {
      // too late to catch them, early enough to see her putting herself right: no proof, unless it is still on her
      const A = content.secrecy.afterFind;
      const h = b.heroine;
      const marks = Object.keys(h.cum ?? {}).length > 0;
      b.shift!.after = undefined;
      b.shift!.interrupt = true;
      const how = marks ? "marks" : h.traits.openness >= A.brazenOpenness ? "brazen" : "plain";
      ctx.log(`log.after.found.${how}`, { name: `@name:${b.patrons[af.patron]?.name ?? ""}` });
      if (marks) {
        b.secretKnows = true;
        b.suspicion = 100;
      } else b.suspicion = clamp(b.suspicion + A.suspicion * (content.secrecy.styleFactor[b.husband.style] ?? 1));
      changeHeroine(ctx, "mood", A.mood, "caught");
      ctx.emit("after:found", { patron: af.patron, marks });
      return;
    }
    if (b.caught && enc && from === enc.loc) {
      // he backed out before they noticed: now he knows, and she does not know that he does
      b.caught = null;
      b.secretKnows = true;
      b.suspicion = 100;
      ctx.log("log.caught.leave");
      ctx.emit("caught:resolved", { choice: "leave" });
      return;
    }
    if (enc && to === enc.loc && isIntimate(actById(enc.act))) {
      b.caught = { patron: enc.patron, act: enc.act };
      if (b.shift) b.shift.interrupt = true;
      ctx.log("log.caught", { name: `@name:${b.patrons[enc.patron]!.name}`, act: `act.${enc.act}` });
      ctx.emit("caught", { patron: enc.patron, act: enc.act });
    }
  });
  // A closed door with her behind it: he can put an ear to it, knock, or open it.
  api.actions.register({
    id: DOOR,
    labelKey: "action.door",
    describe: (a) => ({ key: `action.door.${a.payload!.how}`, params: { room: `loc.${a.payload!.room}` } }),
    enumerate(state) {
      const b = bs(state);
      const enc = b.encounter;
      if (state.time.phase !== "shift" || !enc || b.caught || b.reaction || state.where[HUSBAND] === enc.loc || husbandSees(state, enc.loc) || !husbandNextTo(state, enc.loc)) return [];
      return [...(enc.heard ? [] : ["listen"]), "knock", "barge"].map((how) => ({ type: DOOR, payload: { how, room: enc.loc } }));
    },
    apply(ctx, action) {
      const b = bs(ctx.state);
      const enc = b.encounter!;
      const act = actById(enc.act);
      const p = b.patrons[enc.patron]!;
      const name = `@name:${p.name}`;
      const how = action.payload!.how as string;
      if (how === "listen") {
        // enough comes through a door to know what kind of thing it is, if not all of it
        enc.heard = true;
        const loud = isIntimate(act);
        ctx.log(loud ? "log.door.listen.loud" : "log.door.listen.quiet", { name });
        if (loud) {
          b.secretKnows = true;
          b.suspicion = clamp(b.suspicion + 40);
        } else b.suspicion = clamp(b.suspicion + 8);
      } else if (how === "knock") {
        // it stops; nobody has seen anything; everybody knows something
        ctx.log("log.door.knock", { name });
        b.suspicion = clamp(b.suspicion + (isIntimate(act) ? 15 : 5));
        b.expect[act.id] = clamp((b.expect[act.id] ?? 0) - 8, -100, 100);
        p.memory.interest = clamp(p.memory.interest - 2);
        changeHeroine(ctx, "arousal", -6, "interrupted");
        endEncounter(ctx, true);
        ctx.state.where[WIFE] = HALL;
      } else {
        ctx.state.where[HUSBAND] = enc.loc;
        if (isIntimate(act) && b.mode !== "hidden") {
          // nothing is hidden between them: he walks in on what he already knows about
          if (b.shift) b.shift.interrupt = true;
          ctx.log("log.door.barge.open", { name, act: `act.${enc.act}` });
        } else if (isIntimate(act)) {
          b.caught = { patron: enc.patron, act: enc.act };
          if (b.shift) b.shift.interrupt = true;
          ctx.log("log.caught", { name, act: `act.${enc.act}` });
          ctx.emit("caught", { patron: enc.patron, act: enc.act });
        } else ctx.log("log.door.barge.nothing", { name, act: `act.${enc.act}` });
      }
      ctx.emit("door", { how, patron: enc.patron, act: enc.act });
    },
  });
  // If it is over before he decided, he was seen standing there.
  api.events.on("encounter:ended", (ctx, e) => {
    const b = bs(ctx.state);
    if (b.caught) return void goOpen(ctx, "caught");
    // while she hides it: he goes first, she stays a few minutes to put herself right
    const { loc, act } = e.payload as { loc: string; act: string };
    const sh = b.shift;
    if (e.payload!.group) return; // the second and third man of a group: said once, for the first
    if (b.mode === "hidden" && sh && loc !== HALL && isIntimate(actById(act)) && ctx.state.where[WIFE] === loc) {
      const A = content.secrecy.afterFind;
      sh.awayUntil = Math.max(sh.awayUntil ?? 0, sh.tick + A.minutes);
      sh.after = { loc, patron: (e.payload as { patron: string }).patron, until: sh.tick + A.minutes };
      ctx.log("log.enc.apart", undefined, ["unseen"]);
    }
  });

  const caughtNow = (state: Parameters<typeof bs>[0]) => state.time.phase === "shift" && bs(state).caught !== null;
  api.actions.register({
    id: CAUGHT_STOP,
    labelKey: "action.caught.stop",
    enumerate: (state) => (caughtNow(state) ? [{ type: CAUGHT_STOP }] : []),
    apply(ctx) {
      const b = bs(ctx.state);
      const p = b.patrons[b.caught!.patron]!;
      const visit = b.shift!.visits.find((v) => v.patron === p.id);
      ctx.log("log.caught.stop", { name: `@name:${p.name}` });
      b.caught = null;
      goOpen(ctx, "caught");
      endEncounter(ctx, true);
      if (visit) {
        visit.blocked = true;
        visit.stay = 0; // he is out of the door
      }
      p.memory.affinity = clamp(p.memory.affinity - 15, -100, 100);
      p.memory.interest = clamp(p.memory.interest - 10);
      changeHeroine(ctx, "mood", -12, "caught");
      const h = b.heroine;
      h.traits.fidelity = clamp(h.traits.fidelity + 4);
      h.marriage.resent = clamp(h.marriage.resent + 6);
      b.power = clamp(b.power - 5);
      ctx.emit("caught:resolved", { choice: "stop" });
    },
  });
  api.actions.register({
    id: CAUGHT_WATCH,
    labelKey: "action.caught.watch",
    enumerate: (state) => (caughtNow(state) ? [{ type: CAUGHT_WATCH }] : []),
    apply(ctx) {
      const b = bs(ctx.state);
      const h = b.heroine;
      const p = b.patrons[b.caught!.patron]!;
      // He stays in the doorway and she sees him. What she does then is her nerve and her nature, not always "she does not stop":
      // she burns with shame, loses her head, goes blank, or holds his eye.
      const C = content.secrecy.caughtHer;
      const likes = h.latents.exhibitionist !== undefined || h.latents.likes_watched !== undefined || h.latents.guilt_thrill !== undefined;
      const nerve = (h.attrs?.composure ?? 50) * C.composure + h.traits.openness * C.openness - h.traits.fidelity * C.fidelity + (b.mode === "open" ? C.open : 0) + (likes ? C.likes : 0) + h.drunk * C.drunk;
      const how = nerve < C.at[0]! ? "mortified" : nerve < C.at[1]! ? "flustered" : nerve < C.at[2]! ? "frozen" : "brazen";
      ctx.log(how === "brazen" ? "log.caught.watch" : `log.caught.watch.${how}`, { name: `@name:${p.name}` });
      b.caught = null;
      goOpen(ctx, "caught");
      if (how === "mortified" || how === "flustered") {
        // she ends it herself: the guest is out of the door, and it sits on her, not on the husband
        const visit = b.shift!.visits.find((v) => v.patron === p.id);
        endEncounter(ctx, true);
        if (visit) visit.stay = 0;
        changeHeroine(ctx, "mood", how === "mortified" ? -14 : -8, "caught");
        h.traits.fidelity = clamp(h.traits.fidelity + (how === "mortified" ? 3 : 1));
        b.power = clamp(b.power - (how === "mortified" ? 6 : 3));
      } else if (how === "frozen") {
        changeHeroine(ctx, "arousal", -6, "watched");
        b.power = clamp(b.power + 3);
      } else {
        b.power = clamp(b.power + 10);
        changeHeroine(ctx, "arousal", 8, "watched");
      }
      ctx.emit("caught:resolved", { choice: "watch", how });
    },
  });

  // At night he can put it to her, once he has enough to go on.
  api.actions.register({
    id: CONFRONT,
    labelKey: "action.confront",
    enumerate(state) {
      const b = bs(state);
      const ready = b.secretKnows || b.suspicion >= S.confrontAt;
      return state.time.phase === "night" && b.mode === "hidden" && ready && b.night && !b.night.sex && (!b.night.asked || !!b.night.her) ? [{ type: CONFRONT }] : []; // also in the middle of her night: he can cut it short with this
    },
    apply(ctx) {
      if (bs(ctx.state).night?.her) bs(ctx.state).night!.her = undefined; // her night ends here
      const b = bs(ctx.state);
      const h = b.heroine;
      b.night!.asked = true;
      const nothingToHide = Object.values(b.patrons).every((p) => p.memory.tier < 2);
      if (nothingToHide) {
        ctx.log("log.confront.nothing");
        b.suspicion = clamp(b.suspicion - 30);
        h.marriage.resent = clamp(h.marriage.resent + 4);
      } else {
        // [25.12] how likely she is to admit it: her honesty first, then how much he already has, then how many times he has asked
        const C = S.confess;
        const chance = Math.max(0, (h.traits.honesty - C.floor) / Math.max(1, S.confessHonesty - C.floor)) + Math.max(0, b.suspicion - S.confrontAt) * C.perSuspicion + (b.confronted ?? 0) * C.perAsk;
        if (b.secretKnows || h.traits.honesty >= S.confessHonesty || b.suspicion >= 95 || ctx.rng.chance(Math.min(0.95, chance))) {
          ctx.log("log.confront.admit");
          goOpen(ctx, "confession");
        } else {
          b.confronted = (b.confronted ?? 0) + 1;
          ctx.log(chance >= C.waver ? "log.confront.deny.waver" : "log.confront.deny");
          b.suspicion = clamp(b.suspicion - C.deny.suspicion);
          h.traits.honesty = clamp(h.traits.honesty - C.deny.honesty);
          h.marriage.resent = clamp(h.marriage.resent + C.deny.resent);
        }
      }
    },
  });

  // Once she has the upper hand, some nights she decides what happens in the bedroom.
  api.events.on("phase:enter", (ctx, e) => {
    const b = bs(ctx.state);
    // [01.12 Alexey] in a hidden marriage too: teasing him and sitting on his face are between the two of them; only "ignore" (she tells him
    // about her evening with a guest and turns away) needs him to know
    if (e.payload!.phase !== "night" || !b.night || b.night.sex || flagOff(ctx.state, "her_lead")) return; // her nights go with the "she leads" switch (kinks.yaml)
    // [24.12] she walked in with something to say ("he had his hands on me all evening"): not onto his face before he has answered
    if (b.approach?.kind === "harassed") return;
    const L = S.lead;
    if (b.power < L.tease || !ctx.rng.chance(b.power * L.chancePerPower)) return;
    // the kink switches: ignoring and teasing him are denial, sitting on his face is facesitting; with both off she does not lead
    const denial = !actOff(ctx.state, "tease_denial"), sit = !actOff(ctx.state, "facesitting");
    // [01.12 Alexey] which of her nights, among those open to her by power and switches - not strictly by power any more
    const session = b.power >= L.session && !b.night.wants ? L.sessionActs.filter((a) => NIGHT_ACTS.includes(a) && hisActOpen(ctx.state, a) && !actOff(ctx.state, a)) : [];
    const open: { item: string; weight: number }[] = [
      ...(denial ? [{ item: "fd_tease", weight: L.weights.tease }] : []),
      ...(sit && b.power >= L.facesit ? [{ item: "fd_facesit", weight: L.weights.facesit }] : []),
      // [24.12] ("she tells him about her evening" needs an evening in the cafe: not on the day off)
      ...(denial && b.power >= L.ignore && b.mode === "open" && !isDayOff(ctx.state) ? [{ item: "fd_ignore", weight: L.weights.ignore }] : []),
      ...(session.length ? [{ item: "session", weight: L.weights.session }] : []),
    ];
    if (!open.length) return;
    // [13.12] her newer games (play.yaml) share these nights: part of the nights she would lead are left to them - herplay.ts starts one
    // later in the evening, and on such a night it is certain. (Probe 13.12: at power 60+ her older nights took 17-28 evenings of 30.)
    const Ev = content.play.evening;
    if (b.power >= Ev.sharePower && ctx.rng.chance(Ev.share)) return void (b.night.play = { sure: true });
    const kind = ctx.rng.weighted(open);
    // [01.12] something to talk over is already waiting: her night pushes it aside, but not more than two nights running
    if (b.approach?.kind === "retro") {
      if ((b.talkPushed ?? 0) >= 2) return;
      b.talkPushed = (b.talkPushed ?? 0) + 1;
      if (b.retroAsked && b.approach.act) delete b.retroAsked[b.approach.act];
      b.retroDay = undefined;
      b.approach = null;
      // [24.12] ...and the question itself is not left hanging in the log ("...What do you say?" - and she is on his face without waiting)
      ctx.state.log = ctx.state.log.filter((x) => !(x.turn === ctx.state.turn && x.key.startsWith("log.approach.retro")));
    }
    if (kind === "session") {
      // a session: she has decided what tonight is, and it is that or nothing (the same door as "she wants him" with her idea)
      b.night.wants = true;
      b.night.scene = "wants_him";
      b.night.why = "play";
      b.night.counter = ctx.rng.pick(session);
      b.power = clamp(b.power + 1);
      ctx.log(`log.lead.session.${b.night.counter}`, undefined, undefined);
      ctx.emit("lead", { kind, act: b.night.counter });
      return;
    }
    b.night.scene = kind;
    b.night.asked = true; // tonight he does not get to ask
    // [01.12 playtest 70] her night is a scene with time in it, not a line: it opens here and goes on minute by minute (herNightMinute)
    b.night.her = { kind, at: b.night.minute ?? 0, said: 0 };
    ctx.log(`log.lead.${kind}.start`);
    ctx.emit("lead", { kind });
  });
  // [24.12] While her night goes on (a game of hers, or him seeing to himself beside her) he does not chat, undress her, send her to the
  // shower or up to a lodger: those cut across the scene and its lines went on regardless ("On your knees" - "Go and wash" - the next
  // beat of the game). He can wait, or get up and walk out, which is his answer. What he allows and forbids stays: that is talk about rules.
  const NOT_DURING_HERS = new Set(["base/talk", "base/strip", "base/send-wash", "base/send-up", "base/wish", "base/promise"]);
  api.actions.gate((state, a) => !bs(state).night?.her || !NOT_DURING_HERS.has(a.type));
  /** Her night, beat by beat: two lines on the way, then what it came to. He lies there; the waits are short and stop on every beat. */
  // he sleeps through the rest of it: it still came to what it came to
  api.events.on("phase:exit", (ctx, e) => {
    const n = bs(ctx.state).night;
    if (e.payload!.phase !== "night" || !n?.her) return;
    if (n.her.kind.startsWith("self_")) return void (n.her = undefined); // morning came before he was done: nothing happened
    if (n.her.kind === "fd_facesit") bs(ctx.state).heroine.orgasms += 1;
    const kind = n.her.kind;
    n.her = undefined;
    // [24.12] a game of play.yaml comes to what the game says (a step of her course, a depth of trance), not to a flat point of power
    if (content.play.kinds.some((k) => k.id === kind)) return void ctx.emit("lead:ended", { kind });
    bs(ctx.state).power = clamp(bs(ctx.state).power + 1);
  }, 70);
  onNightMinute((ctx) => {
    const b = bs(ctx.state);
    const n = b.night;
    if (!n?.her) return;
    const el = (n.minute ?? 0) - n.her.at;
    const stage = el >= HER_NIGHT[2]! ? 3 : el >= HER_NIGHT[1]! ? 2 : el >= HER_NIGHT[0]! ? 1 : 0;
    if (stage <= n.her.said) return;
    n.her.said = stage;
    const kind = n.her.kind;
    if (stage < 3) return void ctx.log(kind.startsWith("self_") ? `log.byhand.${kind.slice(5)}.b${stage}` : `log.lead.${kind}.b${stage}`);
    if (kind.startsWith("self_")) {
      // he sees to himself next to her: watched with a smirk it is hers to hold over him, watched kindly it is nothing either way
      b.husband.spentDay = ctx.state.time.day;
      b.denied = -1;
      b.power = clamp(b.power + (kind === "self_mock" ? 2 : kind === "self_ignored" ? 1 : 0));
      ctx.log(`log.byhand.${kind.slice(5)}.end`);
      n.her = undefined;
      n.sceneKey = undefined;
      return void ctx.emit("bed:ended", { act: "self", came: false, outcome: "by_hand", turns: 0, alone: true }); // she said no herself: nothing is owed for this
    }
    if (kind === "fd_facesit") {
      b.heroine.orgasms += 1;
      b.heroine.satisfied = 100;
      changeHeroine(ctx, "arousal", -b.heroine.arousal + 8, "her lead");
      changeHeroine(ctx, "mood", 6, "her lead");
    }
    if (!content.play.kinds.some((k) => k.id === kind)) b.power = clamp(b.power + 1); // (the games of play.yaml say themselves what they come to: herplay.ts)
    ctx.log(`log.lead.${kind}.end`);
    n.her = undefined;
    n.sceneKey = undefined; // the ending is a moment of its own: it stays the picture for its ten minutes
    ctx.emit("lead:ended", { kind });
    ctx.flush(); // [24.12] what it comes to (her thought, a step of her course) is written at this minute, not at the end of his wait
  });
  // he gets up and walks out in the middle of it: that is his answer, and she takes it as one
  api.events.on("entity:moved", (ctx, e) => {
    const b = bs(ctx.state);
    if (e.payload!.id !== HUSBAND || !b.night?.her) return;
    if (b.night.her.kind.startsWith("self_")) return void (b.night.her = undefined); // he gave it up himself
    b.night.her = undefined;
    b.night.scene = "cold_back";
    b.heroine.marriage.resent = clamp(b.heroine.marriage.resent + 3);
    changeHeroine(ctx, "mood", -5, "walked out on her");
    ctx.log("log.lead.walked_out");
  });
  // How long he has gone without: counted at the end of each night.
  api.events.on("husband:act", (ctx) => {
    bs(ctx.state).denied = -1; // tonight does not count
  });
  api.events.on("phase:exit", (ctx, e) => {
    if (e.payload!.phase === "night") bs(ctx.state).denied += 1;
  });

  api.scenes.register({
    id: "base.caught",
    priority: 200,
    match(state) {
      const b = bs(state);
      if (!b.caught || !b.encounter) return null;
      return {
        type: "caught",
        tags: { how: b.caught.act }, // [25.12] what he walks in on: the picture drew her on her knees whatever the act was (prompt.yaml: "caught+how.<act>")
        location: b.encounter.loc,
        participants: [
          { id: WIFE, role: "wife" },
          { id: b.caught.patron, role: "patron" },
          { id: HUSBAND, role: "husband" },
        ],
      };
    },
  });

  api.invariants.add("secrecy-consistent", (s) => {
    const b = bs(s);
    if (b.suspicion < 0 || b.suspicion > 100 || b.power < 0 || b.power > 100) return "suspicion or power out of range";
    if (b.caught && (!b.encounter || b.encounter.patron !== b.caught.patron)) return "caught without a matching encounter";
    if (b.caught && b.mode !== "hidden") return "caught while it is already open";
    if (b.caught && s.where[HUSBAND] !== b.encounter?.loc) return "caught but the husband is not in the room";
    return null;
  });
}
