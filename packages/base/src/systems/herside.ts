// Her side of the marriage: she comes to him. To complain about a guest, for a hug, to tease him, for comfort.
// He answers, or lets the moment pass. And she notices things: what her body has become, how other men
// compare with him, what his body has learned. Some of it she says, some of it she only thinks.
import { detail } from "./glance";
import type { Ctx, GameState, ModApi } from "@tc/core";
import { content } from "../content";
import { bs, clamp, HUSBAND, WIFE } from "../state";
import { sizeClass } from "./body";
import { actById } from "./encounters";
import { expectOf, nudge } from "./expectations";
import { changeHeroine } from "./heroine";
import { HALL } from "./places";
import { toneOf, cruelNow } from "./hernight";
import { hasLine } from "./voice";

export const ANSWER = "base/answer-her";
const A = content.manners.talk.her;
const BEDROOM = "home.bedroom";
type Kind = "harassed" | "affection" | "tease" | "comfort" | "retro";
const ANSWERS: Record<Kind, string[]> = {
  harassed: ["protect", "endure", "ask"],
  affection: ["return", "busy"],
  tease: ["let", "later"],
  comfort: ["comfort", "later"],
  retro: ["right", "further", "dont", "yours"],
};

const feel = (ctx: Ctx, desire: number, resent: number) => {
  const m = bs(ctx.state).heroine.marriage;
  m.desire = clamp(m.desire + desire);
  m.resent = clamp(m.resent + resent);
};
/** She is free to walk over to him right now. */
const free = (state: GameState) => {
  const b = bs(state);
  if (b.encounter || b.caught || b.reaction || b.complaint || b.night?.sex || b.approach) return false;
  if (state.time.phase === "night") return state.where[HUSBAND] === BEDROOM && state.where[WIFE] === BEDROOM && !b.night?.scene.startsWith("fd_");
  // on shift she has to be able to walk over: not washing up in the toilet, not out back with a company
  const sh = b.shift;
  return state.time.phase === "shift" && !!sh && (sh.awayUntil ?? 0) <= sh.tick && !!state.where[HUSBAND]?.startsWith("cafe.");
};
const inPublic = (state: GameState) => state.time.phase === "shift" && state.where[HUSBAND] === HALL && (bs(state).shift?.visits.length ?? 0) > 0;

