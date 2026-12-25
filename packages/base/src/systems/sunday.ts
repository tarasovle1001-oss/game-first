// Sunday (13.12, plan section I: "on the day off a date as a rule, events by themselves, and at high lewdness she goes off to cheat").
// Numbers: play.yaml sunday; the dates themselves: day.yaml date_cinema / date_dinner / date_park (only on the day off).
//   morning  - she says what the day is: he takes her out (a date), or - far enough gone - she spends it somewhere else
//   a date   - something may happen on it: a stranger's eyes, a man from the cafe in the street, the back row of the cinema,
//              the waiter, men whistling, or simply something nice
//   out      - with a lover who has her number, or a man from an app; back for dinner. Open: she tells. Hidden: he sees what is left
//   evening  - a Sunday with neither: she says so
import type { Ctx, ModApi } from "@tc/core";
import { actById, content } from "../content";
import { bs, clamp, HUSBAND, WIFE } from "../state";
import { changeHeroine } from "./heroine";
import { flagOff, playOff } from "./kinks";
import { dayEndsAt, isDayOff } from "./places";
import { changeHim } from "./rhythm";
import { resolveSized } from "./taking";
import { changeConfidence } from "./nerve";

const S = content.play.sunday;
const THOUGHT = ["unseen", "thought"];
const nameOf = (ctx: Ctx, id: string) => `@name:${bs(ctx.state).patrons[id]?.name ?? 0}`;

/** A lover she would spend a whole day with: has her number, has had her, she likes him. */
const loverOf = (ctx: Ctx) =>
  Object.values(bs(ctx.state).patrons)
    .filter((p) => !p.lender && p.memory.hasNumber && p.memory.tier >= 7)
    .sort((x, y) => y.memory.affinity - x.memory.affinity || x.id.localeCompare(y.id))[0];

