import { TASKS } from "../content/tasks";
// R-5, S-4, S-5, T-5, B-23: heroines live by a schedule, leave for short errands, want him more with every hour
// and at hour marks decide whether to come. What happens when she finds him busy is a matter of her character.
import type { Ctx, ModApi } from "@tc/core";
import { schedule } from "../clock";
import { HEROINE_DEFS, slotAt } from "../content/heroines";
import { clamp, cs, DAY, HERO, HEROINES, hourOf, setMoment, dayOf, minuteOf, type HeroineId, type Line } from "../state";
import { has, powerOf, ruleHolder, write } from "./contract";
import { harshTalk } from "./address";
import { cameInPants, heroBusy } from "./hero";
import { finish, startScene, walkIn } from "./scene";
import { first } from "./duties";
import { thought, vary, voice } from "./voice";
import { ru as castleRu } from "../locale/ru";
import { MOVED, PUBLIC_ROOMS, roomOpen } from "../content/rooms";
import { hasPic } from "../view";
import { MOUTH_ACTS } from "./fit";

const place = (ctx: Ctx, who: HeroineId) => {
  const S = cs(ctx.state), def = HEROINE_DEFS[who], h = S.her[who];
  if (h.awayUntil > S.now || h.intent === "coming" || h.intent === "waiting") return;
  if (S.scene && (S.scene.who === who || S.scene.others.includes(who))) return; // she is in a scene with him
  if (S.side.some((x) => x.who.includes(who))) return; // or in one without him
  if (S.flags.stayWith === HEROINES.indexOf(who) + 1) return; // castle-129: she sleeps the night in his bed
  if ((S.flags[`pin_${who}`] ?? 0) > S.now) return; // castle-140 (#21 "she ran off at once while I laced her dress"; #37 chess): she stays for what she is doing with him
  // castle-140 (#46 #47 "dinner with all - and the map has them everywhere"; "at the council not all are in the hall"): the table and the council keep them in the hall
  if ((S.prompt?.kind === "council" && S.council) || ((S.flags.dinnerUntil ?? 0) >= S.now && (S.flags.dinnerAt ?? 0) & (1 << HEROINES.indexOf(who)))) { ctx.state.where[who] = "hall"; h.doing = S.prompt?.kind === "council" ? "council" : "meal"; return; }
  if (S.prompt && (S.prompt as { who?: string }).who === who && ctx.state.where[who] === ctx.state.where[HERO]) return; // castle-126 (#89): she does not walk off in the middle of talking to him
  if (S.hero.task && TASKS.find((t) => t.id === S.hero.task!.id)?.duo === who && ctx.state.where[who] === ctx.state.where[HERO]) return; // 08.12 night: busy with him at their task (Marta wandered off mid-accounts and Lissa had him in her storeroom)
  const slot = slotAt(def, hourOf(S.now));
  let room = slot.room;
  const moved = MOVED.find((m) => m[0] === who && m[1] === slot.doing && (who !== "marta" || hourOf(S.now) >= 15)); // P-2: built chambers are used
  if (moved && roomOpen(S.eco.chambers, moved[2])) room = moved[2];
  // the maid works in different rooms and more often where the master is
  if (who === "lissa" && slot.doing === "cleaning" && ctx.rng.chance(0.35) && ctx.state.where[HERO] !== "village" && ctx.state.where[HERO] !== "yard") room = ctx.state.where[HERO]!; // 07.12 (#77): she does not "clean" the village after him
  // castle-129 (playtest 128 #3 "Lissa again in the room, rubbing, while he is with Veda" - and castle-125 #76): the door is shut while he is with another - her hour's work goes elsewhere
  if (S.scene && room === ctx.state.where[HERO] && !PUBLIC_ROOMS.has(room)) room = def.home !== room ? def.home : "gallery";
  ctx.state.where[who] = room;
  h.doing = slot.doing;
};