/** The man who would not leave her alone today, if she means to bring him up. */
const harassedBy = (ctx: Ctx): string | null => {
  const b = bs(ctx.state);
  const h = b.heroine;
  if ((b.approached.harassed ?? -10) >= ctx.state.time.day) return null;
  // [24.12] not the man she has said yes to today ("Fine" to sitting on his lap for 75 - and ten minutes later "he keeps grabbing me, talk to him")
  const agreed = new Set(b.proposals.filter((r) => r.day === ctx.state.time.day && r.verdict !== "refuse" && actById(r.act).tier >= 3).map((r) => r.patron));
  // (nor the man it went all the way with today: whatever he did first, that is not what she brings to her husband as "get him off me")
  const far = b.diary?.find((d) => d.day === ctx.state.time.day)?.with ?? {};
  const went = (id: string) => Object.keys(far[id] ?? {}).some((a) => actById(a).tier >= 6);
  // [24.12] (nor the man her husband sold a dance to an hour ago with her "fine": the deal leaves no proposal behind it)
  if (b.sold?.day === ctx.state.time.day) for (const id of b.sold.patrons) agreed.add(id);
  const worst = Object.entries(b.pushedToday).filter(([id]) => !agreed.has(id) && !went(id)).sort((x, y) => y[1] - x[1])[0];
  return worst && worst[1] >= A.harassedAt && h.traits.honesty >= A.harassedHonesty && h.latents.likes_rough === undefined ? worst[0] : null;
};
/** What she would come to him with right now, most pressing first. */
const pick = (ctx: Ctx): { kind: Kind; patron?: string } | null => {
  const b = bs(ctx.state);
  const h = b.heroine;
  const today = ctx.state.time.day;
  const fresh = (kind: Kind) => (b.approached[kind] ?? -10) < today;
  if (harassedBy(ctx)) return { kind: "harassed", patron: harassedBy(ctx)! };
  if (fresh("comfort") && (h.mood <= A.comfortMood || h.energy <= A.comfortEnergy) && h.marriage.resent < A.maxResent && ctx.rng.chance(A.chance.comfort)) return { kind: "comfort" };
  if (fresh("tease") && h.arousal >= A.teaseArousal && h.marriage.desire >= A.teaseDesire && h.marriage.resent < A.maxResent && ctx.rng.chance(A.chance.tease)) return { kind: "tease" };
  if (fresh("affection") && h.marriage.desire >= A.affectionDesire && h.marriage.resent < A.maxResent && ctx.rng.chance(A.chance.affection)) return { kind: "affection" };
  return null;
};
const approach = (ctx: Ctx, only?: Kind) => {
  if (!only && !free(ctx.state)) return;
  const b = bs(ctx.state);
  const what = only === "harassed" ? { kind: only, patron: harassedBy(ctx) ?? undefined } : pick(ctx);
  if (!what || (only && !what.patron)) return;
  const pub = inPublic(ctx.state);
  // she comes to where he is; she is back on the floor once he has answered
  if (ctx.state.time.phase === "shift") ctx.state.where[WIFE] = ctx.state.where[HUSBAND]!;
  b.approach = { kind: what.kind, patron: what.patron, public: pub, at: b.shift?.tick };
  b.approached[what.kind] = ctx.state.time.day;
  if (b.shift) b.shift.interrupt = true;
  const name = what.patron && b.patrons[what.patron] ? `@name:${b.patrons[what.patron]!.name}` : "";
  // [24.12] after closing it is said in the bedroom about the evening behind them: not "she takes you aside... talk to him"
  ctx.log(`log.approach.${what.kind}${what.kind === "harassed" ? (ctx.state.time.phase === "night" ? ".night" : "") : pub ? ".public" : ""}`, { name });
  // she came to her husband about this man: whatever he wants, she is not going anywhere with him tonight
  if (what.kind === "harassed") for (const v of b.shift?.visits ?? []) if (v.patron === what.patron) v.blocked = true;
  if (what.kind === "harassed" && what.patron) b.complainedOf = { day: ctx.state.time.day, patron: what.patron }; // (phone.ts: no number on a napkin for him tonight)
  if (what.kind === "tease") detail(ctx, { id: "touch_bulge", who: HUSBAND });
  ctx.emit("her:approached", { kind: what.kind });
};

/** One thing she has noticed and not yet said: about her body, about him next to other men, about his body. */
const remark = (ctx: Ctx) => {
  const b = bs(ctx.state);
  const h = b.heroine;
  const aloud = b.mode === "open" || h.traits.honesty >= A.remarkHonesty;
  const cruel = b.mode === "open" && (b.power >= 30 || cruelNow(b));
  const say = (id: string, key: string, spoken = aloud) => {
    b.remarked.push(id);
    ctx.log(spoken ? key : `${key}.thought`, undefined, spoken ? undefined : ["unseen"]);
    ctx.emit("her:remarked", { id, spoken });
    return true;
  };
  // what she is next to what she was
  const stretchStep = A.stretchSteps.filter((s) => h.body.vagina.peak >= s).at(-1);
  if (stretchStep !== undefined && !b.remarked.includes(`stretch.${stretchStep}`)) return say(`stretch.${stretchStep}`, `log.her.stretch.${stretchStep}`);
  // him next to the others
  const gap = b.sizeToday ? sizeClass(b.sizeToday) - sizeClass(b.husband.size) : 0;
  if (gap >= 1 && !b.remarked.includes(`compare.${Math.min(3, gap)}`)) {
    const g = Math.min(3, gap);
    // while it is a secret she can only think it; once it is not, she says it, kindly or not
    return say(`compare.${g}`, `log.her.compare.${g}${cruel ? ".cruel" : ""}`, b.mode === "open");
  }
  // what his body has learned
  const hisStep = A.hisSteps.filter((s) => b.husband.stretch >= s).at(-1);
  if (hisStep !== undefined && !b.remarked.includes(`his.${hisStep}`)) return say(`his.${hisStep}`, `log.her.his.${hisStep}${cruel ? ".cruel" : ""}`, true);
  // what the gym has done for him: this one she likes
  const fitStep = content.day.gym.herDesireSteps.filter((s) => (b.husband.fitness ?? 0) >= s).at(-1);
  if (fitStep !== undefined && !b.remarked.includes(`fit.${fitStep}`)) {
    h.marriage.desire = clamp(h.marriage.desire + content.day.gym.herDesire);
    return say(`fit.${fitStep}`, `log.her.fit.${fitStep}${cruel ? ".cruel" : ""}`, true);
  }
  return false;
};