export function registerSunday(api: ModApi) {
  // --- the morning: what the day is ---
  api.events.on(
    "phase:enter",
    (ctx, e) => {
      const b = bs(ctx.state);
      const day = b.day;
      if (e.payload!.phase !== "prep" || !isDayOff(ctx.state) || ctx.state.time.day < 2 || !day) return;
      if (b.husband.tied || day.her?.task === "rest") return; // he is tied, or she sleeps in: the day starts later
      const h = b.heroine;
      const C = S.cheat;
      const open = b.mode === "open";
      const far = open ? h.traits.openness >= C.openness - 10 || b.power >= C.openPower : h.traits.openness >= C.openness && h.traits.fidelity < C.fidelityBelow;
      const lover = loverOf(ctx);
      if (!playOff(ctx.state, "sunday_out") && far && (lover || h.traits.openness >= C.strangerOpenness) && ctx.rng.chance(C.chance)) {
        // she goes: from late morning until dinner
        const now = ctx.state.time.minute;
        const leave = Math.max(now, C.leaves * 60);
        const minutes = Math.max(60, C.backAt * 60 - leave);
        b.sundayOut = { day: ctx.state.time.day, ...(lover ? { patron: lover.id } : {}) };
        day.herOut = true;
        day.her = { task: "away", left: Math.min(day.left, minutes + (leave - now)) };
        day.cover = "town.far";
        ctx.state.where[WIFE] = "town.far";
        const who = lover ? "lover" : "stranger";
        const name = lover ? { name: nameOf(ctx, lover.id) } : undefined;
        if (open) ctx.log(`log.sunday.out.open.${who}`, name);
        else {
          ctx.log(`log.sunday.out.hidden.${ctx.rng.int(1, 2)}`);
          ctx.log(`log.sunday.out.truth.${who}`, name, ["unseen"]);
        }
        ctx.log(`thought.sunday.out.${who}`, name, THOUGHT);
        return;
      }
      // a date as a rule: she says what she wants of the day (unless she is in no mood for him)
      if (h.marriage.resent >= 70) return void ctx.log("log.sunday.morning.cold");
      b.sundayAsk = ctx.state.time.day;
      ctx.log(`log.sunday.morning.date.${ctx.rng.int(1, 3)}`);
    },
    -40,
  );

  // --- she is back from her day out ---
  api.events.on("prep:tick", (ctx) => {
    const b = bs(ctx.state);
    const o = b.sundayOut;
    if (!o || o.back || o.day !== ctx.state.time.day || b.day?.her?.task === "away") return;
    back(ctx);
  });
  const back = (ctx: Ctx) => {
    const b = bs(ctx.state);
    const o = b.sundayOut!;
    const h = b.heroine;
    o.back = true;
    const p = o.patron ? b.patrons[o.patron] : undefined;
    // the day itself: hours with a man bigger than her husband
    const size = p?.size ?? ctx.rng.int(18, 28);
    const out = resolveSized(ctx, actById("sex"), { size, minutes: 120 }, p?.name ?? "");
    if (p) {
      p.memory.acts.sex = (p.memory.acts.sex ?? 0) + 2;
      p.memory.affinity = clamp(p.memory.affinity + 8, -100, 100);
      p.memory.tier = Math.max(p.memory.tier, actById("sex").tier);
      if (out.came) p.memory.orgasms += 2;
      b.guestCum = { day: ctx.state.time.day, patron: p.id, inside: true }; // what he left goes home with her
    }
    h.orgasms += out.came ? 2 : 1;
    h.satisfied = clamp((h.satisfied ?? 0) + 60);
    h.marriage.desire = clamp(h.marriage.desire - 2);
    const who = p ? "lover" : "stranger";
    const name = p ? { name: `@name:${p.name}` } : undefined;
    if (b.mode === "open") {
      b.power = clamp(b.power + content.secrecy.powerPerTold);
      changeConfidence(ctx, -2, "sunday");
      ctx.log(`log.sunday.back.open.${who}.${ctx.rng.int(1, 2)}`, name);
    } else {
      b.secretActsToday += 1;
      b.suspicion = clamp(b.suspicion + S.cheat.suspicion * content.secrecy.styleFactor[b.husband.style]);
      ctx.log(`log.sunday.back.trace.${ctx.rng.int(1, 4)}`);
      ctx.log(`log.sunday.back.truth.${who}`, name, ["unseen"]);
    }
    // [24.12] ("and to my husband - 'fine, had a rest'" is the thought of a wife who hides it: not after she has told him the day in detail)
    ctx.log(`thought.sunday.back.${b.mode === "open" ? ctx.rng.int(2, 3) : ctx.rng.int(1, 3)}`, name, THOUGHT);
    ctx.emit("sunday:back", { patron: o.patron ?? null, came: out.came });
  };

  // --- what happens on a date ---
  api.events.on("day:did", (ctx, e) => {
    const what = e.payload!.do as string;
    if (!what.startsWith("date_") || !ctx.rng.chance(S.eventChance)) return;
    const b = bs(ctx.state);
    const h = b.heroine;
    const bold = h.traits.openness >= S.strangerOpenness;
    const g = Object.values(b.patrons)
      .filter((p) => !p.lender && p.memory.tier >= S.guestTier)
      .sort((x, y) => y.memory.tier - x.memory.tier || x.id.localeCompare(y.id))[0];
    const W = S.weights;
    const options = [
      ...(bold ? [{ item: "look", weight: W.look ?? 0 }] : []),
      ...(g ? [{ item: "guest", weight: W.guest ?? 0 }] : []),
      ...(what === "date_cinema" ? [{ item: "row", weight: W.row ?? 0 }] : []),
      ...((what === "date_dinner" || what === "date_fine" || what === "date_sea") && bold ? [{ item: "waiter", weight: W.waiter ?? 0 }] : []),
      ...(what === "date_park" && bold ? [{ item: "whistle", weight: W.whistle ?? 0 }] : []),
      { item: "sweet", weight: W.sweet ?? 0 },
    ];
    const ev = ctx.rng.weighted(options);
    const open = b.mode === "open";
    if (ev === "look") {
      ctx.log(`log.sunday.date.look.${ctx.rng.int(1, 2)}`);
      ctx.log(`thought.sunday.look.${ctx.rng.int(1, 2)}`, undefined, THOUGHT);
      changeHeroine(ctx, "arousal", 6, "sunday");
    } else if (ev === "guest") {
      const name = { name: nameOf(ctx, g!.id) };
      if (open) {
        ctx.log(`log.sunday.date.guest.open.${ctx.rng.int(1, 2)}`, name);
        b.power = clamp(b.power + 1);
        changeConfidence(ctx, -1, "sunday");
      } else {
        ctx.log("log.sunday.date.guest.hidden", name);
        b.suspicion = clamp(b.suspicion + 3 * content.secrecy.styleFactor[b.husband.style]);
      }
      ctx.log("thought.sunday.guest", name, THOUGHT);
    } else if (ev === "row") {
      // the back row: hers to play with him once she has the say; before that, the two of them kissing like students
      const hers = b.power >= S.cinemaPower && !flagOff(ctx.state, "her_lead");
      ctx.log(hers ? `log.sunday.date.row.tease.${ctx.rng.int(1, 2)}` : "log.sunday.date.row.sweet");
      changeHim(ctx, "arousal", hers ? 35 : 15, "sunday");
      if (hers) b.power = clamp(b.power + 0.5);
      else h.marriage.desire = clamp(h.marriage.desire + 2);
    } else if (ev === "waiter") {
      ctx.log(open ? "log.sunday.date.waiter.open" : "log.sunday.date.waiter.hidden");
      if (!open) b.suspicion = clamp(b.suspicion + 2 * content.secrecy.styleFactor[b.husband.style]);
      else changeConfidence(ctx, -1, "sunday");
    } else if (ev === "whistle") {
      ctx.log("log.sunday.date.whistle");
      ctx.log("thought.sunday.whistle", undefined, THOUGHT);
      changeHeroine(ctx, "arousal", 5, "sunday");
    } else {
      ctx.log(`log.sunday.date.sweet.${what.slice(5)}`);
      h.marriage.desire = clamp(h.marriage.desire + 1);
    }
    ctx.emit("sunday:date", { what, event: ev });
  });

  // --- the evening: a Sunday spent on nothing ---
  api.events.on(
    "phase:exit",
    (ctx, e) => {
      const b = bs(ctx.state);
      if (e.payload!.phase !== "prep" || !isDayOff(ctx.state) || ctx.state.time.day < 2 || !b.day) return;
      if (b.sundayOut?.day === ctx.state.time.day) {
        if (!b.sundayOut.back) {
          // the evening came first (he let the day go by in one move): she is home for it anyway - at the hour she comes home, not at the minute he started waiting
          const m0 = ctx.state.time.minute;
          ctx.state.time.minute = Math.max(m0, Math.min(S.cheat.backAt * 60, dayEndsAt(ctx.state)));
          back(ctx);
          ctx.state.time.minute = m0;
        }
        return;
      }
      if (b.sundayAsk !== ctx.state.time.day || b.day.done.some((d) => d.startsWith("date_") || d === "date") || b.husband.tied || inTownAllDay(ctx)) return; // only when she asked to be taken out
      changeHeroine(ctx, "mood", S.wasted.mood, "sunday");
      b.heroine.marriage.resent = clamp(b.heroine.marriage.resent + S.wasted.resent);
      ctx.log(`log.sunday.wasted.${ctx.rng.int(1, 2)}`);
    },
    30,
  );
  /** He spent the day out on a job: she does not hold that against him. */
  const inTownAllDay = (ctx: Ctx) => bs(ctx.state).day!.done.includes("side_job") || ctx.state.where[HUSBAND] === "town.far";

  api.invariants.add("sunday", (s) => {
    const o = bs(s).sundayOut;
    if (o && !o.back && o.day === s.time.day && s.time.phase === "shift") return "she is out on Sunday and there is a shift";
    return null;
  });
}
