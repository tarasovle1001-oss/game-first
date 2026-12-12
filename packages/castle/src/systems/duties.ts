// The rest of the lord's days: work together with a heroine (A-5), guests (A-4), saving face before people (D-05), feasts of the calendar (A-6),
// Veda's morning examination (D-08, V-1..V-3), the opening of the game (N-1..N-3) and the chronicle of first times (N-4).
import { settleBet } from "./life";
import type { Ctx, ModApi } from "@tc/core";
import { schedule } from "../clock";
import type { TaskDef } from "../content/tasks";
import { clamp, cs, DAY, HERO, HEROINES, hourOf, setMoment, type HeroineId, type Line } from "../state";
import { has, openLevel } from "./contract";
import { hasPic } from "../view";
import { blocked } from "./meta";
import { vary, voice } from "./voice";
import { hasFeet } from "./fit";
import { did } from "./requests";
import { stat } from "./life";
import { startScene } from "./scene";
import { evLine, pickEvent } from "./events";
import { cameInPants, orgasm } from "./hero";
import { spillOk } from "./alchemy";
import { rememberCase } from "./world";

/** A-2: suits of the peasants - short forks; each way moves the lord's name, the treasury and somebody's mood. [name, coin, heroine, her mood] */
export const CASES: Record<string, { a: [number, number, HeroineId | null, number]; b: [number, number, HeroineId | null, number] }> = {
  mill: { a: [3, -10, null, 0], b: [-1, 20, "marta", 4] },
  poacher: { a: [2, 0, "ingrid", -5], b: [-1, 0, "ingrid", 5] },
  widow: { a: [3, -15, "veda", 5], b: [-2, 10, "veda", -5] },
  wine: { a: [0, -10, "lissa", 8], b: [0, 0, "lissa", -8] },
  border: { a: [2, -5, "isolde", -4], b: [-1, 15, "isolde", 5] },
  // 05.12: more suits at court
  smith: { a: [2, -8, null, 0], b: [-1, 12, "ingrid", 3] }, well: { a: [3, -20, "veda", 6], b: [-1, 0, "veda", -4] },
  dowry: { a: [2, -10, "lissa", 6], b: [0, 10, "marta", 3] }, shepherd: { a: [1, 0, "ingrid", 4], b: [2, -5, null, 0] }, oath: { a: [3, 0, "isolde", 5], b: [-2, 15, "isolde", -6] },
  // 05.12: letters from neighbours - after "letters and decrees", now and then a letter that needs his own answer
  letter_grain: { a: [3, -25, "marta", -4], b: [-2, 0, "marta", 3] }, letter_merchant: { a: [1, 30, "isolde", -3], b: [1, 0, null, 0] },
  letter_sister: { a: [1, -15, "isolde", 8], b: [0, 0, "isolde", -6] }, letter_recruiter: { a: [-1, 20, "ingrid", -8], b: [2, 0, "ingrid", 6] },
  letter_suitor: { a: [1, 0, "lissa", 6], b: [0, 10, "lissa", -10] }, letter_abbey: { a: [3, -20, "veda", 4], b: [-1, 0, null, 0] },
  letter_tourney: { a: [2, -15, "ingrid", 6], b: [0, 0, "ingrid", -3] }, letter_healer: { a: [1, -10, "veda", 6], b: [0, 0, "veda", -5] },
  // 05.12: guests - every 4-6 days at 15:00 someone comes to the castle
  guest_merchant: { a: [0, -25, "isolde", 6], b: [0, 0, null, 0] }, guest_bard: { a: [2, -10, "lissa", 10], b: [-1, 0, "lissa", -4] },
  guest_baron: { a: [4, -30, "marta", -3], b: [-1, 0, "isolde", -4] }, guest_herald: { a: [2, -40, null, 0], b: [-3, 0, "ingrid", 5] },
  guest_healer: { a: [1, -10, "veda", -6], b: [0, 0, "veda", 6] }, guest_pilgrims: { a: [3, -10, "veda", 3], b: [-1, 0, null, 0] },
};
const LETTERS = Object.keys(CASES).filter((k) => k.startsWith("letter_"));
const GUESTS = Object.keys(CASES).filter((k) => k.startsWith("guest_"));

const HINTS = new Set(["approach", "scene", "scene_his", "offer", "edge", "council", "eco"]);
/** N-4, N-3: notes a first time; the first time also brings one line of explanation, and that is the whole tutorial. */
export function first(ctx: Ctx, id: string, params?: Record<string, string | number>): void {
  const S = cs(ctx.state);
  if (S.firsts[id] !== undefined) return;
  S.firsts[id] = S.now;
  if (HINTS.has(id)) (S.scene ? S.scene.lines.push({ key: `hint.${id}` }) : S.missed.push({ key: `hint.${id}` })); // 05.12: in a scene the hint shows at once, not after it
  void params;
}