export function registerHeroines(api: ModApi): void {
  api.events.on("castle:hour", (ctx) => {
    const S = cs(ctx.state);
    const hour = hourOf(S.now);
    for (const who of HEROINES) {
      const def = HEROINE_DEFS[who], h = S.her[who];
      if (hour % 2 === 0) h.mood -= Math.sign(h.mood) * Math.min(Math.abs(h.mood), 1); // S-5: fades in a day or two; castle-161 (#107 "I keep running to them to hold their mood"): half as fast
      place(ctx, who);
      const asleep = h.doing === "sleep";
      h.desire = clamp(h.desire + def.desireRate * (asleep ? 0.3 : 1) + (ctx.state.where[who] === ctx.state.where[HERO] ? 1 : 0), 0, 100);
      if (asleep || h.awayUntil > S.now || h.intent !== "none" || S.side.some((x) => x.who.includes(who)) || (S.scene && (S.scene.who === who || S.scene.others.includes(who)))) continue;
      if (hour >= 8 && hour < 20 && ctx.rng.chance(def.errand)) {
        h.awayUntil = S.now + ctx.rng.int(10, 40);
        h.doing = "errand";
        if (ctx.rng.chance(0.3)) ctx.state.where[who] = "village";
        schedule(ctx, h.awayUntil, "back", who);
        continue;
      }
      // sheet row 92: in passing she shows him a little of what is under her dress - just a moment
      if ((who === "lissa" || who === "ingrid" || who === "isolde") && ctx.state.where[who] === ctx.state.where[HERO] && !S.scene && !S.hero.asleep && h.desire >= 40 && ctx.rng.chance(0.06)) {
        S.hero.arousal = Math.max(S.hero.arousal + 6, 35); // castle-121 (#15): the line says it stands - the numbers agree
        setMoment(S, [who], "flash", 6);
        S.missed.push({ key: `flash.${who}` });
        const p = cameInPants(ctx, who, "flash"); if (p) S.missed.push(...p); // castle-130: on the brim, a glimpse is enough
        S.flags.notice = p ? 2 : 1;
      }
      // 09.12 night (pack_new bulge_palm / bulge_nightgown): he is hard in his clothes and she is next to him - she notices and puts her palm on it (in the evening, in her nightgown)
      else if (ctx.state.where[who] === ctx.state.where[HERO] && !S.scene && !S.hero.asleep && !S.hero.task && S.hero.arousal >= 60 && h.desire >= 30 && h.mood >= 0 && !ruleHolder(S, "cage") && !PUBLIC_ROOMS.has(ctx.state.where[HERO]!) && ctx.rng.chance(0.05)) {
        const eve = hour >= 21 || hour < 6 || h.doing === "evening" || h.doing === "rest";
        setMoment(S, [who], eve ? "bulge_nightgown" : "bulge_palm", 15);
        h.desire = clamp(h.desire + 5, 0, 100);
        S.missed.push({ key: vary(ctx, `bulge.${eve ? "gown" : "palm"}.1`), params: { name: `name.${who}` } });
        S.flags.notice = 1;
      }
      const someoneComing = HEROINES.some((x) => S.her[x].intent === "coming");
      // sheet row 54: on Isolde's evening the others keep their hands off him
      if (who !== "isolde" && hour >= 18 && ruleHolder(S, "isolde_exclusive") && (S.her.isolde.intent === "evening" || Math.floor(S.now / DAY) % 2 === 0)) continue;
      // 06.12 (Alexey: "too often, they barge in while it goes on with another"): nobody sets out to him while he is in a scene, nor in the calm hours after one,
      // nor while another already waits at his door; and the hourly chance is lower (x0.6)
      const calm = !!S.scene || (S.flags.calmUntil ?? 0) > S.now || HEROINES.some((x) => S.her[x].intent === "waiting");
      if (h.desire >= def.threshold && !calm && !someoneComing && !S.hero.bound && (S.effects.veil ?? 0) <= S.now && !S.side.some((x) => x.who.includes(who)) && !S.hero.asleep && !S.hero.task?.away && ctx.rng.chance(((h.desire - def.threshold + 10) / 100) * 0.36 * S.settings.pester)) { // castle-128 (Alexey 09.12 23:23 "rarer, and days go faster"): x0.6 -> x0.36
        h.intent = "coming";
        S.flags[`from_${who}`] = DOINGS.indexOf(h.doing); // 06.12 night: what she left to come to him - said at the door
        h.doing = "coming";
        schedule(ctx, S.now + ctx.rng.int(3, 25), "approach", who);
      }
    }
  }, 0, "drift");

  api.events.on("castle:hour", (ctx) => {
    const S = cs(ctx.state);
    // 06.12: patience - after an hour and a half at the door she leaves (and remembers it)
    for (const who of HEROINES) if (S.her[who].intent === "waiting" && S.now - (S.flags[`waitFrom_${who}`] ?? S.now) >= 90) {
      S.her[who].intent = "none";
      S.her[who].remembered += 1;
      S.missed.push(voice(ctx, who, "missed_busy") ?? { key: `missed.${who}.busy` });
      place(ctx, who);
    }
    if (!heroBusy(ctx.state) && !S.prompt && !S.hero.asleep && !S.hero.bound) whenFree(ctx); // nobody waits by the door forever
  }, 5, "patience");

  api.events.on("castle:due:back", (ctx, e) => {
    const who = e.payload!.who as HeroineId;
    cs(ctx.state).her[who].awayUntil = 0;
    place(ctx, who);
  });

  api.events.on("castle:due:approach", (ctx, e) => {
    const S = cs(ctx.state);
    const who = e.payload!.who as HeroineId, def = HEROINE_DEFS[who], h = S.her[who];
    if (S.scene && (S.scene.who === who || S.scene.others.includes(who))) return void (h.intent = "none"); // 07.12 (#40): she is already with him
    const giveUp = (line: string) => {
      h.intent = "none";
      h.remembered += 1;
      S.missed.push(voice(ctx, who, line.endsWith("absent") ? "missed_absent" : "missed_busy") ?? { key: line });
      place(ctx, who);
    };
    if (S.hero.asleep || S.hero.task?.away || S.hero.bound || (S.effects.veil ?? 0) > S.now) {
      // castle-161 (#93 "why did Isolde wait for me - it was Ingrid's night"): he spent the evening with another and fell asleep after - she knows, no waiting and no anger
      const other = HEROINES.some((x) => x !== who && (S.flags[`last_${x}`] ?? -1e9) > S.now - 5 * 60 && hourOf(S.flags[`last_${x}`]!) >= 19 || hourOf(S.flags[`last_${x}`] ?? 0) < 5 && (S.flags[`last_${x}`] ?? -1e9) > S.now - 5 * 60);
      if (S.hero.asleep && other) { h.intent = "none"; place(ctx, who); return; }
      if (h.intent === "evening") h.mood = clamp(h.mood - 6, -100, 100); // S-5: he skipped her evening
      return giveUp(`missed.${who}.absent`);
    }
    if (S.prompt) return void schedule(ctx, S.now + 10, "approach", who);
    // castle-125 (#67 "they need not walk to the village after me"): outside the castle she waits until he is back
    if (ctx.state.where[HERO] === "village") return void schedule(ctx, S.now + 30, "approach", who);
    // 06.12 night (Claude played: "come in the evening" - "fine, in the evening" - and she never came): a promised evening is kept - while he is
    // with another or someone else waits, she tries again in half an hour, up to 23:00
    const promised = h.intent === "evening" && hourOf(S.now) < 23;
    if (promised && (S.scene || HEROINES.some((x) => x !== who && S.her[x].intent === "waiting"))) return void schedule(ctx, Math.max(S.now + 30, Math.min(S.flags.calmUntil ?? 0, Math.floor(S.now / DAY) * DAY + 22 * 60 + 45)), "approach", who);
    // and not the minute after he finished with another: she gives him the calm hour too, if the evening allows
    if (promised && (S.flags.calmUntil ?? 0) > S.now && (S.flags.calmUntil ?? 0) < Math.floor(S.now / DAY) * DAY + 23 * 60) return void schedule(ctx, S.flags.calmUntil!, "approach", who);
    const wasHere = ctx.state.where[who] === ctx.state.where[HERO]; // castle-142 (#52 "she was in the room with me - why 'at the door'?")
    ctx.state.where[who] = ctx.state.where[HERO]!;
    h.doing = "withHim";
    if (!S.scene) first(ctx, "approach"); // 06.12 night: the hint about visits came up in the middle of a scene with another
    if (!heroBusy(ctx.state)) {
      // castle-129 (playtest 128 #1 "the coming-on itself is missing, like the flash: first her move, then the scene if he gives in"): her move has its own picture at the door
      const fore = ["grope_ass", "grope_front", "grope_ass", "grope_front", "kissing", "lap_sit", "corridor_pin", "bulge_palm"] /* castle-130: her own grope frames first (twice the weight) */.filter((k) => hasPic(who, k));
      if (fore.length && !PUBLIC_ROOMS.has(ctx.state.where[HERO]!)) setMoment(S, [who], ctx.rng.pick(fore), 15), (S.flags.foreAt = S.now);
      // castle-130 (Alexey: "she came on to him in the corridor while he was on the brim - and he came in his breeches"): then there is no scene - only her answer
      const pants = cameInPants(ctx, who, "door");
      if (pants) { h.intent = "none"; h.doing = "rest"; S.flags[`last_${who}`] = S.now; return void report(ctx, pants); }
      return void (S.prompt = { kind: "approach", who, during: null, line: wasHere && `approach.here.${who}.1` in castleRu ? vary(ctx, `approach.here.${who}.1`) : comeLine(ctx, who), ...(wasHere ? {} : noticeOr(ctx, who)) });
    }
    // castle-129 (playtest 128 #9 "why did Lissa 'come up' - she was with me at the work already"): the one who works beside him does not wait for the end -
    // she drops the rag (the ledger, the herbs) right there, and the work stays half done
    if (S.hero.task && !S.scene && TASKS.find((t) => t.id === S.hero.task!.id)?.duo === who) return void (S.prompt = { kind: "approach", who, during: S.hero.task.id, line: vary(ctx, `duo.pounce.${who}.1` in castleRu ? `duo.pounce.${who}.1` : "duo.pounce.1") });
    // B-23: he is busy - her character decides
    if (S.scene) {
      // B-24: the bold ones walk right into a running scene; the one who leads it may send her away.
      // 06.12: only where sharing him is written in, or her access is "any" - otherwise she never learns of it, turns back and comes another time (no line)
      if (def.whenBusy === "enter" && (has(S, S.scene.who, "two_on_one") || S.contract.access[who] === "any") && walkIn(ctx, who)) return void (h.intent = "none");
      h.intent = "none";
      return place(ctx, who);
    }
    // "о доступе": with plain access she never breaks into his work and waits for him to finish
    const mayInterrupt = !S.scene && !S.flags.activity && S.contract.access[who] !== "asks"; // 07.12 (#67): a short thing of his (cooking, tea) is waited out // nobody asks him questions in the middle of a scene
    if (mayInterrupt && (h.intent === "evening" || def.whenBusy === "enter" || hourOf(S.now) >= 20)) return void (S.prompt = { kind: "approach", who, during: S.hero.task?.id ?? null, line: comeLine(ctx, who) });
    // stays near and comes up the moment he is done (06.12: and the line says so - not "left, slamming the door"); only one waits at a time
    const another = HEROINES.some((x) => x !== who && S.her[x].intent === "waiting");
    if (!another && (def.whenBusy === "after" || def.whenBusy === "enter" || h.intent === "evening" || hourOf(S.now) >= 20)) return void ((h.intent = "waiting"), (S.flags[`waitFrom_${who}`] = S.now), S.missed.push({ key: "missed.wait", params: { name: `name.${who}` } }));
    if (another && (h.intent === "evening" || hourOf(S.now) >= 20 || (def.whenBusy !== "remember" && def.whenBusy !== "evening"))) return giveUp(`missed.${who}.busy`);
    S.missed.push(voice(ctx, who, "missed_busy") ?? { key: `missed.${who}.busy` });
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
      const punishing = !!S.flags[`punish_${p.who}`]; // sheet row 40: she comes to name his punishment - that is not refused
      return ANSWERS.filter((how) => (how !== "later" || canLater) && (!punishing || how === "yield")).map((how) => ({ type: "castle/answer", payload: { how } }));
    },
    apply(ctx, action) {
      const S = cs(ctx.state);
      const p = S.prompt as { kind: "approach"; who: HeroineId; during: string | null; caught?: boolean };
      const who = p.who, h = S.her[who], how = action.payload!.how as (typeof ANSWERS)[number];
      S.prompt = null;
      const lines: Line[] = [];
      if (p.caught && how !== "yield") lines.push({ key: "caught.left", params: { name: `name.${who}` } });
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
        if (p.caught && how === "yield") S.flags.stayHere = 1; // she joins him where she caught him
        if (p.caught && how === "yield") return joinCaught(ctx, who, !!(p as { toy?: boolean }).toy);
        // 06.12 night: she has just locked his door behind her - she does not then lead him off elsewhere
        const pl = (p as { line?: string }).line;
        if (pl && LOCKS.test(castleRu[pl] ?? "")) S.flags.stayHere = 1;
        return startScene(ctx, who, how === "yield", undefined, lines);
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
      const p = S.prompt as { kind: "offer"; who: HeroineId; clause: string; why: "edge" | "act" };
      const h = S.her[p.who], sign = action.payload!.how === "sign", sc = S.scene;
      S.prompt = null;
      const lines: Line[] = [];
      if (sign) {
        write(ctx, p.who, p.clause, p.why);
        h.favor = clamp(h.favor + 3, -100, 100); // balance 05.12: was 5
        // 07.12 (#60 "she slaps my shoulder while she has me deep in her mouth"): inside a scene she signs between two breaths and says it without leaving what she does
        const mouth = !!sc && MOUTH_ACTS.has(sc.act);
        lines.push({ key: sc ? (mouth ? "offer.signed.mouth" : "offer.signed.sc") : "offer.signed", params: { name: `name.${p.who}`, clause: `clause.${p.clause}` } });
        const v = sc ? voice(ctx, p.who, mouth ? "signed_mouth" : "signed_sc") : voice(ctx, p.who, "signed");
        if (v) lines.push(v);
      } else {
        h.mood = clamp(h.mood - 2, -100, 100);
        lines.push(voice(ctx, p.who, `declined_${p.why}`) ?? { key: `offer.declined.${p.why}`, params: { name: `name.${p.who}` } });
      }
      if (!sc) return report(ctx, lines);
      // inside a scene: the answer is part of it - a signed act begins, a signature on the edge is paid at once
      sc.lines = lines;
      if (sign && p.why === "act") sc.act = sc.wanted ?? p.clause;
      sc.wanted = null;
      if (sign && p.why === "edge") finish(ctx, "full");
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
    if (S.prompt) continue; // something is on screen: she goes on waiting and comes up when he has read it (castle/ok) or at the next hour mark
    S.her[who].intent = "coming";
    ctx.state.where[who] = ctx.state.where[HERO]!;
    S.her[who].doing = "withHim";
    delete S.flags[`from_${who}`];
    S.prompt = { kind: "approach", who, during: null, line: comeLine(ctx, who), waited: true };
  }
}

/** Shows what happened and waits for the player (T-4). Lines missed while he was busy go along (B-23). */
/** Her words at the door. 06.12 night: Isolde, coming jealous, does not open with a tender line and then turn pale in the scene - she comes in pale. */
export const DOINGS = ["ledgers", "orders", "household", "rounds", "drill", "watch", "meal", "cleaning", "rest", "toilette", "audience", "walk", "letters", "evening", "herbs", "brewing", "patients"];
/** What she left to come to him, as a line (once: the mark is cleared). */
export function fromLine(S: ReturnType<typeof cs>, who: HeroineId): string | undefined {
  const i = S.flags[`from_${who}`];
  delete S.flags[`from_${who}`];
  const key = i !== undefined && i >= 0 ? `come.from.${who}.${DOINGS[i]}` : undefined;
  return key && key in castleRu ? key : undefined;
}
/** 06.12 night: if he comes to her straight from another one, she may notice - that line instead of what she left. */
function noticeOr(ctx: Ctx, who: HeroineId): { from?: string; fromOther?: HeroineId } {
  const S = cs(ctx.state);
  const other = HEROINES.filter((h) => h !== who).map((h) => ({ h, at: S.flags[`last_${h}`] ?? -1e9 })).sort((a, b) => b.at - a.at)[0];
  const from = fromLine(S, who);
  if (other && S.now - other.at < 90 && ctx.rng.chance(0.6)) return { from: `notice.${who}.${ctx.rng.int(1, 2)}`, fromOther: other.h };
  return from ? { from } : {};
}
function comeLine(ctx: Ctx, who: HeroineId): string | undefined {
  if (who === "isolde" && cs(ctx.state).flags.isolde_jealous) return "hidden.isolde";
  if (who === "veda" && cs(ctx.state).flags.vedaSecond) return delete cs(ctx.state).flags.vedaSecond, vary(ctx, "veda.second.1");
  // 07.12 night (play.ts: Ingrid "locks the door" of Veda's infirmary with Veda brewing in it): with someone else in the room she does not lock anything - she will take him away
  const S = cs(ctx.state), here = ctx.state.where[HERO]!;
  const watched = PUBLIC_ROOMS.has(here) || HEROINES.some((h) => h !== who && ctx.state.where[h] === here && S.her[h].doing !== "sleep");
  // 08.12 night (Alexey: "and when femdom kicks in"): high power over him, the switch on - she does not ask, she calls him
  // 08.12 (Alexey: "yes"): with the switch off she calls him too - softly
  if (powerOf(S, who) >= 75 && ctx.rng.chance(0.6)) { const own = vary(ctx, harshTalk(S) ? `come.own.${who}.1` : `come.soft.${who}.1`); if (!watched || !LOCKS.test(castleRu[own] ?? "")) return own; }
  let k: string | undefined;
  for (let i = 0; i < 8; i++) if (!(k = voice(ctx, who, "come")?.key) || !watched || !LOCKS.test(castleRu[k] ?? "")) return k;
  return undefined;
}
const LOCKS = /запира|засов|закрывает за собой дверь|закрывает дверь/i;

/** castle-121/125 (#11 #78): she caught him at it - she joins; with the toy in him she goes on behind if written for her, or asks to write it. */
export function joinCaught(ctx: Ctx, who: HeroineId, toy: boolean): void {
  const S = cs(ctx.state);
  S.flags.stayHere = 1;
  if (toy) {
    const back = ["fingers_in", "toy_in"].find((id) => has(S, who, id));
    startScene(ctx, who, true, back ?? (has(S, who, "hands") ? "hands" : undefined), [{ key: back ? vary(ctx, "caught.join.back") : ctx.rng.pick(["caught.join.back.2", "caught.join.back.3"]), params: { name: `name.${who}` } }]);
    if (S.scene) S.scene.hisAct = back ?? "fingers_in"; // what he started, she goes on with - or offers to write in (pickAct weighs his act)
    return;
  }
  startScene(ctx, who, true, has(S, who, "hands") ? "hands" : undefined, [{ key: "caught.join", params: { name: `name.${who}` } }]);
}

export function report(ctx: Ctx, lines: Line[]): void {
  const S = cs(ctx.state);
  S.flags.notice = 0;
  // a question is already up: these lines wait for the next report
  if (S.prompt) return void S.missed.push(...lines.map((l) => ({ ...l, at: l.at ?? S.now })));
  // 05.12 (Alexey: "everything in one minute; somewhere 'kept face', somewhere 'everyone saw'"): what waited goes first, in the order it happened, with its own time;
  // one verdict on his face per report - the worse one
  const waited = [...S.missed].sort((a, b) => (a.at ?? S.now) - (b.at ?? S.now)).filter((l) => (l.at ?? S.now) < S.now);
  let all = [...waited, ...S.missed.filter((l) => !waited.includes(l)), ...lines];
  const lost = all.some((l) => l.key === "face.lost");
  if (lost || all.some((l) => l.key.startsWith("orgasm.handsfree") && l.key.includes("public"))) S.flags.shameAt = S.now; // 06.12 night: the castle will talk about it
  all = all.filter((l, i) => !l.key.startsWith("face.") || (lost ? l.key === "face.lost" : true) && all.findIndex((x) => x.key === l.key) === i);
  // 07.12 (A5 #58 "lines doubled"): the same line with the same words is said once per report
  const said = new Set<string>();
  all = all.filter((l) => { const k = l.key + JSON.stringify(l.params ?? {}); if (said.has(k)) return false; said.add(k); return true; });
  S.missed = [];
  if (!S.scene && all.length && !S.settings.short && !S.prompt && ctx.rng.chance(0.25)) { const th = thought(ctx); if (th) all.push(th); }
  for (const l of all) {
    if (l.at !== undefined && l.at < S.now) ctx.state.log.push({ turn: ctx.state.turn, day: dayOf(l.at), phase: ctx.state.time.phase, minute: minuteOf(l.at), key: l.key, ...(l.params ? { params: l.params } : {}) });
    else ctx.log(l.key, l.params);
  }
  // castle-121 (#3 "nearly every action wants a 'next'"): a line or two of no consequence (bought, walked, a small thing of the day) goes to the chronicle
  // without stopping him; three lines or anything that matters (a rule, an orgasm, the council, her words for him, a hint) still waits for "next"
  if (all.length && (all.length >= 3 || all.some((l) => IMPORTANT.test(l.key)))) S.prompt = { kind: "report", lines: all };
  // (already in the chronicle: nothing waits, nothing stops the next wait)
}
const IMPORTANT = /^(hypno\.|hint\.|orgasm|fin\.|face\.lost|rule\.|council|promise|arc\.|news|request|bday|seal|spell|punish|caught|wish\.|title|hidden|first\.|pester|flash\.|show\.|v\.|life\.pair|sc\.|visit|task\.[a-z_]+\.done|task\.mid|case|letter|guest|ask\.)/;