export function registerHerSide(api: ModApi) {
  // [24.12] a man she has just let buy a kiss through her husband ("Fine"), or written her number for on a napkin, is not the man she
  // comes to complain about ten minutes later
  api.events.on("deal:done", (ctx, e) => void (e.payload!.ok && delete bs(ctx.state).pushedToday[e.payload!.patron as string]));
  api.events.on("phone:number", (ctx, e) => void delete bs(ctx.state).pushedToday[e.payload!.patron as string]);
  api.events.on("encounter:pushed", (ctx, e) => {
    const b = bs(ctx.state);
    const { patron, far } = e.payload as { patron: string; far: boolean };
    b.pushedToday[patron] = (b.pushedToday[patron] ?? 0) + (far ? 2 : 1);
  });
  api.events.on("encounter:started", (ctx, e) => {
    const b = bs(ctx.state);
    const { patron, act } = e.payload as { patron: string; act: string };
    const zones = actById(act).zones;
    const p = b.patrons[patron];
    if (p && (zones.includes("vagina") || zones.includes("anus"))) b.sizeToday = Math.max(b.sizeToday ?? 0, p.size);
  });
  api.events.on("shift:tick", (ctx) => {
    const b = bs(ctx.state);
    // she does not stand next to him waiting all evening: no answer in ten minutes is an answer
    if (b.approach && b.shift && b.shift.tick - (b.approach.at ?? b.shift.tick) >= 10) {
      feel(ctx, 0, A.ignoredResent);
      ctx.log(`log.approach.ignored.${b.approach.kind}`);
      b.approach = null;
      return;
    }
    approach(ctx);
  }, -50);
  api.events.on(
    "phase:enter",
    (ctx, e) => {
      const phase = e.payload!.phase as string;
      const b = bs(ctx.state);
      if (phase === "prep") {
        b.pushedToday = {};
        b.sizeToday = 0;
      }
      if (phase !== "night") return;
      if (!b.complaint && b.night && !b.night.scene.startsWith("fd_") && ctx.state.where[HUSBAND] === BEDROOM && ctx.state.where[WIFE] === BEDROOM) {
        if (!remark(ctx)) approach(ctx);
      }
    },
    -40,
  );
  // the moment passes if he says nothing
  api.events.on("phase:exit", (ctx) => {
    const b = bs(ctx.state);
    if (!b.approach) return;
    feel(ctx, 0, A.ignoredResent);
    // the night has gone on since she asked (she slept, went up, saw to herself): said now, the line would land after all of that
    if (ctx.state.time.phase !== "night") ctx.log(`log.approach.ignored.${b.approach.kind}`);
    b.approach = null;
  });
  api.events.on("encounter:started", (ctx) => {
    const b = bs(ctx.state);
    if (b.approach) b.approach = null; // a guest got to her first
  });
  api.events.on("bed:started", (ctx) => {
    const b = bs(ctx.state);
    if (b.approach) b.approach = null; // he answered with his hands
  });

  // After closing she brings up the man it went furthest with tonight, as far as she is ready to say it, and asks if she did right.
  api.events.on("phase:enter", (ctx, e) => {
    const b = bs(ctx.state);
    const h = b.heroine;
    if (e.payload!.phase !== "night" || b.approach || b.complaint) return;
    // [24.12] the man who pushed her all evening is the first thing she says in the bedroom, before anything else the night has in it
    // (it used to come a moment after her "I want you tonight", in the same minute)
    approach(ctx, "harassed");
    if (b.approach || b.retroDay === ctx.state.time.day) return;
    const tonight = b.proposals.filter((r) => r.day === ctx.state.time.day && r.patron !== HUSBAND && r.verdict !== "refuse" && !r.vetoed && b.patrons[r.patron] && actById(r.act).tier >= 2);
    // what he did not see and she is ashamed of, she keeps to herself while she hides things
    // (NTR): up to a touch she tells; past it the chance falls with every step and with her honesty - most of it he learns from traces
    const T2 = content.terms.ask;
    const honesty = clamp(h.traits.honesty + (b.heard ?? 0) * T2.heardShare);
    const tells = (tier: number) => (tier <= T2.upToTierHidden ? honesty >= T2.honesty || ctx.rng.chance(honesty / T2.honesty / 2) : ctx.rng.chance(Math.pow((honesty / 100) * T2.tellPerTier, tier - T2.upToTierHidden)));
    // [01.12 playtest 70: "she tells him everything, this is not NTR"] while she hides things, his having seen it is a reason to speak only up to
    // a touch; past that she does not raise it herself even if he was in the room - it is his to bring up
    const sayable = tonight.filter((r) => b.mode !== "hidden" || (actById(r.act).tier <= T2.upToTierHidden ? r.seen || tells(actById(r.act).tier) : tells(actById(r.act).tier)));
    // what he has already answered about (or left unanswered yesterday) she does not bring up again
    const asked = (b.retroAsked = b.retroAsked ?? {});
    const top = sayable.filter((r) => asked[r.act] === undefined || ctx.state.time.day - asked[r.act]! >= content.terms.ask.retroEvery).sort((x, y) => actById(y.act).tier - actById(x.act).tier)[0];
    if (!top) return;
    // [01.12 Alexey] her night (her lead, or she wants him) comes before the talk - but not more than two nights running
    const n = b.night;
    if (n && (n.scene.startsWith("fd_") || n.wants) && (b.talkPushed ?? 0) < 2) {
      b.talkPushed = (b.talkPushed ?? 0) + 1;
      return;
    }
    b.talkPushed = 0;
    asked[top.act] = ctx.state.time.day;
    b.retroDay = ctx.state.time.day;
    b.approach = { kind: "retro", patron: top.patron, public: false, act: top.act };
    // in her own words where they are written ("I sat on his lap"), not the name of the act off the menu
    // a wife who has the say does not ask whether she did right: she tells him and waits for what he has to say
    if (hasLine(`told.her.${top.act}`)) ctx.log(toneOf(ctx.state) >= 2 || (b.mode === "open" && h.traits.openness >= 65) ? "log.approach.retro.told.sure" : "log.approach.retro.told", { name: `@name:${b.patrons[top.patron]!.name}`, told: `told.her.${top.act}` });
    else ctx.log("log.approach.retro", { name: `@name:${b.patrons[top.patron]!.name}`, act: `act.${top.act}` });
  }, 80);
  // [24.12] her question is the last thing said as the night begins: "...what do you say?" used to be followed by two more remarks of hers
  // (about how he behaved in the hall, about another man's size) before he got to answer
  api.events.on("phase:enter", (ctx, e) => {
    const b = bs(ctx.state);
    if (e.payload!.phase !== "night" || !b.approach || !["retro", "harassed"].includes(b.approach.kind)) return;
    const log = ctx.state.log;
    let i = -1;
    for (let k = log.length - 1; k >= 0 && log[k]!.turn === ctx.state.turn; k--) if (log[k]!.key.startsWith("log.approach.")) { i = k; break; }
    if (i >= 0 && i < log.length - 1) log.push(...log.splice(i, 1));
  }, -300);
  // [24.12] she had something to say first; what she wants of the night is said once he has answered it
  api.events.on("her:answered", (ctx) => {
    const n = bs(ctx.state).night;
    if (!n?.needLine || ctx.state.time.phase !== "night") return;
    ctx.log(n.needLine);
    n.needLine = undefined;
  });
  api.actions.register({
    id: ANSWER,
    labelKey: "action.answer",
    describe: (a) => ({ key: `action.answer.${a.payload!.kind}.${a.payload!.say}` }),
    enumerate(state) {
      const ap = bs(state).approach;
      return ap ? ANSWERS[ap.kind as Kind].map((say) => ({ type: ANSWER, payload: { kind: ap.kind, say } })) : [];
    },
    apply(ctx, action) {
      const b = bs(ctx.state);
      const h = b.heroine;
      const ap = b.approach!;
      const say = action.payload!.say as string;
      b.approach = null;
      if (ap.kind === "retro") {
        // she asked whether she did right by a man tonight: his answer is what she goes by from now on
        const act = actById(ap.act ?? "flirt");
        const name = `@name:${b.patrons[ap.patron ?? ""]?.name ?? ""}`;
        if (say === "right") {
          nudge(ctx, act.id, 22, 85);
          h.marriage.trust = clamp((h.marriage.trust ?? 50) + 2);
        } else if (say === "further") {
          for (const a of content.acts) if (!a.only && a.tier <= act.tier + 1) nudge(ctx, a.id, 28, 90);
          changeHeroine(ctx, "arousal", 5, "he wants more");
        } else if (say === "dont") {
          for (const a of content.acts) if (a.tier >= act.tier) b.expect[a.id] = Math.min(b.expect[a.id] ?? 0, -30);
          changeHeroine(ctx, "mood", h.traits.fidelity >= 60 ? 1 : -3, "told off");
        } else {
          // "you decide" teaches her nothing about what he wants, but a lot about how much rope she has
          h.marriage.trust = clamp((h.marriage.trust ?? 50) + 1);
          b.power = clamp(b.power + 1);
        }
        // how he takes what she tells him is remembered: a man who scolds honesty gets less of it, one who takes it calmly gets more
        b.heard = clamp((b.heard ?? 0) + (content.terms.ask.heard[say] ?? 0), -100, 100);
        b.retroSaid = { day: ctx.state.time.day, say, patron: ap.patron }; // (herplay.ts: after "not again" she does not spend the evening teasing him with that man)
        ctx.log(`log.answer.retro.${say}`, { name, act: `act.${act.id}` });
        ctx.emit("her:answered", { kind: ap.kind, say });
        return;
      }
      let key = `log.answer.${ap.kind}.${say}`;
      if (ap.kind === "harassed") {
        if (ctx.state.time.phase === "night" && say !== "ask") key += ".night"; // [24.12] (no table to walk over to, none for her to go back to)
        const v = b.shift?.visits.find((x) => x.patron === ap.patron);
        const p = ap.patron ? b.patrons[ap.patron] : undefined;
        const name = p ? `@name:${p.name}` : ""; // [24.12] was the bare index: "37 raises his hands"
        if (say === "protect") {
          if (v) v.blocked = true; // he has a word with the man: nothing more from him tonight
          if (p) p.memory.interest = clamp(p.memory.interest - A.protect.interest);
          feel(ctx, A.protect.desire, -A.protect.resent);
          changeHeroine(ctx, "mood", 4, "protected");
          if (b.mode === "open") b.power = clamp(b.power - 1);
          ctx.log(key, { name });
        } else if (say === "endure") {
          const takes = h.latents.submissive !== undefined || h.latents.money_hungry !== undefined;
          feel(ctx, takes ? 0 : -1, takes ? 0 : A.endure.resent);
          changeHeroine(ctx, "mood", takes ? 0 : -4, "told to put up with it");
          // she hears what he is really saying: it is allowed
          for (const a of content.acts) if (a.tier >= 2 && a.tier <= 4 && !a.only) b.expect[a.id] = Math.max(expectOf(ctx.state, a.id), A.endure.expect);
          b.told.push({ day: ctx.state.time.day, key: "told.endure" });
          if (b.told.length > 10) b.told.shift();
          ctx.log(takes ? key.replace(".endure", ".endure.takes") : key, { name });
        } else {
          // "and you, did you like it?"
          const admits = h.arousal >= A.ask.arousal && h.traits.honesty >= 50;
          if (admits) {
            h.traits.openness = clamp(h.traits.openness + A.ask.openness);
            changeHeroine(ctx, "arousal", 4, "said it aloud");
          } else feel(ctx, 0, A.ask.resent);
          ctx.log(admits ? `${key}.admits` : key, { name });
        }
      } else if (ap.kind === "affection" || ap.kind === "tease") {
        if (say === "return" || say === "let") {
          feel(ctx, ap.kind === "tease" ? 1 : 1.5, -0.5);
          changeHeroine(ctx, "mood", 3, "husband");
          changeHeroine(ctx, "arousal", ap.kind === "tease" ? 6 : 2, "husband");
          ctx.log(ap.public ? `${key}.public` : key);
          // guests who see a wife in love with her husband cool off a little
          if (ap.public && b.shift) for (const v of b.shift.visits) if (b.patrons[v.patron]) b.patrons[v.patron]!.memory.interest = clamp(b.patrons[v.patron]!.memory.interest - A.publicCools);
          // a husband who has gone without long enough does not survive her hand
          const TC = content.manners.talk.touchCum;
          if (b.denied >= TC.fromDenied && b.husband.spentDay !== ctx.state.time.day && ctx.rng.chance(Math.min(TC.max, (TC.base + b.denied * TC.perDenied) * (ap.kind === "tease" ? 2 : 1)))) {
            b.husband.spentDay = ctx.state.time.day;
            b.denied = 0;
            const amused = h.traits.confidence >= 55 || b.mode === "open";
            if (b.mode === "open") b.power = clamp(b.power + 2);
            feel(ctx, amused ? -1 : -0.5, 0);
            ctx.log(amused ? "log.husband.came_touch.amused" : "log.husband.came_touch");
            ctx.emit("husband:came_touch", { from: ap.kind });
          } else if (ap.kind === "tease" && b.night === null) b.promised = ctx.state.time.day; // she will want him tonight
        } else {
          feel(ctx, -0.5, A.declinedResent);
          changeHeroine(ctx, "mood", -2, "brushed off");
          if (ap.kind === "tease") h.frustration = clamp(h.frustration + 3);
          ctx.log(key);
        }
      } else {
        if (say === "comfort") {
          feel(ctx, 1, -A.comfort.resent);
          changeHeroine(ctx, "mood", A.comfort.mood, "comforted");
          changeHeroine(ctx, "energy", 3, "comforted");
        } else {
          feel(ctx, -0.5, A.declinedResent);
          changeHeroine(ctx, "mood", -2, "brushed off");
        }
        ctx.log(key);
      }
      ctx.emit("her:answered", { kind: ap.kind, say });
    },
  });
  api.invariants.add("approach", (s) => {
    const ap = bs(s).approach;
    return !ap || ap.kind in ANSWERS ? null : `unknown approach: ${ap.kind}`;
  });
}