/** castle-121: what her company does to him on the way - her hand under the table, a flash, her words; returns its lines (and remembers that it happened). */
export function taskPester(ctx: Ctx, def: TaskDef): Line[] {
  const S = cs(ctx.state), hero = S.hero, lines: Line[] = [];
  const her = def.duo as HeroineId | undefined;
  const along = def.id === "hunt" && S.her.ingrid.doing !== "sleep" ? ("ingrid" as HeroineId) : def.id === "rounds" && S.her.isolde.mood >= 0 && ctx.rng.chance(0.3) ? ("isolde" as HeroineId) : undefined;
  const pest = her ?? along ?? (def.public ? HEROINES.find((h) => ctx.state.where[h] === ctx.state.where[HERO] && S.her[h].doing !== "sleep" && S.her[h].desire >= 50 && ctx.rng.chance(0.35)) : undefined);
  // castle-143 (playtest 142 #74 "no frames of the drill with her"): the work with her is drawn from its first minute - her own frame of it, if there is one
  const WORK_PIC: Record<string, string> = { duo_lissa: "dust_tease", duo_ingrid: "spar_pin", duo_veda: "vial_press" };
  if (her && WORK_PIC[def.id] && hasPic(her, WORK_PIC[def.id]!) && !(S.moment && S.moment.until > S.now)) setMoment(S, [her], WORK_PIC[def.id]!, 30);
  // castle-136 (Alexey 11.12: "with almost the whole Contract it is all in the open - she decides for him at the council while he moves in her still hand"; only what is sex itself):
  // before people she no longer hides - the scene by the level of openness, her clause and her frame; the castle sees, and that pushes the level further
  const lvl = openLevel(S);
  const OPEN: [string, number, string, string[]][] = [["open_council_under", 3, "oral_her", ["court", "morning"]], ["open_kitchen_laugh", 3, "names", []], ["open_council_fist", 3, "hands", ["court", "morning"]], ["open_council_hj", 3, "hands", ["court", "morning"]], ["open_kitchen_milk", 3, "hands", []], ["open_maid_strapon", 3, "pegging", []], ["open_guard_strapon", 4, "pegging", ["guests", "tourney", "court"]], ["open_throne_ride", 4, "vaginal", ["court", "guests"]]];
  const ops = pest && def.public && lvl >= 2 ? OPEN.filter(([k, min, cl, tasks]) => lvl >= min && has(S, pest, cl) && hasPic(pest, k) && (!tasks.length || tasks.includes(def.id)) && (k !== "open_kitchen_laugh" || hero.size === 0)) : [];
  if (pest && ops.length && ctx.rng.chance(0.15 + 0.1 * lvl)) {
    const k = ctx.rng.pick(ops)[0];
    hero.arousal += 18; S.flags.seen = (S.flags.seen ?? 0) + 1; hero.name = clamp(hero.name - 1, 0, 100);
    S.her[pest].desire = clamp(S.her[pest].desire + 8, 0, 100);
    setMoment(S, [pest], k, 25);
    lines.push({ key: vary(ctx, `open.${k}.1`), params: { name: `name.${pest}` } });
    const p = cameInPants(ctx, pest, "table"); if (p) lines.push(...p);
    S.flags.taskPest = 1;
    return lines;
  }
  if (pest) {
    hero.arousal += 6 + ctx.rng.int(0, 8); // 06.12 night: was 12-24 plus the event - every task with her ended with him at the edge before anything began
    // sheet row 45: under the table while he sits before people
    const under = def.public && (pest === "ingrid" || pest === "lissa") && has(S, pest, "oral_him") && ctx.rng.chance(0.4);
    if (under) hero.arousal += 15, setMoment(S, [pest], "under_table", 20);
    // sheet row 116: the other bold one joins her under the table
    const second = under ? (["ingrid", "lissa"] as HeroineId[]).find((h) => h !== pest && S.her[h].doing !== "sleep" && S.her[h].desire >= 45 && has(S, h, "oral_him") && (has(S, pest, "two_on_one") || has(S, h, "two_on_one")) && ctx.rng.chance(0.35)) : undefined;
    if (second) (hero.arousal += 15), (S.her[second].desire = clamp(S.her[second].desire - 20, 0, 100)), setMoment(S, [pest, second], "g_under_table_two", 20);
    // sheet row 92: a flash of what is under her dress, just for him
    // castle-161 (#97 "why was her flash shown?"): the event comes first; a flash only when no event took the moment, and then with its own line
    const ev = pickEvent(ctx, "pester", pest, { task: def.id });
    const flash = !ev && !under && (pest === "lissa" || pest === "ingrid" || pest === "isolde") && ctx.rng.chance(0.25);
    if (flash) { hero.arousal += 8; setMoment(S, [pest], "flash", 6); lines.push({ key: `flash.${pest}` }); const p = cameInPants(ctx, pest, "flash"); if (p) lines.push(...p); }
    if (ev) {
      hero.arousal += Math.round((ev.arousal ?? 0) * 0.6);
      // 07.12 (#76 "she was to sit on my face - and nothing happened"): the loser's debt is a real visit - she comes for it in the evening and begins with it
      // castle-143 (playtest 142 #73 "I already gave a fix for this line"): when she was coming in the evening anyway, that visit begins with the debt; if she cannot come, she does not promise the evening
      const debtOk = ev.n === 18 && (S.her.ingrid.intent === "none" || S.her.ingrid.intent === "evening");
      lines.push(ev.n === 18 && !debtOk ? { key: "ev.18.later", params: { name: "name.ingrid" } } : evLine(ev, pest));
      if (ev.n === 129) setMoment(S, ["veda"], "exam", 25); // castle-143 (playtest 142 #70 "she examines me at the open door - no picture for it"): her exam, drawn
      if (debtOk) { S.flags.ingridDebt = 1; if (S.her.ingrid.intent === "none") (S.her.ingrid.intent = "evening"), schedule(ctx, Math.max(S.now + 60, Math.floor(S.now / 1440) * 1440 + 20 * 60), "approach", "ingrid"); }
      if (ev.cum && spillOk(S, pest)) lines.push(...orgasm(ctx, "handsfree")), def.public && (hero.name = clamp(hero.name - 2, 0, 100));
    } else if (her && !under && ctx.rng.chance(0.75) && voice(ctx, her, "duo")) lines.push(voice(ctx, her, "duo")!);
    else lines.push({ key: second ? "pester.under_table_two" : under ? "pester.under_table" : flash ? `pester.flash.${pest}` : pest === "isolde" && !hasFeet(S, "isolde") ? "pester.isolde.hand" : `pester.${pest}`, params: { name: `name.${pest}`, other: `name.${second ?? pest}` } });
    S.her[pest].desire = clamp(S.her[pest].desire + 5, 0, 100);
    // castle-125 (#84 "no scenes at work, though they pester me"): her hand under the table is drawn (her lazy hand), and a keen one takes him after the work
    // castle-126 (#88 #95): her lazy-hand frame is not "a hand under the table" - the key is asked for and drawn only when that frame exists (P-04)
    // castle-140 (#14 #27 #39 "a desk with Lissa while we clean; a desk with Ingrid at the drill"; #25 "it says he is soft, the frame shows him hard"): her hand under the table only at a table,
    // only when it is her hand (not her own idea of the hour) and when he is up; at the drill and the cleaning - her hands on him where they stand
    const AT_DESK = new Set(["duo_marta", "duo_isolde", "letters", "court", "accounts", "guests", "morning", "read"]);
    const OWN: Record<string, string> = { duo_lissa: "dust_tease", duo_ingrid: "spar_pin", duo_veda: "vial_press" }; // castle-140: frames of the work itself (local round l6)
    const standPic = OWN[def.id] && hasPic(pest, OWN[def.id]!) ? OWN[def.id]! : def.id === "duo_lissa" ? "lap_sit" : def.id === "duo_ingrid" || def.id === "duo_veda" || def.id === "herbs" || def.id === "rounds" ? (ctx.rng.chance(0.5) ? "grope_front" : "grope_ass") : null;
    const desk = AT_DESK.has(def.id) && hero.arousal >= 40; // her hand on him under the table is a handjob frame - only when he is up; the clothed frames at any time
    if (!under && !second && !flash && (desk || (!ev && !AT_DESK.has(def.id) && standPic && hasPic(pest, standPic)))) { /* castle-142 (#51): at the desk her hand is the picture of the hour, whatever was said */ setMoment(S, [pest], desk ? "hand_under_table" : standPic!, 20); const p = cameInPants(ctx, pest, desk ? "table" : "stand"); /* castle-145 (night read): "her lazy palm under the table" while dusting - no table there */ if (p) lines.push(...p); } // castle-130: frames for all now; on the brim her hand is enough
    if (S.her[pest].desire >= 60 && S.her[pest].intent === "none" && ctx.rng.chance(0.35)) (S.her[pest].intent = "coming"), schedule(ctx, S.now + 5, "approach", pest);
  }
  if (lines.length) S.flags.taskPest = 1;
  return lines;
}

/** A-5, D-05: what her company and other people's eyes do to a finished task. Returns extra lines. */
export function taskAftermath(ctx: Ctx, def: TaskDef, pested = false): Line[] {
  did(ctx, def.id);
  const S = cs(ctx.state), hero = S.hero, lines: Line[] = [];
  const her = def.duo as HeroineId | undefined;
  if (!pested) { delete S.flags.taskPest; lines.push(...taskPester(ctx, def)); }
  const pest = !!S.flags.taskPest; delete S.flags.taskPest;
  if (def.id === "hunt" || def.id === "tourney") { const v = voice(ctx, "ingrid", def.id); if (v) lines.push(v); }
  if (def.id === "hunt" || def.id === "tourney") (S.her.ingrid.grip = Math.min(2, S.her.ingrid.grip + 0.03)), (S.her.ingrid.favor = clamp(S.her.ingrid.favor + 2, -100, 100)), (S.her.ingrid.mood = clamp(S.her.ingrid.mood + 5, -100, 100));
  if (def.id === "tourney") { const b = settleBet(ctx); if (b) lines.push(b); }
  if (def.id === "tourney") for (const h of HEROINES) S.her[h].desire = clamp(S.her[h].desire + 8, 0, 100); // they all watched
  if (her) (S.her[her].grip = Math.min(2, S.her[her].grip + 0.02)), (S.her[her].favor = clamp(S.her[her].favor + 1, -100, 100)), (S.her[her].mood = clamp(S.her[her].mood + 3, -100, 100));
  // A-2: every sitting of the court ends with one suit he has to rule on himself
  if (def.id === "court" && !S.prompt) S.prompt = { kind: "case", id: ctx.rng.pick(Object.keys(CASES).filter((k) => !k.startsWith("letter_"))) };
  if (def.id === "letters" && !S.prompt && ctx.rng.chance(0.35)) S.prompt = { kind: "case", id: ctx.rng.pick(LETTERS) };
  if (def.public && (pest || hero.arousal > 50)) {
    // D-05: did he keep his face?
    const kept = (S.effects.silence ?? 0) > S.now || !ctx.rng.chance(clamp((hero.arousal - 30) / 100, 0.05, 0.8)); // sheet row 34: his "silence" spell
    hero.name = clamp(hero.name + (kept ? 0.5 : -3), 0, 100);
    if (!kept && pest && openLevel(S) >= 2) S.flags.seen = (S.flags.seen ?? 0) + 1; // castle-142: the people already suspect - his flush before them with her beside him counts as seen
    lines.push(kept ? { key: "face.kept" } : { key: "face.lost", params: { n: 3 } }); // 07.12 (#32): the loss is named in numbers - the scale moves by as much
  }
  return lines;
}

export function registerDuties(api: ModApi): void {
  api.actions.register({
    id: "castle/case",
    labelKey: "act.case",
    describe: (a) => ({ key: `case.${a.payload!.id}.${a.payload!.pick}` }),
    enumerate(state) {
      const p = cs(state).prompt;
      return p?.kind === "case" ? ["a", "b"].map((pick) => ({ type: "castle/case", payload: { id: p.id, pick } })) : [];
    },
    apply(ctx, a) {
      const S = cs(ctx.state), id = a.payload!.id as string, pick = a.payload!.pick as "a" | "b";
      const [name, coin, her, mood] = CASES[id]![pick];
      if (id === "guest_merchant" && pick === "a") S.hero.mana = Math.min(10, S.hero.mana + 5); // a book of spells comes with the perfume
      if (id === "guest_bard" && pick === "a") for (const h of HEROINES) S.her[h].mood = clamp(S.her[h].mood + 4, -100, 100); // an evening of songs warms everyone
      stat(ctx, "cases");
      rememberCase(ctx, id, pick);
      S.prompt = null;
      S.hero.name = clamp(S.hero.name + name, 0, 100);
      S.hero.coin = Math.max(0, S.hero.coin + coin);
      if (coin > 0) S.eco.earned += coin;
      if (her) S.her[her].mood = clamp(S.her[her].mood + mood, -100, 100);
      const lines = [{ key: `case.${id}.${pick}.done` }, ...S.missed];
      S.missed = [];
      for (const l of lines) ctx.log(l.key, l.params);
      S.prompt = { kind: "report", lines };
    },
  });

  api.events.on("game:init", (ctx, e) => {
    const S = cs(ctx.state), setup = (e.payload?.setup ?? {}) as { name?: string; red?: string; contract?: string };
    S.lordName = String(setup.name || "").slice(0, 24);
    S.settings.red = String(setup.red || "").split(",").filter(Boolean);
    // N-1: how he starts - rested, pent up after a long dry spell, or already trained by them
    const start = String((setup as Record<string, unknown>).start || "fresh");
    if (start === "pent") (S.hero.arousal = 60), (S.hero.daysDry = 6), (S.hero.sens.penis = 1.3);
    if (start === "trained") (S.hero.stretch = 4), (S.hero.sens.ass = 1.25), (S.hero.daysDry = 2);
    schedule(ctx, 13 * DAY + 18 * 60, "feast");
    // N-2: a few lines of opening, and the first scene is the signing of the contract
    S.prompt = { kind: "report", lines: [{ key: "intro.1" }, { key: "intro.2" }, { key: `intro.sign.${setup.contract && ["clean", "living", "heel"].includes(setup.contract) ? setup.contract : "living"}` }, { key: "intro.3" }] };
  }, -50);

  // A-6: a feast of the calendar every two weeks - all five at one table
  api.events.on("castle:due:feast", (ctx) => {
    const S = cs(ctx.state);
    schedule(ctx, S.now + 14 * DAY, "feast");
    if (S.hero.asleep || S.hero.task?.away || S.scene || S.hero.bound) return void S.missed.push({ key: "feast.missed" });
    for (const h of HEROINES) (S.her[h].mood = clamp(S.her[h].mood + 10, -100, 100)), (S.her[h].desire = clamp(S.her[h].desire + 15, 0, 100));
    S.hero.arousal += 25;
    S.hero.coin = Math.max(0, S.hero.coin - 30);
    S.hero.name = clamp(S.hero.name + 2, 0, 100);
    S.missed.push({ key: "feast.1" }, { key: "ev.92" });
    for (const h of [...HEROINES].map((x) => [x, ctx.rng.float()] as const).sort((p, q) => p[1] - q[1]).slice(0, 3).map((p) => p[0])) { const v = voice(ctx, h, "feast"); if (v) S.missed.push(v); }
    S.missed.push({ key: "feast.2" });
    S.seenEv[92] = (S.seenEv[92] ?? 0) + 1;
    S.flags.notice = 1;
    // sheet row 119: after the feast, if sharing him is written in, they take him all together - eyes covered, he guesses whose hands
    const present = HEROINES.filter((h) => S.her[h].doing !== "sleep" && S.her[h].awayUntil <= S.now && S.her[h].intent === "none" && !S.side.some((x) => x.who.includes(h)));
    const lead = [...present].sort((a, b) => S.her[b].power - S.her[a].power).find((h) => has(S, h, "two_on_one"));
    if (lead && present.length >= 4 && !S.prompt && !blocked(S, "two_on_one")) {
      startScene(ctx, lead, true, undefined, [{ key: "feast.all_five", params: { name: `name.${lead}` } }]);
      const sc = S.scene!;
      sc.lines = sc.lines.filter((l) => !l.key.startsWith("sc.leaves")); // they all stay - it is for all of them
      for (const h of present) if (h !== lead) (sc.others.push(h), (S.her[h].doing = "withHim"), (ctx.state.where[h] = ctx.state.where[HERO]!));
      sc.act = "g_all_five";
      sc.plan = Math.max(sc.plan, 8);
    }
  });

  // 05.12: guests at the castle every 4-6 days at 15:00, if he is at home and free
  api.events.on("castle:hour", (ctx) => {
    const S = cs(ctx.state), day = Math.floor(S.now / DAY);
    if (hourOf(S.now) !== 15 || day < 2 || day < (S.flags.nextGuest ?? 3)) return;
    if (S.prompt || S.scene || S.hero.task?.away || S.hero.asleep || S.hero.bound) return;
    S.flags.nextGuest = day + ctx.rng.int(4, 6);
    S.prompt = { kind: "case", id: ctx.rng.pick(GUESTS) };
  }, 6, "guests");

  // D-08, V-1, V-2: every other morning Veda comes to look him over, and her visit always ends in something worth it
  api.events.on("castle:hour", (ctx) => {
    const S = cs(ctx.state), h = S.her.veda;
    if (hourOf(S.now) !== 8 || Math.floor(S.now / DAY) % 2 !== 0 || h.intent !== "none" || S.hero.asleep || S.scene || S.hero.bound || S.side.some((x) => x.who.includes("veda"))) return;
    h.intent = "coming";
    h.doing = "coming";
    h.desire = Math.max(h.desire, 60);
    S.flags.checkup = 1;
    schedule(ctx, S.now + 10, "approach", "veda");
  }, 5, "veda_check");
}
