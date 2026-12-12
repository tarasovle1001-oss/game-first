// The scene mode (B-1..B-29). She leads by default and he acts on top of that (B-4); every beat costs minutes (T-6) and the world goes on meanwhile (B-23);
// every change of act is checked against the contract (B-17); there is exactly one resolution (B-6) and then an "after" that can turn into another round (B-15, B-19).
import { CUM_FIN } from "../content/cumloc";
import { BASIC_CLAUSES } from "./contract";
import type { Action, Ctx, ModApi } from "@tc/core";
import { advance } from "../clock";
import { actDef, ACTS, clauseOf, FINISH, LENGTH, TASTE, type ActDef } from "../content/acts";
import { HEROINE_DEFS } from "../content/heroines";
import { PUBLIC_ROOMS, privateFor } from "../content/rooms";
import { clamp, cs, HERO, HEROINES, setMoment, STRETCH_CM, type CastleState, type HeroineId, type Line, type SceneState, rival, cmStr } from "../state";
import { has, nextWish, permitOK, ruleHolder, slip } from "./contract";
import { clauseDef } from "../content/clauses";
import { blocked } from "./meta";
import { drink, dryLocked, fx, keyHolder, sens as sensOf, toyMax } from "./alchemy";
import { cancel, schedule } from "../clock";
import { first as firstTime } from "./duties";
import { evLine, pickEvent } from "./events";
import { orgasm, reactLine } from "./hero";
import { BED_ROOMS, BEDS, thought, vary, voice } from "./voice";
import { addrTier, harshTalk } from "./address";
import { inHours, SCRIPTS } from "./scripts";
import { stat, yesterday } from "./life";
import { ru as castleRu } from "../locale/ru";
import { report, whenFree } from "./heroines";
import { BACK_POSE, fitsAct, HAND_ACTS, MOUTH_ACTS } from "./fit";
import { hasPic, picVariant } from "../view";
import { CLOTHED_SCENES } from "../content/dress";
import { SHEET_ID } from "../content/acts";

const EDGE = 85;
/** castle-123 (playtest 120 #5): her face is at his hips or his under her - no "you kiss her" */
const FAR_FACE = new Set(["titfuck", "facesit", "oral_her", "rimming_her", "worship", "foot_worship", "feet", "lazy_hump", "kneel_serve", "giant_play", "massage_her", "massage_hump", "thigh_ride", "stretch_course", "prostate_stroke", "fingers_in", "toy_in", "pegging"]);
const START_RX = /берёт тебя (в руку|обеими|в рот|губами|в ладон)|опускается на колени|садится на тебя|ой, а он|впервые|для начала|сначала только|обеими ладошками/i;
/** 07.12 (#72): who gives orders when two of them are on him: the lady, the housekeeper, the healer, the captain, the maid. */
const RANK: HeroineId[] = ["isolde", "marta", "veda", "ingrid", "lissa"];
/** 07.12 (#26): acts where she is inside him - her word on how much he takes now fits these. */
const INSIDE_ACTS = new Set(["fingers_in", "toy_in", "pegging", "fisting", "prostate_stroke", "dildo_him_stroke", "milking_couch", "cage_milk", "stretch_course", "futa_top", "g_bj_finger", "g_facesit_toy", "g_peg_bj", "g_three", "g_exam_assist", "g_tied_two"]);
const name = (who: HeroineId) => ({ name: `name.${who}` });

/** May this act be done right now, apart from the contract: he is hard enough, stretched enough, not locked away. */
const EDGE_ACTS: Record<string, number> = { edging: 55, g_edge_turns: 55, precum_collect: 60, tease_denial: 35 };
function usable(S: CastleState, sc: SceneState, a: ActDef): boolean {
  if (blocked(S, clauseOf(a))) return false; // the player's red lines
  if (a.cond === "never") return false;
  if (a.cond === "council" && !S.flags.councilScene) return false; // only while the council sits over him
  if (a.id === "g_all_five" && sc.others.length < 3) return false; // sheet row 119: only when (nearly) all of them are there
  if (a.only && a.only !== sc.who) return false;
  if (a.group && !sc.others.length) return false;
  if (a.room && sc.room !== a.room) return false;
  if (a.futa && !fx(S, `futa_${sc.who}`)) return false;
  if (a.cond === "cage" && !ruleHolder(S, "cage")) return false;
  if (a.cond === "soft" && sc.soft <= 0 && !fx(S, "limp")) return false; // castle-136: the potion of limpness - soft all day
  if (a.cond === "passage" && sc.room !== "gallery" && sc.room !== "stairs") return false;
  if (a.hard && sc.soft > 0) return false;
  // castle-146 (night scenarios: under the limpness potion she kept edging him and he humped her fist): limp all day - on the front only her play with the soft one (stroke, mouth, trying to put it in), then his behind or her own pleasure
  if (fx(S, "limp") && a.zone === "penis" && a.id !== "soft_play") return false;
  if ((a.id === "giant_play") !== fx(S, `giant_${sc.who}`)) return false; // a giantess does nothing else, and nobody else does this
  if (a.id === "massage_hump" && !(sc.seen ?? []).includes("act:massage_her")) return false; // 09.12 night: only after he oiled her back
  // 06.12 (Alexey: "lines about the near orgasm and the next wave at arousal 20 - these must go together"): the acts about the edge only when he is near it
  if (EDGE_ACTS[a.id] !== undefined && S.hero.arousal < EDGE_ACTS[a.id]!) return false;
  if (a.id === "stretch_course" && S.hero.stretch >= Math.min(toyMax(S), STRETCH_CM.length - 1)) return false; // 07.12 (#68): no "next size" when there is none
  if (a.stretch !== undefined && S.hero.stretch < (a.id === "fisting" && sc.who !== "lissa" ? a.stretch : a.stretch - (a.id === "fisting" ? 1 : 0))) return false;
  const cage = ruleHolder(S, "cage");
  if (cage && a.zone === "penis" && a.cond !== "cage" && a.id !== "feet") return false;
  // castle-121 (playtest 120 #9 #39): frozen or tied he touches nobody - nothing where his hands or hips do the work
  if ((sc.frozen || sc.bound || S.hero.bound) && ["mutual_touching", "fingering", "him_touch", "massage_her", "breast_play", "sex", "anal_her", "sixty_nine", "thigh_ride", "fist_hump", "massage_hump", "lazy_hump"].includes(a.id)) return false; // castle-129 (#10 #12 "why does he hump her thighs if he is frozen"): where his hips move, too // in the cage only what is meant for the cage reaches him
  // castle-140 (playtest 139 #30 "he cannot do her with his mouth - he is frozen"): frozen he cannot move his mouth, his hands, kneel or stroke himself
  if (sc.frozen && FROZEN_NO.has(a.id)) return false;
  if (a.id === "striptease" && sc.undressed && sc.act !== "striptease") return false; // castle-152 (night run: naked for twenty minutes - then "last of all the shift falls"): a striptease only while she still has something on
  // castle-140 (#16 #20 "they were naked already - and now she climbs on him in her dress again"): once they are undressed, the acts done in clothes are over
  if ((sc.undressed || sc.undressedNext) && DRESSED_ACTS.has(a.id)) return false;
  return true;
}
const FROZEN_NO = new Set(["oral_her", "facesit", "worship", "rimming_her", "foot_worship", "kneel_serve", "stroke_for_her"]);
/** castle-140: acts done with the clothes still on - after the first real act (or in a second round) they are not taken up again */
export const DRESSED_ACTS = new Set(["lap_sit", "grinding", "corridor_pin", "lazy_hump"]); // castle-161: lazy_hump is drawn dressed only
const STILL_DRESSED = new Set(["kiss", "talk", "lap_sit", "grinding", "corridor_pin", "flash", "kneel_serve"]);
/** castle-140 (#33 #23 #24): "only from behind" because of Isolde's seal on the zone, not because of the contract */
const zoneSeal = (S: CastleState) => fx(S, "seal_zone") && !ruleHolder(S, "anal_only");
/** castle-140 (#22 "I came in her mouth despite the seal, just pressing 'next'"): what Isolde's seals hold back, whoever leads */
export const sealHolds = (S: CastleState, who: HeroineId, act: string): boolean => (fx(S, "seal") && who !== "isolde") || (fx(S, "seal_zone") && (act === "talk" || actDef(act).zone !== "ass"));

/** Acts meant to happen before people - they do not move the scene. */
const _hr = (S: CastleState) => Math.floor((S.now % 1440) / 60);
const PUBLIC_OK = new Set(["g_council_under", "under_table", "g_under_table_two", "serve_table", "flash"]);
/** 07.12 night: "ни дня", "1 день", "3 дня", "5 дней" */
const dryStr = (n: number): string => (n <= 0 ? "ни дня" : `${n} ${n % 10 === 1 && n % 100 !== 11 ? "день" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? "дня" : "дней"}`);
/** 07.12 night: "Veda takes you to Veda's infirmary" -> "to her infirmary" */
const HOME: Record<HeroineId, string> = { marta: "storeroom", ingrid: "guardroom", lissa: "servants", isolde: "isolde_rooms", veda: "infirmary" };
const OWN_ROOM: Record<string, HeroineId> = { infirmary: "veda", laboratory: "veda", storeroom: "marta", isolde_rooms: "isolde", salon: "isolde", guardroom: "ingrid", servants: "lissa" };
const HEAT_ACTS = ["vaginal", "sex", "oral_him", "hands", "deepthroat", "titfuck", "sixty_nine", "grinding", "thigh_ride"];
/** 08.12: how readily she "breaks loose" when her desire peaks - by character */
const HEAT: Record<HeroineId, number> = { ingrid: 0.5, veda: 0.35, lissa: 0.35, marta: 0.15, isolde: 0.1 };
const TAKEN_OK: Record<HeroineId, number> = { ingrid: 0.9, veda: 0.9, lissa: 0.85, marta: 0.8, isolde: 0.8 };
/** 08.12 evening: the scenario he asked for (set by castle/visit just before startScene). */
let forceScript: string | null = null;
export const askScript = (id: string) => void (forceScript = id);
export function startScene(ctx: Ctx, who: HeroineId, willing: boolean, first?: string, lines: Line[] = [], mode?: "taken" | "reward", watch?: "sleep"): void {
  const forced = forceScript; forceScript = null;
  const S = cs(ctx.state), len = LENGTH[who];
  const opened = lines.length > 0; // castle-125 (#82): the caller already said how it began (a talk turned into a kiss, her look, a game) - no second opening
  // castle-121 (#7 #27 #44): what happened before the scene is told before it, not after it with an earlier hour
  if (S.missed.length) { const before = [...S.missed].sort((a, b) => (a.at ?? S.now) - (b.at ?? S.now)).map((l) => ({ key: l.key, ...(l.params ? { params: l.params } : {}) })); S.missed = []; lines = [...before, ...lines]; }
  if (S.hero.arousal > 97) S.hero.arousal = 97; // 06.12: morning dream bumps between hourly checks left him at 121 when a scene began
  if (S.promised === who) (S.promised = null), lines.push({ key: "promise.kept", params: { name: `name.${who}` } }), (S.her[who].favor = clamp(S.her[who].favor + 4, -100, 100)); // C-4
  const pairMates = S.side.filter((x) => x.who.includes(who)).flatMap((x) => x.who); // castle-125: her partner of a side scene may join him with her
  // whatever she was doing without him ends here
  for (const sd of S.side.filter((x) => x.who.includes(who))) {
    cancel(ctx, (type, w) => type === "side:end" && w === sd.who[0]);
    for (const h of sd.who) if (h !== who) S.her[h].doing = "rest";
  }
  S.side = S.side.filter((x) => !x.who.includes(who));
  S.flags.inScene = 1;
  // 07.12 (#40 "Lissa and Lissa"): she was on her way to him when the scene began some other way - her visit is this scene, not a second knock on the door
  cancel(ctx, (type, w) => type === "approach" && w === who);
  S.her[who].intent = "none";
  S.her[who].doing = "withHim";
  // 05.12: not in front of people - in a public room (or with another of them looking on) she takes him somewhere quiet first. The public acts stay where they are.
  const here = ctx.state.where[HERO]!, watched = HEROINES.some((h) => h !== who && ctx.state.where[h] === here && S.her[h].doing !== "sleep");
  // 06.12 night: an idea that happens right where they are ("in the passage you catch her by the waist") is not taken elsewhere
  const stay = !!S.flags.stayHere;
  delete S.flags.stayHere;
  if (!stay && !S.hero.bound && !PUBLIC_OK.has(first ?? "") && !S.flags.councilScene && (PUBLIC_ROOMS.has(here) || watched)) {
    const to = privateFor(S.eco.chambers, who);
    if (to !== here) (ctx.state.where[HERO] = to), lines.push({ key: vary(ctx, "sc.moved"), params: { name: `name.${who}`, room: `room.${to}`, roomTo: OWN_ROOM[to] === who ? `room.${to}.own` : `room.${to}.to`, roomHer: OWN_ROOM[to] === who ? `room.${to}.her` : `room.${to}.to` } });
  }
  ctx.state.where[who] = ctx.state.where[HERO]!;
  // castle-125 (#76 #80): whoever else is in the room does not stay on the map through the scene - she slips out (or the scene would be for three)
  for (const o of HEROINES) if (o !== who && !pairMates.includes(o) && !S.flags.councilScene && ctx.state.where[o] === ctx.state.where[HERO] && S.her[o].doing !== "sleep" && !S.side.some((x) => x.who.includes(o))) {
    const home = HOME[o] !== ctx.state.where[HERO] ? HOME[o] : "gallery";
    ctx.state.where[o] = home; if (S.her[o].doing === "withHim" || S.her[o].doing === "coming") S.her[o].doing = "rest";
    lines.push({ key: vary(ctx, "sc.leaves.1"), params: { name: `name.${o}`, other: `name.${who}` } });
  }
  S.scene = { who, others: [], room: ctx.state.where[HERO]!, wanted: null, gag: false, forceMore: false, phase: "acts", act: fx(S, `giant_${who}`) ? "giant_play" : first ?? "kiss", lead: "her", pace: 0, her: clamp(S.her[who].desire / 3, 0, 40), herCame: 0, beats: 0, plan: ctx.rng.int(len.beats[0], len.beats[1]), waves: 0, round: 1, soft: 0, bound: false, willing, started: S.now, offered: false, end: null, more: false, note: false, lines: [...lines, ...(opened ? [] : [{ key: ctx.rng.pick([`sc.enter.${who}`, `sc.enter.${who}.2`, `sc.enter.${who}.3`]) }])] };
  if (S.flags.bedStart) { S.scene.bed = true; delete S.flags.bedStart; }
  if (S.flags.nakedStart) { S.scene.undressed = true; S.flags.foreAt = S.now; delete S.flags.nakedStart; } // castle-161 (#101): he is naked already - no "through the trousers" // castle-157: started in his bed (woken at night or in the morning)
  const sc = S.scene;
  firstTime(ctx, mode ? "scene_his" : "scene"); // 08.12 night: taken by him - "she leads" would be a wrong hint
  // 08.12 (Alexey 02:40, "unbreakable scenarios"): now and then she comes for one particular thing - about once in five days, when the hour fits
  if (!watch && !mode && willing && !first && !S.flags.councilScene && !PUBLIC_ROOMS.has(ctx.state.where[HERO]!) && !S.flags[`punish_${who}`] && !(who === "isolde" && S.flags.isolde_jealous) && !(who === "ingrid" && S.flags.ingridDebt && _hr(S) >= 18) && !(who === "marta" && S.flags.marta_break)) {
    const day = Math.floor(S.now / 1440), hr = Math.floor((S.now % 1440) / 60);
    // a scenario that ends with him coming does not start when something else would not let him (Isolde's seal, the belt, the dry potion, a term)
    const noCome = !!ruleHolder(S, "cage") || (fx(S, "seal") && who !== "isolde") || dryLocked(S) || (!!S.contract.term && S.contract.term.until > S.now && S.contract.breatherUntil <= S.now);
    const ok = forced ? SCRIPTS.filter((x) => x.id === forced && !(noCome && ["full", "collect", "maybe"].includes(x.end))) : SCRIPTS.filter((x) => !x.onlyAsk && !(noCome && ["full", "collect", "maybe"].includes(x.end)) && x.who === who && inHours(hr, x.hours) && day - (S.flags[`script_${x.id}`] ?? -99) >= 5 && x.steps.every((id) => usable(S, sc, actDef(id)) && (actDef(id).free || has(S, who, clauseOf(actDef(id))))));
    if (ok.length && (forced || ctx.rng.chance(0.4))) {
      const x = ctx.rng.pick(ok);
      S.flags[`script_${x.id}`] = day;
      (sc.script = x.id), (sc.step = 0), (sc.act = x.steps[0]!), (sc.plan = Math.max(sc.plan, x.steps.length * 2 + 2));
      S.hero.arousal = Math.min(S.hero.arousal, 70); // 08.12 night: she begins from the start - no going over on the first touch
      sc.lines = sc.lines.filter((l) => !l.key.startsWith("sc.enter.")); // her opening is the scenario's own
      sc.lines.push({ key: vary(ctx, `script.${x.id}.start.1`), params: name(who) });
      return;
    }
  }
  // 08.12 (Alexey: "do they ever just jump him and fuck properly when aroused, and let him finish?"): at the peak of her desire she breaks loose - by character
  if (!watch && !mode && willing && !first && (S.her[who].desire >= 88 || (globalThis as { __castleForce?: string }).__castleForce === "heat") && !S.flags[`punish_${who}`] && !(who === "isolde" && S.flags.isolde_jealous) && !(who === "ingrid" && S.flags.ingridDebt && _hr(S) >= 18) && !(who === "marta" && S.flags.marta_break) && ctx.rng.chance(HEAT[who])) {
    sc.heat = true;
    // castle-121 (#36 #63): her hunger is the opening - no second "she sits down beside you"; in her own room (he came to her) no "I came to you"
    sc.lines = sc.lines.filter((l) => !l.key.startsWith("sc.enter."));
    const own = OWN_ROOM[ctx.state.where[HERO]!] === who, heats = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `heat.${who}.${n}`).filter((k) => k in castleRu && (!own || !/пришл|входит|заходит|вламыва|без стука|к тебе/i.test(castleRu[k]!)));
    sc.lines.push({ key: heats.length ? ctx.rng.pick(heats) : vary(ctx, `heat.${who}.1`), params: name(who) });
    return void pickAct(ctx, true); // no journal, no vial, no spell, no ropes: she came for him
  }
  // 07.12 (A2 "she woke me in the night - one line of the report; I want the scene, even without a choice"): he lies half asleep and watches
  if (watch) {
    sc.watch = watch;
    sc.lines = sc.lines.filter((l) => !l.key.startsWith("sc.enter."));
    if (has(S, who, "bind") && ctx.rng.chance(who === "veda" ? 0.5 : 0.25)) (sc.bound = true), sc.lines.push({ key: vary(ctx, "wake.bound.1"), params: name(who) });
    if (first && usable(S, sc, actDef(first)) && (actDef(first).free || has(S, who, clauseOf(actDef(first))))) sc.act = first;
    else pickAct(ctx, true);
    return;
  }
  // 07.12 (A4 "took her by the contract - and she says 'Freeze' and leads femdom"; A1 "spent my reward - and she led"): his scene is his from the first beat
  if (mode) {
    sc.mode = mode;
    sc.lead = "him";
    sc.lines = [...sc.lines.filter((l) => !l.key.startsWith("sc.enter.")), { key: vary(ctx, `${mode}.enter.${who}.1`), params: name(who) }]; // her own way of giving herself to him, not her "lie down, relax"
    sc.ledSaid = true;
    // castle-143 (playtest 142 #78 "she just would not let me finish - and now I take her myself: a word on it"): taken right after she left him on the edge
    if (mode === "taken" && (S.flags[`deniedAt_${who}`] ?? -1e9) > S.now - 90) sc.lines.push({ key: vary(ctx, `taken.after_deny.${who}.1`), params: name(who) });
    if (mode === "reward" && ruleHolder(S, "cage") && keyHolder(S) === who) (S.effects.unlocked = S.now + 120), sc.lines.push({ key: "reward.unlock", params: name(who) });
    const pick = first && usable(S, sc, actDef(first)) && has(S, who, clauseOf(actDef(first))) ? first : ["sex", "oral_him", "hands", "kiss"].find((id) => (actDef(id).free || has(S, who, clauseOf(actDef(id)))) && usable(S, sc, actDef(id))) ?? "kiss";
    sc.act = pick;
    sc.hisAct = pick;
    return;
  }
  if (who === "veda" && S.flags.checkup === 1) {
    // V-1: the examination - her journal first, then the thing itself
    S.flags.checkup = 0;
    S.flags.vedaExams = (S.flags.vedaExams ?? 0) + 1;
    // L-5: Veda's hidden side - her journal on him is thick enough that she knows his body better than he does
    if (S.flags.vedaExams >= 6 && S.firsts.veda_knows === undefined) (S.firsts.veda_knows = S.now), (S.hero.sens.penis = clamp(S.hero.sens.penis + 0.15, 0.2, 3)), sc.lines.push({ key: "hidden.veda" });
    else sc.lines.push({ key: vary(ctx, "veda.checkup"), params: { days: S.hero.daysDry, dry: dryStr(S.hero.daysDry), cm: cmStr(STRETCH_CM[S.hero.stretch]!) } }); // 07.12 (#54): her journal once, not twice in a row
    if (!first && has(S, who, "fingers_in") && usable(S, sc, actDef("fingers_in"))) first = "fingers_in";
    if (first) sc.act = first;
  }
  // H-07, M-1: Veda likes to begin with a vial
  if (who === "veda" && has(S, who, "dose") && !sc.lines.some((l) => l.key.startsWith("veda.checkup") || l.key === "hidden.veda") && ctx.rng.chance(0.35)) {
    // 07.12 (#55 "she mostly gives me heat-grass"): six brews, never the one she gave last time
    const pool = ["heat", "pliant", "full_cup", "keen_back", "keen_front", "second_wave"].filter((p) => p !== ["", "heat", "pliant", "full_cup", "keen_back", "keen_front", "second_wave"][S.flags.vedaDose ?? 0] && !fx(S, p));
    const id = ctx.rng.pick(pool.length ? pool : ["pliant"]);
    S.flags.vedaDose = ["", "heat", "pliant", "full_cup", "keen_back", "keen_front", "second_wave"].indexOf(id);
    drink(ctx, id);
    // 09.12 night (pack_new potion_feed_kiss): half the time she gives it to him mouth to mouth - and the first moments show it
    const kiss = ctx.rng.chance(0.5);
    sc.lines.push({ key: kiss ? "potion.veda.dose_kiss" : "potion.veda.dose", params: { potion: `potion.${id}` } });
    if (kiss) sc.openPic = "potion_feed_kiss";
  }
  // castle-127 (#104 "potions were hardly used"): whoever has "dose" written may begin with a vial too - her own kind of brew
  else if (who !== "veda" && !sc.watch && (has(S, who, "dose") ? ctx.rng.chance(0.25) : S.her[who].power >= 40 && ctx.rng.chance(0.08))) { // a strong one brings a vial even unwritten
    const OWN: Record<HeroineId, string[]> = { marta: ["dry_lock", "numb_front", "pliant"], ingrid: ["hair_trigger", "keen_back", "heat"], lissa: ["heat", "keen_front", "hair_trigger"], isolde: ["dry_lock", "numb_front", "keen_front"], veda: [] };
    const id = ctx.rng.pick(OWN[who].filter((p) => !fx(S, p)).concat(["heat"]));
    drink(ctx, id);
    sc.lines.push({ key: vary(ctx, "potion.given.1"), params: { ...name(who), potion: `potion.${id}` } });
  }
  // castle-128 (playtest 125 #92 "the coming-on itself has no scene"): before the first act - kisses, hands, her on his lap; its own frame for the first moments
  if (!watch && !mode && !sc.openPic && !sc.bound && S.now - (S.flags.foreAt ?? -1e9) > 20 && ctx.rng.chance(opened ? 0.35 : 0.55)) { // castle-129: not twice - when her move was already shown at the door
    // castle-142 (#61 "in the bath she pins me to the wall 'right in the passage'"): the opening fits the place - pinned to a wall only in a passage, in the bath its own
    const room0 = ctx.state.where[HERO]!, inBath = room0 === "bath";
    const FORE = (inBath ? ["bath_kiss", "bath_undress"] : ["kissing", "corridor_pin", "bulge_palm"]).filter((k) => hasPic(who, k) && `sc.fore.${k}.1` in castleRu && (k !== "corridor_pin" || room0 === "gallery" || room0 === "stairs"));
    const hr0 = Math.floor((S.now % 1440) / 60), nightBed = room0 === "bedchamber" && (hr0 >= 22 || hr0 < 6 || S.hero.asleep); // castle-151 (night run: woken in his bed - "her hand squeezes you through the trousers"): no dressed openers at night in his bed
    if (FORE.length && !nightBed && !["lazy_hump", "fist_hump", "worship", "feet", "kneel_serve", "serve_table", "under_table", "g_under_table_two", "g_council_under", "exam", "bedrest"].includes(sc.act)) { const k = ctx.rng.pick(FORE); /* castle-149 (night run: "you rub against her shoe under the table" - then "she kisses you and palms the bulge"): no face-to-face opener when the scene starts at her feet */ sc.openPic = k; sc.lines.push({ key: vary(ctx, `sc.fore.${k}.1`), params: name(who) }); S.hero.arousal = Math.min(97, S.hero.arousal + 8); }
  }
  // M-7: "freeze" - Lissa's and Isolde's spell: the whole scene he cannot move; K-17: or plain rope, where it is written in
  const force = (globalThis as { __castleForce?: string }).__castleForce; // castle-147: test-only (test/scen.ts) - force a scene state; never set in the game
  if (force === "two" && !sc.others.length) { const m = HEROINES.find((h) => h !== who && S.her[h].doing !== "sleep" && S.her[h].awayUntil <= S.now && !S.side.some((x) => x.who.includes(h))); if (m) sc.others.push(m), (S.her[m].doing = "withHim"), (ctx.state.where[m] = ctx.state.where[HERO]!); }
  if (force === "frozen" || force === "bound") sc.bound = true, sc.frozen = force === "frozen", sc.lines.push({ key: force === "frozen" ? "spell.freeze" : "sc.bind", params: name(who) });
  else if (who === "lissa" && ctx.rng.chance(0.2)) (sc.bound = true), (sc.frozen = true), sc.lines.push({ key: "spell.freeze", params: name(who) }); // 07.12 (A2): frozen - he only watches
  else if (who === "isolde" && ctx.rng.chance(0.2)) (sc.bound = true), sc.lines.push({ key: "spell.bonds", params: name(who) });
  else if (who === "lissa" && !fx(S, "keen_front") && ctx.rng.chance(0.15)) (S.effects.keen_front = S.now + 120), sc.lines.push({ key: "spell.sense", params: name(who) }); // castle-127: every touch twice as sharp for two hours // row 30: held without ropes, anywhere
  else if (has(S, who, "bind") && ctx.rng.chance(S.eco.chambers.includes("quiet") ? 0.5 : 0.25)) {
    sc.bound = true;
    sc.gag = has(S, who, "gag") && ctx.rng.chance(0.5); // sheet row 46: with a gag he cannot say a word
    sc.lines.push({ key: sc.gag ? "sc.bind.gag" : "sc.bind", params: name(who) });
  }
  if (sc.bound && sc.openPic && ["lap_sit", "bulge_palm"].includes(sc.openPic)) { const k = sc.openPic; sc.openPic = undefined; sc.lines = sc.lines.filter((l) => !l.key.startsWith(`sc.fore.${k}`)); } // castle-128: hands that are bound do not roam
  // sheet rows 62-63: with the clause she may change bodies for the evening as she likes
  if (has(S, who, "futa") && !fx(S, `futa_${who}`) && ctx.rng.chance(0.2)) (S.effects[`futa_${who}`] = S.now + 6 * 60), sc.lines.push({ key: "sc.futa", params: name(who) });
  if (has(S, who, "size") && ctx.rng.chance(0.15)) {
    const up = S.hero.size < 2 && ctx.rng.chance(0.4);
    S.hero.size = clamp(S.hero.size + (up ? 1 : -1), 0, 2);
    sc.lines.push({ key: up ? "sc.size.up" : "sc.size.down", params: name(who) });
  }
  // an idea from the sheet as the way her visit begins
  const checked = sc.lines.some((l) => l.key.startsWith("veda.checkup")); // 06.12 night: after her journal, not a second "she opens the journal"
  const ev = !first && !checked && !(who === "isolde" && S.flags.isolde_jealous) && !(who === "ingrid" && S.flags.ingridDebt && _hr(S) >= 18) && !S.flags[`punish_${who}`] && ctx.rng.chance(0.6) ? pickEvent(ctx, "opener", who) : null;
  // 06.12 (Alexey: "how did she stroke him if it was not in the contract?"): an opener that shows an act is told only when that act is allowed to her
  if (ev && (!ev.act || (usable(S, sc, actDef(ev.act)) && (actDef(ev.act).free || has(S, who, clauseOf(actDef(ev.act))))))) {
    if (ev.act) sc.lines = sc.lines.filter((l) => !l.key.startsWith("sc.enter.")); // castle-121 (#36): her opening idea is the opening
    sc.lines.push(evLine(ev, who));
    if (ev.bound) sc.bound = true;
    if (ev.act) first = ev.act;
    if (first) sc.act = first;
  }
  // H-18, L-5: the hidden sides of Marta (she breaks first) and Isolde (real jealousy) - once each, as a first time
  if (who === "marta" && S.flags.marta_break) {
    delete S.flags.marta_break;
    S.firsts.marta_breaks = S.now;
    sc.lead = "him";
    S.her.marta.mood = clamp(S.her.marta.mood + 15, -100, 100);
    sc.lines.push({ key: "hidden.marta" });
  }
  if (who === "isolde" && S.flags.isolde_jealous) {
    delete S.flags.isolde_jealous;
    S.firsts.isolde_jealous = S.now;
    S.effects.seal = S.now + 1440; // for a day he can finish only with her
    sc.lines.unshift({ key: "hidden.isolde.seal" }); // 06.12 night: her jealous words were said at the door; here only the seal
    const w = ["worship", "facesit", "oral_her"].find((id) => has(S, who, clauseOf(actDef(id))) && usable(S, sc, actDef(id)));
    if (w) (first = w), (sc.act = w);
  }
  // 07.12 (#76): Ingrid comes to collect what the loser of the fight owes her
  // castle-161 (#87 "she said 'in the evening' and paid herself at noon in the yard"): the debt is collected when she said - from six in the evening, out of sight
  if (who === "ingrid" && S.flags.ingridDebt && _hr(S) >= 18 && !PUBLIC_ROOMS.has(sc.room)) {
    delete S.flags.ingridDebt;
    const f = ["facesit", "thigh_ride", "oral_him"].find((id) => has(S, who, clauseOf(actDef(id))) && usable(S, sc, actDef(id)));
    if (f) (first = f), (sc.act = f), sc.lines.push({ key: vary(ctx, "debt.ingrid.1"), params: name(who) });
  }
  // sheet row 40: she came to punish him for a slip - she starts with what puts him in his place, and he will not finish today
  if (S.flags[`punish_${who}`]) {
    delete S.flags[`punish_${who}`];
    S.flags.punishing = 1;
    const pun = ["spank", "tease_denial", "stroke_for_her", "chastity", "edging", "kneel_serve"].filter((id) => usable(S, sc, actDef(id)) && has(S, who, clauseOf(actDef(id))));
    if (pun.length) (first = ctx.rng.pick(pun)), (sc.act = first);
    sc.lines.push({ key: `punish.start.${pun.length ? "act" : "words"}`, params: name(who) });
  }
  if (!first) pickAct(ctx, true);
  // castle-130 (Alexey 10.12: "they had only begun - and he came at once"): he came to her already on the brim - the first real touch may be the last
  if (S.hero.arousal >= 90 && !ruleHolder(S, "cage") && !sealHolds(S, who, sc.act) && !dryLocked(S) && !sc.watch && sc.act !== "talk" && actDef(sc.act).zone === "penis" && ctx.rng.chance(Math.min(0.6, 0.25 + S.hero.daysDry * 0.05))) sc.earlyStart = true;
  // castle-129 (playtest 128 #2, #6, #11 "it says oil massage / oral / ledger, the picture shows her on his lap"): the foreplay is its own moment -
  // its line and its picture first; what the act begins with waits for the next click
  if (sc.openPic && FORE_KEYS.has(sc.openPic)) {
    const i = sc.lines.findIndex((l) => l.key.startsWith(`sc.fore.${sc.openPic}`));
    if (i >= 0 && i < sc.lines.length - 1) (sc.held = sc.lines.slice(i + 1)), (sc.lines = sc.lines.slice(0, i + 1));
  }
}
export const NEVER_ASK = new Set(["feet"]); // castle-140: spanking is fine (Alexey 11.12 21:48); feet only by his hand
const STAY: Record<HeroineId, number> = { marta: 0.35, ingrid: 0.45, lissa: 0.8, isolde: 0.25, veda: 0.75 }; // castle-129: who stays the night after
const FORE_KEYS = new Set(["kissing", "lap_sit", "corridor_pin", "bulge_palm", "bath_kiss", "bath_undress"]);

/** 06.12: acts that are a moment, not a pastime (a striptease does not go on for fifty minutes). */
const SHORT = new Set(["striptease", "kiss", "flash", "lap_sit", "corridor_pin", "him_touch", "kneel_serve", "foot_worship"]);
const actLimit = (id: string) => (SHORT.has(id) ? 2 : 4);

/** B-22: she picks the next act by her taste; a bad mood pulls towards what puts him in his place (S-5). */
/** castle-143 (playtest 142 #80 "he is asleep - strange remarks"): lines that need him awake - her eyes on his, her orders, his answers */
const HER_LEAD_RX = /поправляет тебя|в её ритме|её ритм|задаёт ритм|как маятник|не торопитесь|по счёту|не даёт тебе|разрешает|позволяет тебе|командует|велит|приказывает|ведёт тебя|она ведёт|под её/i;
const HEAT_NO_RX = /никуда не торопится|не торопится|тянется, как мёд|хихика|хохоч|смеётся|смеяться|показывает тебе язык|болтает|считает вслух|лениво|не спеша|неторопливо|дразнит/i;
const DRESSED_RX = /под юбк|задирает юбк|задирая юбк|через ткань|через штаны|сквозь ткань|сквозь штаны|через платье|расшнуровыва|стаскивает с тебя рубашку|одёргивает юбку/i;
const FROZEN_RX = /сжимаешь|хватаешь|притягиваешь|тянешься|ты двигаешь|подаёшься|выгибаешься|обнимаешь|ёрзаешь|вцепляешься|сжимаешь кулаки|дёргаешься|ты толкаешься|бёдрами навстречу/i;
const AWAKE_RX = /смотр|взгляд|глаза|командует|приказ|смена позиции|не дёргайся|не шевелись|держись|кусает тебя за губу|мочку|пленн|ты отвечаешь|ты пытаешься|ты стискиваешь|ты сжимаешь|ты двигаешься|ты толкаешься|просишь|спрашивает|скажи|\?\"|"[^"]*(\?|лорд|(?<![а-яё])(ты|тебе|тебя|вы|вас|вам)(?![а-яё]))[^"]*"/i; // castle-161 (#94 "why does she talk to him, he is asleep"): no words spoken to him
/** castle-145: what he cannot see through a hole in the wall */
const HIDDEN_RX = /смотр|взгляд|глаз|садится|сидит|лицо|лице|улыба|ухмыл|конторк|отстраня|кивает|губ|подмигива|краснеет|прикусывает/i;
/** castle-146: the variants drawn standing - lines of lying down and "you on top" do not fit them */
const STANDING = new Set(["wall_pin_her", "stand_carry", "window_doggy", "counter_sex", "table_sex", "library_shelf_pin", "stairs_ride", "standing_cunni", "desk_sex_her", "corridor_pin"]);
/** castle-149 (night run: "she gives herself right against the wall" - then "you are on top, she wraps her legs around you"): a scene opened standing in a passage stays standing for its first act */
const standOpen = (sc: SceneState): boolean => !!sc.openPic && STANDING.has(sc.openPic) && (sc.seen ?? []).filter((x) => x.startsWith("act:")).length <= 1;
const LYING_RX = /разводит колени|ложится на спину|откидывается на спину|лёжа на спине|ты сверху|на спину|в постель|постел|подушк|лёжа|ложится|опрокидыва|обнимает тебя ногами|перевора/i;
const AWAKE_ONLY = /^(stretch_course|stretch_[123]|milking_couch|cage_milk|striptease|masturbate_show|flash|lap_sit|mutual_touching|him_touch|fist_hump|lazy_hump|exam|serve|kneel|worship|foot_|feet|massage_her|rimming_her|beg|boot|stroke_for_her|masturbate|self_|talk$|chess|spank_her)/;
function pickAct(ctx: Ctx, quiet = false): void {
  const S = cs(ctx.state), sc = S.scene!, who = sc.who, h = S.her[who];
  sc.herPick = true; // 06.12 night: she chose the next act - the turn gets her word
  // with a second heroine in the room the acts for two come first; an act of her potion-grown body is a rare treat she will not miss
  const tone = 1 + 0.4 * (S.settings.tone ?? 0); // the player's "softer - stricter": femdom acts weigh more or less
  const weight = (a: ActDef) => (a.stretch !== undefined && S.hero.stretch < toyMax(S) ? 2.5 : 1) /* castle-127 (#93 "almost nobody stretches him") */ * ((sc.soft > 0 || fx(S, "limp")) && a.id === "soft_play" ? (fx(S, "limp") ? 12 : 4) : 1) /* castle-121 (#42): soft after he came - her play with the soft one first */ * (a.femdom ? tone : 1) * (a.group ? 3 : a.futa ? 6 : a.only ? TASTE[who][a.id] ?? 3 : TASTE[who][a.id] ?? 0.3) * (h.mood < -8 && a.femdom ? 2.5 : 1) * (a.id === sc.act ? (SHORT.has(a.id) ? 0 : 0.4) : 1) * (SHORT.has(a.id) && sc.seen?.includes(`act:${a.id}`) ? 0.1 : 1) * (sc.hisAct ? (a.id === sc.hisAct ? 6 : actDef(sc.hisAct).zone === a.zone && a.zone !== "none" ? 2.5 : 1) : 1); // 07.12 (#24): what he started, she goes on with
  const pool = ACTS.filter((a) => usable(S, sc, a));
  if (sc.heat) { const hp = pool.filter((a) => (ruleHolder(S, "cage") ? ["oral_her", "facesit", "grinding", "thigh_ride", "sixty_nine"] : HEAT_ACTS).includes(a.id)); /* castle-147 (night run): broke loose while he is in the belt - she takes her own, not a game with the cage */ if (hp.length) pool.splice(0, pool.length, ...hp); }
  // castle-143 (playtest 142 #66 #67 "he sleeps - how does he serve her, how does she write a line in?"): asleep he only lies there - what is written, done to him
  if (sc.watch) { const sp = pool.filter((a) => (a.free || has(S, who, clauseOf(a))) && !AWAKE_ONLY.test(a.id)); if (sp.length) pool.splice(0, pool.length, ...sp); } // 08.12: she came to have him - plain acts, no games
  const want = ctx.rng.weighted(pool.map((item) => ({ item, weight: weight(item) })));
  if (!want.free && !has(S, who, clauseOf(want)) && NEVER_ASK.has(clauseOf(want))) { const ok = pool.filter((a) => a.free || has(S, who, clauseOf(a))); sc.act = ok.length ? ctx.rng.weighted(ok.map((item) => ({ item, weight: weight(item) }))).id : "talk"; if (!quiet) sc.note = true; return; } // castle-140 (#4, Alexey: "they push feet; no spanking"): never offered by her
  if (!want.free && !has(S, who, clauseOf(want))) {
    // not in the contract: once per scene she proposes to write it in; a "no" does not break the scene (B-17)
    if (!sc.offered && !quiet && !sc.frozen && !sc.gag && !sc.watch && !BASIC_CLAUSES.has(clauseOf(want)) /* castle-161 (#99): what she struck out herself she does not offer back */ && (clauseDef(clauseOf(want)).needs ?? []).every((n) => has(S, who, n)) && ctx.rng.chance(0.6)) { // castle-121 (#10): frozen he cannot sign
      sc.offered = true;
      firstTime(ctx, "offer");
      S.prompt = { kind: "offer", who, clause: clauseOf(want), why: "act", line: voice(ctx, who, "offer_act")?.key };
      sc.wanted = want.id;
      return;
    }
    const allowed = pool.filter((a) => a.free || has(S, who, clauseOf(a)));
    if (!allowed.length) return void (sc.act = "talk"); // nothing is written for her at all: she can only tease him with words
    sc.act = ctx.rng.weighted(allowed.map((item) => ({ item, weight: weight(item) }))).id;
  } else sc.act = want.id;
  if (!quiet) sc.note = true;
}

/** One significant moment: minutes pass, his arousal and her pleasure move, lines are written. */
function beat(ctx: Ctx): void {
  const S = cs(ctx.state), sc = S.scene!, hero = S.hero, who = sc.who;
  sc.beats += 1;
  if (sc.earlyStart && sc.phase === "acts") { // castle-130: barely begun
    sc.earlyStart = false; advance(ctx, 2, false);
    // still dressed with only his cock out (a hand, a mouth at the door) - or already naked
    const open = ["hands", "oral_him", "deepthroat", "ignore_handjob", "fist_hump", "under_table", "oil_hj"].includes(sc.act);
    sc.lines.push({ key: vary(ctx, open ? "early.start.open.1" : "early.start.nude.1"), params: name(who) });
    hero.arousal = 100; finish(ctx, "early");
    sc.lines = sc.lines.filter((l) => !l.key.startsWith("fin.early")); // the opening line already said it
    return void sc.lines.push(reactLine(ctx, who));
  }
  // 08.12 night (play.ts, heel: he led Lissa in the belt for six hours - kisses and her breast, he cannot finish, she came again and again): a long lead of his
  // with no way to the end - after an hour she takes it back (and decides as she does), or, if he may still finish, lets him go on
  const stuck = sc.lead === "him" && (ruleHolder(S, "cage") || dryLocked(S) || (sc.act !== "talk" && sealHolds(S, who, sc.act))) && S.now - (sc.hisSince ?? sc.started) > 60;
  if (stuck && sc.mode && ctx.rng.chance(0.5)) return void (sc.lines.push({ key: vary(ctx, "sc.lead.done.1"), params: name(who) }), finish(ctx, "stopped")); // taken or reward: she ends it
  if (stuck && ctx.rng.chance(0.5)) (sc.lead = "her"), (sc.hisSince = undefined), sc.lines.push({ key: vary(ctx, `sc.lead.back.${who}.1` in castleRu ? `sc.lead.back.${who}.1` : "sc.lead.back.1"), params: name(who) });
  const long = sc.waves > 0 && sc.act === "edging";
  advance(ctx, long ? ctx.rng.int(15, 30) : ctx.rng.int(4, 8), false); // T-6; a long session moves in waves (B-12)
  if (sc.act === "talk") {
    hero.arousal += 3;
    sc.lines.push({ key: "sc.talk", params: name(who) });
  } else {
    const a = actDef(sc.act);
    const sens = a.zone === "penis" || a.zone === "ass" ? sensOf(S, a.zone) : 1;
    const wg = sc.wager, before = hero.arousal;
    // 06.12 night: from cold he warms up faster (a scene from 0 took 20 clicks of +3), near the edge it goes as before
    hero.arousal += (a.zone === "her" ? 0.55 : clamp(1 + (55 - hero.arousal) / 35, 1, 2.2)) * /* 07.12 (#23): pleasing her warms him slowly */ (wg && wg.lean === wg.turn ? 1.35 : 1) * a.gain * sens * (1 + sc.pace * 0.3) * (sc.others.length ? 1.3 : 1) * (sc.soft > 0 && a.zone === "penis" ? 0.5 : 1) * (sc.round > 1 && sc.soft <= 0 ? 1.6 : 1) /* 08.12 night: the second go is quicker (Lissa's second round took 90 minutes of lazy rubbing) */ * (a.id === "pegging" && who === "ingrid" ? 1.3 : 1) * (sc.finishing ? 2 : 1); // Ingrid's strap is enchanted (M-3)
    sc.her = clamp(sc.her + a.hers * (sc.lead === "him" ? 1.4 : 1), 0, 100);
    if (wg) {
      // X-3: this beat was hers - she scores what she gave him; the turn passes to the other
      const her = wg.turn === 0 ? wg.a : wg.b;
      wg.pts[wg.turn] += Math.round(hero.arousal - before);
      if (sc.beats % 2 === 0 && !S.settings.short) sc.lines.push({ key: `wager.turn.${ctx.rng.int(1, 3)}`, params: { name: `name.${her}`, other: `name.${wg.turn === 0 ? wg.b : wg.a}`, a: wg.pts[0], b: wg.pts[1] } });
      if (hero.arousal < 100) wg.turn = wg.turn === 0 ? 1 : 0;
    }
    // 06.12 (Alexey: "lines as if it had just begun, though forty minutes passed; unrelated"): one line per beat that moves on.
    // The act's own lines when the act begins and while they are fresh; then lines of the flow by the stage of the scene (start / mid / late).
    const changed = sc.lastAct !== a.id, returning = changed && (sc.seen ?? []).includes(`act:${a.id}`); // castle-121 (#18): back to an act she already did - no "takes you in her hand" again
    if (changed) (sc.lastAct = a.id), (sc.actBeats = 0), (sc.seen ??= []).push(`act:${a.id}`);
    if (changed && sc.undressedNext) sc.undressed = true; // castle-142: the first real act is still drawn as it began (dressed or in his gift); from the next act on - undressed
    if (!STILL_DRESSED.has(a.id)) sc.undressedNext = true;
    const herPick = !!sc.herPick; sc.herPick = false;
    sc.actBeats = (sc.actBeats ?? 0) + 1;
    const stage = sc.phase === "edge" || hero.arousal >= 75 ? "late" : S.now - sc.started >= 25 || sc.beats >= 4 ? "mid" : "start";
    const stageUp = !!sc.stage && sc.stage !== stage;
    sc.stage = stage;
    const seen = (sc.seen ??= []);
    const own = [1, 2, 3, 4].map((n) => `sc.${a.id}.${who}.${n}`).filter((k) => k in castleRu);
    const mine = sc.lead === "him" ? [1, 2, 3, 4].map((n) => `sc.${a.id}.him.${n}`).filter((k) => k in castleRu) : [];
    const common = [1, 2].map((n) => `sc.${a.id}.${n}`).filter((k) => k in castleRu);
    const caged = a.id === "feet" && !!ruleHolder(S, "cage"); // 06.12 night: feet are allowed on the belt - and then they play with the belt
    const pool = caged ? [1, 2, 3].map((n) => `sc.feet.cage.${n}`) : mine.length ? mine : [...(ctx.rng.chance(0.7) ? own : []), ...common, ...own];
    { const ok = pool.filter((k) => fitsAct(k, a.id, !!ruleHolder(S, "cage"))); if (ok.length) pool.splice(0, pool.length, ...ok); } // castle-126 (#90): the act's own lines pass the same checks as the rest
    { const sv = sc.pv && sc.pv.act === a.id ? sc.pv.key ?? "" : ""; if (STANDING.has(sv) || standOpen(sc)) { const ok = pool.filter((k) => !LYING_RX.test(castleRu[k] ?? "")); if (ok.length) pool.splice(0, pool.length, ...ok); } }
    if (fx(S, "limp")) { const ok = pool.filter((k) => !/твердее|встаёт|встал|стоит колом|каменн|налил|упругий/i.test(castleRu[k] ?? "")); if (ok.length) pool.splice(0, pool.length, ...ok); }
    if (returning || (!changed && seen.some((k) => START_RX.test(castleRu[k] ?? "")))) { const ok = pool.filter((k) => !START_RX.test(castleRu[k] ?? "")); if (ok.length) pool.splice(0, pool.length, ...ok); } // castle-145 (night read): "kneels and takes you in her mouth" twice in a row - one start per act
    if (who === "isolde") { const ok = pool.filter((k) => k.includes(".isolde") || !/хихика|смеётся|хохоч|краснеет|визжит|пищит|ахает|стонет|рычит/i.test(castleRu[k] ?? "")); if (ok.length) pool.splice(0, pool.length, ...ok); } // 07.12 night: Isolde keeps her face - no "moans loudly on purpose"
    if (ruleHolder(S, "cage")) { const ok = pool.filter((k) => fitsAct(k, a.id, true)); if (ok.length) pool.splice(0, pool.length, ...ok); }
    if (sc.lead === "him") { const ok = pool.filter((k) => !HER_LEAD_RX.test(castleRu[k] ?? "")); if (ok.length) pool.splice(0, pool.length, ...ok); } // castle-147 (night run, reward and take): he leads - no "she corrects your knee", "you breathe in her rhythm"
    if (sc.heat) { const ok = pool.filter((k) => !HEAT_NO_RX.test(castleRu[k] ?? "")); if (ok.length) pool.splice(0, pool.length, ...ok); } // castle-150 (night run: "no games, please" - then "she counts aloud and laughs at herself", "time stretches like honey")
    if (sc.undressed) { const ok = pool.filter((k) => !DRESSED_RX.test(castleRu[k] ?? "")); if (ok.length) pool.splice(0, pool.length, ...ok); } // castle-149 (night run: she lies naked and oiled - "your hand goes under her skirt")
    if (sc.frozen) { const ok = pool.filter((k) => !FROZEN_RX.test(castleRu[k] ?? "")); if (ok.length) pool.splice(0, pool.length, ...ok); } // castle-147 (night run, frozen): no "you clench your fists", "you arch" while he cannot move
    if (sc.watch) { const ok = pool.filter((k) => !/кресл|письм|страниц|перелист|за стол|конторк|книг/i.test(castleRu[k] ?? "") && !AWAKE_RX.test(castleRu[k] ?? "")); pool.splice(0, pool.length, ...(ok.length ? ok : [1, 2, 3, 4].map((n) => `sleep.beat.${who}.${n}`).filter((k) => k in castleRu))); } // 08.12 night: in his bed at night she reads no letters and leans on no armchair
    const hidden = /^wall_hole/.test(sc.pv?.key ?? "") ? (k: string) => !HIDDEN_RX.test(castleRu[k] ?? "") : () => true; // castle-145 (night read): through the hole in the wall he does not see her sit, smile or look
    { const ok = pool.filter(hidden); if (ok.length) pool.splice(0, pool.length, ...ok); }
    if (sc.bound) { const ok = pool.filter((k) => !/твою руку|твои руки|твоей руке|твоих рук|за руку|руку тебе на/i.test(castleRu[k] ?? "")); if (ok.length) pool.splice(0, pool.length, ...ok); } // 08.12 night: his hands are tied // 08.12 night: her own act lines too - no "takes you in her fist" in the belt
    const fresh = pool.filter((k) => !seen.includes(k));
    // 06.12 night: lines that speak of a long time ("half an hour? an hour?") only when it has been long; half the time her own line of the flow
    const LONG = ["sc.flow.mid.5", "sc.flow.mid.10", "sc.flow.late.7", "sc.flow.mid.2"], long_ = S.now - sc.started >= 30;
    const st = a.zone === "her" ? (sc.her >= 65 ? "late" : "mid") : stage === "late" ? "late" : "mid"; // when he pleases her - by how close she is
    const herFlow = a.zone === "her" ? [] : [1, 2, 3, 4, 5, 6].map((n) => `sc.flowh.${who}.${st}.${n}`).filter((k) => k in castleRu && !seen.includes(k));
    const commonFlow = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => a.zone === "her" ? `sc.flowher.${st}.${n}` : `sc.flow.${st}.${n}`) /* 06.12 night: when it is him on her, the flow speaks of her */.filter((k) => k in castleRu && !seen.includes(k) && (long_ || !LONG.includes(k)) && (!sc.frozen || !FROZEN_RX.test(castleRu[k] ?? "")) && (sc.lead !== "him" || !HER_LEAD_RX.test(castleRu[k] ?? "")) && (!sc.undressed || !DRESSED_RX.test(castleRu[k] ?? "")) && (!sc.heat || !HEAT_NO_RX.test(castleRu[k] ?? ""))); // castle-147: frozen he clenches nothing; leading he is not led
    // 06.12 night: no creaking bed in the storeroom or the yard
    const bedOk = ["bedchamber", "isolde_rooms", "quiet"].includes(sc.room);
    const hr = Math.floor((S.now % 1440) / 60), day = hr >= 8 && hr < 18;
    // 08.12 night: "the candle burned down a finger" at 08:39; "she squeezes your hand" while invisible bonds hold his wrists
    const timeOk = (k: string) => (!day || !/свеч[аиуе]? оплыл|свеча|свечи|лампа|темнот|ночь/i.test(castleRu[k] ?? "")) && (!sc.bound || !/твою руку|твои руки|твоей руке|твоих рук|за руку|руку тебе на/i.test(castleRu[k] ?? ""));
    const standOk = (k: string) => !(STANDING.has(sc.pv && sc.pv.act === a.id ? sc.pv.key ?? "" : "") || standOpen(sc)) || !LYING_RX.test(castleRu[k] ?? ""); // castle-146 (night scenarios: "against the wall" - then "you are on top, she wraps her legs around you")
    const softOk = (k: string) => standOk(k) && !fx(S, "limp") || !/твердее|встаёт|встал|стоит колом|каменн|налил|упругий/i.test(castleRu[k] ?? ""); // castle-146: limp all day - no "he hardens in her fingers"
    const placeOk = (k: string) => timeOk(k) && softOk(k) && (bedOk || !/кроват|подушк|одеял|простын/i.test(castleRu[k] ?? "")) && (!sc.watch || (!/кресл|письм|страниц|перелист|за стол|конторк|книг|стража|с утренних учений/i.test(castleRu[k] ?? "") && !AWAKE_RX.test(castleRu[k] ?? "")));
    // castle-125 (#71): when the act gives her nothing (she teases, denies, watches him), no "her fingers dig into the armrest" out of nowhere
    const herOk = (k: string) => a.hers >= 6 || sc.her >= 60 || !/впива|дышит чаще|дыхание .{0,20}сбива|дрож|стонет|прикусывает губу|выгибается|мокр|её трясёт|кончает/i.test(castleRu[k] ?? "");
    herFlow.splice(0, herFlow.length, ...herFlow.filter((k) => placeOk(k) && hidden(k) && herOk(k) && fitsAct(k, a.id, !!ruleHolder(S, "cage"))));
    commonFlow.splice(0, commonFlow.length, ...commonFlow.filter((k) => placeOk(k) && hidden(k) && herOk(k) && fitsAct(k, a.id, !!ruleHolder(S, "cage"))));
    const gFlow = a.id.startsWith("g_") && sc.others.length ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => `sc.gflow.${n}`).filter((k) => k in castleRu && !seen.includes(k) && (!ruleHolder(S, "cage") || !/рук[аи] на тебе|ласкает тебя|гладит тебя внизу/i.test(castleRu[k] ?? ""))) : []; // castle-147 (night run, two of them): the flow of a scene for two speaks of both - the second one no longer vanishes after the first line
    const flow = a.id === "giant_play" ? [] : gFlow.length && ctx.rng.chance(0.8) ? gFlow : herFlow.length && (ctx.rng.chance(0.5) || !commonFlow.length) ? herFlow : commonFlow; // 09.12 night: a giantess has only her own lines
    const firstKey = changed && !returning && sc.beats <= 2 ? [1, 2, 3, 4].map((n) => `sc.${a.id}.first.${n}`).filter((k) => k in castleRu) : [];
    // 09.12 night: when the act is drawn in another place or pose (towel in the bath, the stocks, the kitchen table), its first line says so
    // 09.12 day (castle-121, playtest 120 #25): the variant is fixed here and kept in the scene; the picture shows it only from this line on
    if (changed) sc.pv = { act: a.id, key: sc.watch ? undefined : picVariant(S, sc, SHEET_ID[a.id] ?? a.id) };
    // castle-143 (playtest 142 #77 "he got dressed again after a frame where he was naked"): a frame drawn naked undresses them for the rest of the scene
    if (changed && !sc.watch) { const shown = sc.pv?.key ?? SHEET_ID[a.id] ?? a.id; if (hasPic(who, shown) && !CLOTHED_SCENES.has(shown)) sc.undressed = true; }
    const pv = changed ? sc.pv?.key : undefined;
    if (pv && `pvin.${pv}.1` in castleRu) sc.lines.push({ key: vary(ctx, `pvin.${pv}.1`), params: name(who) }); // castle-142 (#53 "how did he end up in the hole in the wall?"): a set-up variant says how they got there
    const pvOk = (k: string) => k in castleRu && !seen.includes(k) && fitsAct(k, a.id, !!ruleHolder(S, "cage")) && (bedOk || !/кроват|подушк|одеял|простын|постел/i.test(castleRu[k] ?? "")) /* castle-146: no "into the bed, face in the pillow" in Marta's storeroom - such a variant is dropped there */ && (!sc.bound || !/твою руку|твои руки|твоей руке|твоих рук|за руку/i.test(castleRu[k] ?? "")); // 09.12 night: in the belt no variant line takes him in hand
    const pvOwn = pv ? [1, 2, 3].map((n) => `pv.${pv}.${who}.${n}`).filter(pvOk) : [];
    const pvKeys = pvOwn.length && ctx.rng.chance(0.6) ? pvOwn : pv ? [1, 2, 3, 4].map((n) => `pv.${pv}.${n}`).filter((k) => pvOk(k) && (who !== "isolde" || !/хихика|смеётся|смеяться|хохоч|краснеет|ахает|стонет|постанывает/i.test(castleRu[k] ?? ""))) : [];
    if (pv && !pvKeys.length && sc.pv) sc.pv.key = undefined;
    const key = pvKeys.length ? ctx.rng.pick(pvKeys) : firstKey.length ? ctx.rng.pick(firstKey) : changed || (fresh.length && (sc.actBeats ?? 0) <= 2 && stage !== "late") || !flow.length ? ((fresh.length ? ctx.rng.pick(fresh) : undefined) ?? pool[sc.beats % Math.max(1, pool.length)] ?? `sc.${a.id}.1`) : ctx.rng.pick(flow);
    seen.push(key);
    // 06.12 night: from her face to a letter in one beat read as a cut - when she moves on to another act mid-scene, a word on the turn first
    if (changed && herPick && sc.lead === "her" && sc.beats > 1 && !sc.finishing && ctx.rng.chance(0.6)) sc.lines.push({ key: `sc.shift.${who}.2` in castleRu && ctx.rng.chance(0.5) ? vary(ctx, `sc.shift.${who}.1`) : vary(ctx, "sc.shift.1"), params: name(who) });
    // 07.12 (#72): in "one commands, the other obeys" the one who commands is the elder of the two (the lady, then the housekeeper...), whoever began it
    const [boss, under] = a.id === "g_order_obey" && sc.others[0] && RANK.indexOf(sc.others[0]) < RANK.indexOf(who) ? [sc.others[0], who] : [who, sc.others[0] ?? who];
    sc.lines.push({ key, params: { name: `name.${boss}`, other: `name.${under}` } });
    // 08.12 (#37): with the switch on and her power high, now and then a jab in her own manner - not while her mouth is busy
    if (harshTalk(S) && has(S, who, "names") && addrTier(S, who) >= 2 && !MOUTH_ACTS.has(a.id) && !S.settings.short && ctx.rng.chance(0.07)) sc.lines.push({ key: vary(ctx, `jab.${who}.${addrTier(S, who) >= 5 ? 4 : addrTier(S, who) >= 4 ? 3 : 2}`), params: name(who) });
    // 07.12 (#26): her word on how much he takes now, when she starts on him from behind
    if (changed && INSIDE_ACTS.has(a.id) && !S.settings.short && ctx.rng.chance(0.45)) {
      const tier = hero.stretch >= 9 ? "high" : hero.stretch >= 4 ? "mid" : "low";
      const ks = [1, 2, 3, 4].map((n) => `sc.stretchsay.${who}.${tier}.${n}`).filter((k) => k in castleRu && !seen.includes(k));
      if (ks.length) { const k = ctx.rng.pick(ks); seen.push(k); sc.lines.push({ key: k, params: { ...name(who), cm: cmStr(STRETCH_CM[hero.stretch]!) } }); }
    }
    // 07.12 (#45 "drank the potion of small growth - nothing changed"): his size is noticed when she takes him in hand or mouth or into herself
    if (changed && hero.size !== 1 && a.zone === "penis" && !S.flags[`sizeSaid_${who}_${sc.started}`] && ctx.rng.chance(0.7)) {
      const sz = hero.size === 0 ? "small" : "big", ks = [1, 2, 3, 4, 5].map((n) => `sc.size.${sz}.${who}.${n}`).filter((k) => k in castleRu && fitsAct(k, a.id, !!ruleHolder(S, "cage")) && (!/в рот|ртом/.test(castleRu[k]!) || MOUTH_ACTS.has(a.id)) && (!/пальц|кулач|ладон|рук/.test(castleRu[k]!) || HAND_ACTS.has(a.id)));
      if (ks.length) (S.flags[`sizeSaid_${who}_${sc.started}`] = 1), sc.lines.push({ key: ctx.rng.pick(ks), params: name(who) });
    }
    if (a.id === "precum_collect" && hero.arousal >= 70 && ctx.rng.chance(0.5)) (S.eco.essence += 1), sc.lines.push({ key: vary(ctx, "veda.essence") }); // V-3 // two lines per act, taken in turn so that one is never said twice in a row
    if (ruleHolder(S, "cage") && a.zone === "penis" && changed) sc.lines.push({ key: vary(ctx, "sc.cage") }); // 06.12 night: once per act, not every beat
    // her voice: once when he takes the lead, on the turn to the end, now and then when she changes what she does - not on every beat
    if (!S.settings.short && !sc.watch) {
      let v: Line | null = null;
      if (sc.lead === "him") { if (!sc.ledSaid) (sc.ledSaid = true), (v = voice(ctx, who, "led")); }
      else if (stageUp && stage === "late") v = voice(ctx, who, "beat_late") ?? voice(ctx, who, "beat");
      else if (changed && sc.beats > 1 && ctx.rng.chance(sc.others.length ? 0.2 : 0.4)) v = voice(ctx, who, "beat");
      if (v && !seen.includes(v.key)) (seen.push(v.key), sc.lines.push(v));
    }
    if (sc.others.length && !S.settings.short && ctx.rng.chance(0.3)) { const o = sc.others[0]!, ok = [1, 2, 3, 4].map((n) => `sc.other.${n}`).filter((k) => !(sc.seen ?? []).includes(k) && (k !== "sc.other.3" || RANK.indexOf(o) < RANK.indexOf(who))); if (ok.length) { const k = ctx.rng.pick(ok); (sc.seen ??= []).push(k); sc.lines.push({ key: k, params: { ...name(who), other: `name.${o}` } }); } } // castle-151 (night run: "Marta kisses your neck" twice in a scene; "Marta tells Isolde what to do, and she obeys"): once per scene, and only the elder instructs
    if (a.stretch !== undefined && (hero.stretchWork += (fx(S, "pliant") ? 3 : 1) * (a.id === "stretch_course" ? 2 : 1)) >= 4 + hero.stretch && hero.stretch < (a.id === "fisting" ? STRETCH_CM.length - 1 : toyMax(S))) {
      hero.stretchWork = 0;
      hero.stretch += 1;
      S.flags.stretchAt = S.now; // 07.12 (#50): "you sit down carefully" only in the days after he was stretched
      sc.lines.push({ key: "sc.stretch", params: { cm: cmStr(STRETCH_CM[hero.stretch]!) } });
      sc.lines.push({ key: vary(ctx, `stretch.say.${who}.${hero.stretch >= 6 ? "hi" : hero.stretch >= 3 ? "mid" : "lo"}.1`), params: name(who) }); // castle-143 (playtest 142 #65 "her remarks about his behind and the stretching matter a lot"): what she says of it, by how far he has come
      sc.note = true;
    } else if (INSIDE_ACTS.has(sc.act) && changed === false && ctx.rng.chance(0.18)) { const ak = vary(ctx, `ass.say.${who}.${hero.stretch >= 6 ? "hi" : hero.stretch >= 3 ? "mid" : "lo"}.1`); if (!seen.includes(ak)) seen.push(ak), sc.lines.push({ key: ak, params: name(who) }); } // castle-143 (#65): now and then, while she is in him; castle-145: not the same line twice
    if (sc.soft > 0 && a.zone === "penis" && --sc.soft === 0) {
      sc.lines.push({ key: vary(ctx, "sc.hard_again") });
      // castle-140 (#41 "he stands again - and she still plays with the soft one"): her game with the soft one is over the moment he is hard
      if (a.id === "soft_play" && !fx(S, "limp")) { sc.lines.push({ key: vary(ctx, "sc.soft.over.1"), params: name(who) }); sc.undressed = true; pickAct(ctx, true); }
    }
  }
  if (sc.act !== "talk" && sealHolds(S, who, sc.act) && hero.arousal > 97) hero.arousal = 97; // castle-140 (#22): the seal holds in every way of coming, not only when she decides
  if (sc.her >= 100) {
    sc.herCame += 1;
    sc.her = 30;
    sc.lines.push({ key: `sc.her_came.${who}.1` in castleRu ? vary(ctx, `sc.her_came.${who}.1`) : "sc.her_came", params: name(who) }); // 06.12 night: each in her own way
    sc.note = true;
  }
  // 06.12 night (Claude played: scenes ended in two clicks - he came in near the edge and was over at once): while she leads and it is early,
  // she does not let him go over - she stops and lets him cool, up to twice a scene (Marta, who keeps him for hours, three times)
  const early = sc.lead === "her" && !sc.finishing && !sc.others.length && sc.beats < LENGTH[who].beats[0] && !fx(S, "hair_trigger") && sc.act !== "talk";
  const fed = !!sc.script && ["full", "collect"].includes(SCRIPTS.find((y) => y.id === sc.script)!.end); // 08.12 night: her "snack" is not an edging game
  if (early && !fed && hero.arousal >= EDGE && (sc.holds ?? 0) < (who === "marta" ? 3 : 2)) {
    sc.holds = (sc.holds ?? 0) + 1;
    hero.arousal = ctx.rng.int(58, 70);
    const cools = [1, 2, 3, 4, 5].map((n) => `sc.cool.${who}.${n}`).filter((k) => k in castleRu && fitsAct(k, sc.act, !!ruleHolder(S, "cage")) && k !== `sc.cool.${who}.${S.flags[`cool_${who}`] ?? 0}` && !(/^wall_hole/.test(sc.pv?.key ?? "") && HIDDEN_RX.test(castleRu[k] ?? "")) && !(sc.watch && AWAKE_RX.test(castleRu[k] ?? ""))); // 07.12 (#43): no "she takes her hands away" when her hands were not on him
    const ck = cools.length ? ctx.rng.pick(cools) : `sc.cool.${who}.3`;
    S.flags[`cool_${who}`] = +ck.slice(-1);
    sc.lines.push(actDef(sc.act).zone === "her" ? { key: sc.bound || S.hero.bound ? "sc.coolher.bound" : vary(ctx, "sc.coolher.1"), params: name(who) } /* castle-147: his hands are tied - nothing to take away */ : { key: ck, params: name(who) }); // 06.12 night: her hands are not on him while he pleases her
    return;
  }
  // 06.12 night (Claude played: an hour of kisses and then "you come, she never touched you"): from kisses alone he does not come, unless he has waited for days
  if (sc.act !== "talk" && actDef(sc.act).zone === "none" && hero.daysDry < 4) hero.arousal = Math.min(hero.arousal, 92);
  if (sc.act !== "talk" && actDef(sc.act).zone === "her" && hero.daysDry < 3 && !sc.others.length) hero.arousal = Math.min(hero.arousal, 84); // 07.12 (#23): from serving her alone he does not reach the edge
  if (dryLocked(S)) hero.arousal = Math.min(hero.arousal, 97); // sheet row 9: he cannot finish whatever they do
  else if (fx(S, "hair_trigger") && hero.arousal >= 55) return finish(ctx, "early"); // row 10: finishes at the slightest touch
  if (hero.arousal >= 100) return finish(ctx, sc.finishing ? "full" : sc.act !== "talk" && actDef(sc.act).zone === "penis" ? "early" : "handsfree"); // 06.12 night: she was taking him there - that is not "too early"
  if (sc.act === "edging" && hero.arousal > 96) hero.arousal = 96;
  if (sc.phase === "acts" && hero.arousal >= EDGE) {
    sc.phase = "edge";
    sc.note = true;
    firstTime(ctx, "edge");
    // 06.12 night: when she is already taking him over, her "not yet, hold on" at the edge contradicts her - only the plain line then
    const efk = vary(ctx, `sc.edge.fin.${who}`); // 08.12 night: her "let go, you may" - a few of them
    sc.lines.push(sc.finishing ? (fitsAct(efk, sc.act, !!ruleHolder(S, "cage")) ? { key: efk } : { key: vary(ctx, "sc.edge.finany.1"), params: name(who) }) : voice(ctx, who, "edge") ?? (fitsAct(`sc.edge.${who}`, sc.act) ? { key: `sc.edge.${who}` } : { key: vary(ctx, "sc.edge.any.1"), params: name(who) })); // 07.12: the plain line too must agree with the act
    if (!S.settings.short && sc.lead !== "him" && ctx.rng.chance(0.4)) { const th = thought(ctx, "scene_edge"); if (th) sc.lines.push(th); }
  }
}

/** B-13: on the edge, or when she has had enough, she decides how it ends - by her habits, her mood, the rules he lives by. */
function herDecision(ctx: Ctx, begged = false): void {
  const S = cs(ctx.state), sc = S.scene!, who = sc.who, h = S.her[who], def = HEROINE_DEFS[who], hero = S.hero;
  const cage = ruleHolder(S, "cage"), ask = ruleHolder(S, "ask_to_cum");
  // 08.12: a scenario does not end before its last step - on the edge too early she moves on to the last one (a breath first)
  if (sc.script) { const x = SCRIPTS.find((y) => y.id === sc.script)!; if ((sc.step ?? 0) < x.steps.length - 1) { sc.step = x.steps.length - 1; sc.act = x.steps[sc.step]!; sc.actBeats = 0; sc.phase = "acts"; hero.arousal = Math.min(hero.arousal, 80); sc.plan = Math.max(sc.plan, sc.beats + 2); sc.lines.push({ key: vary(ctx, ruleHolder(S, "cage") && `script.${x.id}.step${sc.step}.cage.1` in castleRu ? `script.${x.id}.step${sc.step}.cage.1` : `script.${x.id}.step${sc.step}.1`) /* castle-149: in the belt no "she takes you in her hand" */, params: name(who) }); return beat(ctx); } }
  const sealed = (fx(S, "seal") && who !== "isolde") || dryLocked(S); // M-2: Isolde's seal - only with her; or the potion of the dry lock
  const term = S.contract.term && S.contract.term.until > S.now && S.contract.breatherUntil <= S.now ? S.contract.term.by : null; // a term of abstinence binds everyone (Ingrid may break it, H-04)
  const analOnly = (!!ruleHolder(S, "anal_only") || fx(S, "seal_zone")) && (sc.act === "talk" || actDef(sc.act).zone !== "ass");
  const askBar = !!ask && ask !== who && who !== "ingrid" && !permitOK(S); // castle-143 (#85, Alexey: "I was not right about Marta breaking things - I did not know one can ask"): as it was // 07.12 (A1): the holder's permission for the day lets the others give it too
  const otherBar = !!S.flags.punishing || (!!term && who !== "ingrid") || (!!cage && keyHolder(S) !== who) || askBar || sealed;
  const barred = otherBar || analOnly;
  const wish = nextWish(S, who);
  if (sc.phase === "edge" && wish && !barred && !sc.offered && !sc.finishing && !sc.frozen && !sc.gag && !sc.watch && ctx.rng.chance(0.5)) { // 06.12 night: not after "let go, you may" - she already decided
    sc.offered = true;
    S.prompt = { kind: "offer", who, clause: wish, why: "edge", line: voice(ctx, who, "offer_edge")?.key }; // K-5
    return;
  }
  // K-17: with the right clauses she may simply tie him up and leave him so
  if (sc.bound && has(S, who, "bind_alone") && sc.phase === "edge" && ctx.rng.chance(0.4)) return finish(ctx, "left_bound");
  const canWave = has(S, who, "edging") && sc.waves < (has(S, who, "long_edge") ? LENGTH[who].waves : 1) && !cage; // hours on the edge are a clause of their own
  // 07.12 (A1, #30 "two lines about one thing", #71 #79 "what is required of me?"): she decides by her own will first; a rule only stands in the way of what she meant to give
  let pick = ctx.rng.weighted([
    { item: "full", weight: (1 - 0.3 * (S.settings.tone ?? 0)) * def.ends.full * (h.mood >= 0 ? 1 : 0.4) * (1 + hero.daysDry * 0.1) * (begged ? 1.6 : 1) * (begged && ask === who ? 1.8 : 1) },
    { item: "ruined", weight: hero.arousal < 70 ? 0 : def.ends.ruined * (1 + 0.5 * (S.settings.tone ?? 0)) },
    { item: "wave", weight: canWave && hero.arousal >= 70 ? def.ends.tease * 1.5 : 0 },
    { item: "deny", weight: (def.ends.tease * 0.6 + 0.2) * (1 + 0.5 * (S.settings.tone ?? 0)) },
    { item: "left", weight: sc.herCame > 0 ? def.ends.serve : 0 },
  ]);
  if (sc.heat && ctx.rng.chance(0.9)) pick = "full"; // 08.12 ("she just jumps him and lets him finish"): her own hunger decides, not her games
  if (sc.script) { // 08.12: a scenario ends the way it was meant to
    const end = SCRIPTS.find((y) => y.id === sc.script)!.end;
    pick = end === "collect" ? (ctx.rng.chance(0.6) ? "full" : "deny") : end === "maybe" ? (ctx.rng.chance(0.5) ? "full" : "deny") : end === "left" ? (sc.herCame > 0 ? "left" : "deny") : end;
  }
  const meantToGive = pick === "full" || pick === "ruined";
  if (meantToGive && analOnly && !otherBar) {
    // "only from behind": she moves behind if that is written for her; if not - she says plainly which line is missing and asks for it
    const back = ["prostate_stroke", "fingers_in", "dildo_him_stroke", "pegging", "toy_in"].find((id) => has(S, who, clauseOf(actDef(id))) && usable(S, sc, actDef(id)));
    if (back) return void ((sc.switchedToFinish = true), (sc.act = back), (sc.finishing = true), (sc.plan = sc.beats + 2), sc.lines.push({ key: zoneSeal(S) ? vary(ctx, "sc.behind.seal.1") : "sc.behind", params: name(who) }));
    const miss = ["fingers_in", "in_and_stroke"].find((id) => !has(S, who, id) && !blocked(S, id) && (clauseDef(id).needs ?? []).every((n) => has(S, who, n)));
    if (miss && !sc.offered && !sc.watch) { // castle-143 (#66 #67 "he sleeps - how can she write a line in?")
      sc.offered = true;
      sc.finishing = true;
      sc.wanted = miss === "fingers_in" ? "fingers_in" : "prostate_stroke";
      S.prompt = { kind: "offer", who, clause: miss, why: "act", line: zoneSeal(S) ? (who === "isolde" ? "rule.zone.ask.isolde" : "rule.zone.ask") : "rule.anal_only.ask" };
      return;
    }
    sc.lines.push({ key: zoneSeal(S) ? (who === "isolde" ? "rule.zone.missing.isolde" : "rule.zone.missing") : "rule.anal_only.missing", params: { ...name(who), clause: `clause.${miss ?? "fingers_in"}` } });
    return finish(ctx, "barred");
  }
  if (meantToGive && otherBar) {
    // she meant to let him come, and a rule held by another (or her seal, or a punishment) stands in the way: one line that says why, nothing more
    if (hero.arousal < 60 && (sc.deferred = (sc.deferred ?? 0) + 1) <= 4) return void (sc.plan = sc.beats + 2);
    sc.lines.push(sealed ? { key: vary(ctx, "seal.blocked") } : S.flags.punishing ? { key: vary(ctx, "punish.blocked"), params: name(who) } : term && who !== "ingrid" ? { key: vary(ctx, "rule.term.blocked"), params: { ...name(who), holder: `name.${term}` } } : cage && keyHolder(S) !== who ? { key: vary(ctx, "rule.cage.blocked"), params: { ...name(who), holder: `name.${keyHolder(S)}` } } : { key: vary(ctx, "rule.ask.blocked"), params: { ...name(who), holder: `name.${ask}` } });
    return finish(ctx, "barred");
  }
  // 05.12 (Alexey: "arousal 20% and then suddenly an orgasm"): she may decide to finish him, but he comes only from close - she brings him up first
  if (sc.finishing && !barred && hero.arousal < 70) {
    sc.plan = sc.beats + 2;
    if ((sc.act === "talk" || actDef(sc.act).zone !== "penis") && usable(S, sc, actDef("hands"))) sc.act = "hands";
    return;
  }
  // 06.12 night: "you come into Ingrid's palm" while you were kissing her breast - she takes him in hand (or mouth) first
  if (sc.finishing && !barred && (sc.act === "talk" || actDef(sc.act).zone !== "penis") && actDef(sc.act).zone !== "ass" && !sc.switchedToFinish && usable(S, sc, actDef("hands"))) {
    sc.switchedToFinish = true;
    sc.act = has(S, who, "oral_him") && usable(S, sc, actDef("oral_him")) && ctx.rng.chance(0.4) ? "oral_him" : "hands";
    sc.plan = sc.beats + 1;
    return;
  }
  if (sc.finishing && !barred) return finish(ctx, "full");
  if (sc.finishing && barred) pick = "deny";
  if (pick === "full" && hero.arousal < EDGE) {
    sc.finishing = true;
    sc.plan = sc.beats + 3;
    if ((sc.act === "talk" || actDef(sc.act).zone !== "penis") && actDef(sc.act).zone !== "ass" && usable(S, sc, actDef("hands"))) (sc.switchedToFinish = true), (sc.act = has(S, who, "oral_him") && usable(S, sc, actDef("oral_him")) && ctx.rng.chance(0.4) ? "oral_him" : "hands");
    if (sc.phase === "edge") sc.phase = "acts";
    sc.lines.push({ key: vary(ctx, "sc.finishing"), params: name(who) });
    return;
  }
  // 06.12: leaving him unfinished means leaving him near the edge - from 20 she first takes him up there
  if (pick === "deny" && hero.arousal < 60 && (sc.deferred = (sc.deferred ?? 0) + 1) <= 4) {
    sc.plan = sc.beats + 2;
    return;
  }
  if (pick === "wave") {
    sc.waves += 1;
    sc.phase = "acts";
    sc.act = "edging";
    hero.arousal = 68;
    sc.plan = Math.max(sc.plan, sc.beats + 2);
    sc.lines.push({ key: vary(ctx, "sc.wave"), params: { ...name(who), n: sc.waves, nth: ["второй", "третий", "четвёртый", "пятый", "шестой", "седьмой"][Math.min(sc.waves - 1, 5)]! } }); // 07.12 night: not "Волна 1."
    return;
  }
  // sheet rows 30-31: leaving him unfinished, she may also name a term - if that right is written in for her
  if (pick === "deny" && !S.contract.term && has(S, who, "term5") && ctx.rng.chance(0.5)) {
    const days = has(S, who, "term10") ? ctx.rng.int(5, 10) : ctx.rng.int(2, 5);
    S.contract.term = { by: who, until: S.now + days * 1440 };
    schedule(ctx, S.contract.term.until, "term:end");
    sc.lines.push({ key: "rule.term.set", params: { ...name(who), days } });
  }
  finish(ctx, pick);
}

/** The one resolution of a scene (B-6). Scales move here and only here. */
/** 09.12 night: the finish as a thing - her own way with it, by who she is and where he came. Only frames the pictures chat drew. */
function cumThing(ctx: Ctx, fin: string, how: string): string | undefined {
  const S = cs(ctx.state), sc = S.scene!, who = sc.who;
  if (sc.watch) return ctx.rng.chance(0.4) && hasPic(who, "night_sleep_cleanup") ? "night_sleep_cleanup" : undefined; // he slept on: she wipes him with a handkerchief
  if (how !== "full" || !ctx.rng.chance(0.3)) return undefined;
  // two of them: they share it - from one goblet, or lick it off him together (pack_new g_cum_cup_two, g_cum_lick_two)
  if (sc.others.length) return ["fin_hand", "fin_self", "fin_chest", "fin_face", "fin_thighs", "collect_jar"].includes(fin) ? ctx.rng.pick(["g_cum_cup_two", "g_cum_lick_two", ...(who === "ingrid" ? ["g_cum_share"] : [])].filter((k) => hasPic(who, k)).concat("none")).replace("none", "") || undefined : undefined;
  const his = has(S, who, "cleanup"); // what he is given to taste stands on the clause "cleanup"
  const hand = ["fin_hand", "fin_self", "fin_thighs"].includes(fin), room = sc.room;
  const opts: [string, boolean][] = [
    ["cum_cup", fin === "collect_jar" || (who === "veda" && hand)], ["cum_lotion", who === "veda" && (hand || fin === "fin_chest")], ["cum_spoon", (who === "veda" || who === "marta") && hand],
    ["cum_drink", (who === "ingrid" || who === "veda") && hand], ["cum_palm_drink", (who === "ingrid" || who === "lissa") && hand], ["cum_kiss", fin === "fin_mouth" && who !== "isolde" && his],
    ["cum_palm_lick", hand && his && who !== "ingrid"], ["cum_feed_cup", (who === "isolde" || who === "marta") && (hand || fin === "collect_jar") && his], ["cum_feet_lick", fin === "fin_feet" && his],
    ["cum_dessert", (room === "kitchen" || room === "salon") && hand && his && (who === "marta" || who === "lissa")], ["cum_glass_toast", (who === "isolde" || who === "lissa") && hand && room !== "bath"],
    ["cum_book", (room === "library" || room === "study") && hand && who !== "veda"], ["facial_show", fin === "fin_face"],
  ];
  const ok = opts.filter(([k, y]) => y && hasPic(who, k)).map(([k]) => k);
  return ok.length ? ctx.rng.pick(ok) : undefined;
}
export function finish(ctx: Ctx, how: string): void {
  const S = cs(ctx.state), sc = S.scene!, who = sc.who, h = S.her[who], hero = S.hero;
  if (sc.end && sc.phase === "after") return;
  // castle-143 (playtest 142 #72 "came again despite Isolde's seal on the front"): no way of coming gets past the seal - the last gate, whoever decided it
  if ((how === "full" || how === "early" || how === "own") && sc.act !== "talk" && sealHolds(S, who, sc.act)) (sc.lines.push({ key: vary(ctx, zoneSeal(S) || !fx(S, "seal") ? "seal.zone.blocked.1" : "seal.blocked") }), (hero.arousal = Math.min(hero.arousal, 90))), (how = "barred");
  const minutes = S.now - sc.started;
  const came = how === "full" || how === "early" || how === "handsfree" || how === "own";
  const his = how === "own" || !!sc.hisFinish;
  S.flags.cumBy = came && !his ? HEROINES.indexOf(who) + 1 : 0; // 07.12 (A1 #78): whose doing it is when a rule breaks - hers, not his, when she made him come
  let fin = FINISH[sc.act] ?? (who === "veda" && sc.act !== "talk" && actDef(sc.act).zone === "penis" ? "collect_jar" : sc.act !== "talk" && actDef(sc.act).zone === "penis" ? ctx.rng.pick(who === "isolde" ? ["fin_hand", "fin_hand", "fin_chest"] : ["fin_hand", "fin_hand", "fin_face", "fin_chest"]) : sc.act !== "talk" && actDef(sc.act).zone === "ass" ? (["toy_in", "stretch_course", "dildo_him"].includes(sc.act) ? "toy_cum" : "prostate_cum") : "fin_switch_hand"); // castle-143 (#69): a toy is not her fingers // 06.12 night: "you come into her palm" after a kiss or her on your face - she takes you in hand at the last moment
  // castle-140 (#17 "it says on her breasts, the picture shows him in the candle pose"): bent over himself he comes on his own face, whatever she meant
  const pv0 = sc.pv && sc.pv.act === sc.act ? sc.pv.key : undefined;
  if (pv0 && /^(birch_|self_candle|candle_hj)/.test(pv0) && actDef(sc.act).zone !== "ass") fin = "fin_self_face";
  if (pv0 && /^birch_prostate/.test(pv0) && came) sc.lines.push({ key: vary(ctx, "fin.birch_back.1"), params: name(who) }); // castle-142 (#57): from behind, bent over himself - it lands in his own mouth
  // castle-161 (#92): an open ending (hand, face, chest) follows the drawn finish frame - the text says where the picture shows it
  { const pk = sc.pv && sc.pv.act === sc.act ? sc.pv.key : undefined, drawn = (pk && CUM_FIN[pk]) || CUM_FIN[SHEET_ID[sc.act] ?? sc.act];
    if (drawn && !FINISH[sc.act] && ["fin_hand", "fin_face", "fin_chest", "fin_self"].includes(fin) && sc.act !== "talk") fin = drawn; }
  sc.finAt = fin;
  const backPose = fin === "fin_inside" && BACK_POSE.has(sc.pv && sc.pv.act === sc.act ? sc.pv.key ?? sc.act : sc.act); // castle-121 (#32): from behind she cannot hold him with her legs
  if (how === "full") sc.lines.push({ key: vary(ctx, backPose ? "fin.fin_inside.back" : `fin.${fin}`), params: name(who) }, ...(sc.act === "vaginal" && sc.her >= 60 ? [{ key: "fin.lock", params: name(who) }] : []), ...orgasm(ctx, "her").filter((l) => l.key.endsWith(".long"))); // 06.12: "you come into her hand" already says it
  // 06.12 night: endings that fit whatever act it was (the old ones spoke of hands and feet)
  else if (how === "ruined") (hero.arousal = hero.arousal / 2), sc.lines.push({ key: `end.${who}.ruined.${ctx.rng.int(1, 2)}`, params: { minutes } });
  else if (how === "deny") sc.lines.push({ key: `end.${who}.deny.${ctx.rng.int(1, 3)}`, params: { minutes } });
  else if (how === "barred") sc.lines.push({ key: vary(ctx, `end.barred.${who}.1`), params: { ...name(who), minutes } }); // 07.12 (#30): the rule said why; she only lets go
  else if (how === "left") sc.lines.push(["oral_her", "facesit", "rimming_her", "worship", "serve_table"].includes(sc.act) ? { key: `visit.${who}.serve`, params: { minutes: Math.min(minutes, Math.max(5, Math.round(((sc.actBeats ?? 1) * 6) / 5) * 5)) } } /* castle-154: "N minutes you served her" counts this act, not the whole scene (about six minutes a beat) */ : { key: vary(ctx, "fin.left.1"), params: { ...name(who), minutes } }); // castle-145 (night read): "27 minutes you served her with your mouth" after her titfuck
  else if (how === "stopped") sc.lines.push({ key: vary(ctx, "fin.stopped"), params: name(who) });
  else if (how === "left_bound") sc.lines.push({ key: "fin.left_bound", params: name(who) });
  else sc.lines.push({ key: how === "own" && ruleHolder(S, "cage") ? "fin.own.cage" : how === "own" && sc.act !== "talk" && actDef(sc.act).zone === "ass" ? "fin.own.ass" : vary(ctx, `fin.${how}`), params: name(who) }, ...orgasm(ctx, how === "handsfree" ? "handsfree" : "her").filter((l) => how === "own" || l.key.endsWith(".long")));
  // castle-143 (playtest 142 #64 "missing their remarks on the different orgasms - ruined, humiliating, plain, anal"): her word on how he came
  { const rk = how === "ruined" ? "ruined" : came && (how === "handsfree" || actDef(sc.act === "talk" ? "kiss" : sc.act).zone === "ass") ? "anal" : how === "full" || how === "own" ? "full" : how === "deny" || how === "barred" ? "denied" : undefined;
    if (rk && !sc.watch && !sc.gag && ctx.rng.chance(0.75)) sc.lines.push({ key: vary(ctx, `react.${rk}.${who}.1`), params: name(who) }); }
  // castle-136: endings with a frame of their own - limp (a trickle with no pleasure), untouched (she never used her hands), in front of her toy
  if (came && !sc.cumPic) {
    const pvk = sc.pv && sc.pv.act === sc.act ? sc.pv.key : undefined;
    const fk = fx(S, "limp") ? "limp_dribble" : fx(S, `futa_${who}`) && hero.size === 0 && ctx.rng.chance(0.5) ? "futa_over" : pvk === "hourglass_hj" ? "hourglass_lost" : fx(S, "full_cup") ? "flood_bucket" : pvk === "front_ignored" ? "front_ignored_cum" : pvk === "toy_watch" ? "toy_watch_handsfree" : how === "handsfree" && !["toy_in", "stretch_course", "dildo_him"].includes(sc.act) ? "fin_handsfree" : undefined;
    if (fk && hasPic(who, fk)) { if (fk === "fin_handsfree") for (const pre of ["react.", "fin.handsfree"]) { const r = sc.lines.findIndex((l) => l.key.startsWith(pre)); if (r >= 0) sc.lines.splice(r, 1); } (sc.cumPic = fk), sc.lines.push({ key: vary(ctx, `finpic.${fk}.1`), params: name(who) }); } // castle-161 (#98): her words on it or the frame's line - not both
  }
  S.flags.councilScene = 0;
  if (S.flags.punishing) (S.flags.punishing = 0), came && sc.lines.push({ key: "punish.spoiled", params: name(who) }); // he came anyway: that is the next slip
  // 07.12 (A1 #80 "slips rain from other hands: 'broken, and Isolde did it'"): one line, and the blame where it belongs - his slip only when he chose it
  const askH = ruleHolder(S, "ask_to_cum");
  let slipNow = false;
  if (came && askH && !permitOK(S) && !(askH === who && (how === "full" || sc.mode === "reward" || sc.finishing || sc.end === null && (how === "handsfree" && (sc.phase === "edge" || sc.lead === "her"))))) { // castle-142 (#57 "I asked - and it says I came without leave"): what she brought about herself, from behind too, is her leave
    S.her[askH].mood = clamp(S.her[askH].mood - 6, -100, 100);
    if (his || askH === who) (slipNow = true), slip(ctx, sc.lines), sc.lines.push({ key: "fin.unasked", params: { holder: `name.${askH}` } });
    else sc.lines.push(rival(S, who, askH, "rule")); // castle-161 (#98 "too much text at once"): one line on whose doing the broken rule is
  }
  if (who === "veda" && (how === "deny" || how === "barred" || sc.waves > 0 || (how === "full" && sc.act === "fingers_in"))) (S.eco.essence += 1), sc.lines.push({ key: vary(ctx, "veda.essence") });
  // X-3: two of them on him - whoever brings him over wins the wager
  if (sc.wager) {
    const wg = sc.wager;
    if (came) {
      const w = wg.turn === 0 ? wg.a : wg.b, l = w === wg.a ? wg.b : wg.a;
      sc.lines.push({ key: "wager.won", params: { name: `name.${w}`, other: `name.${l}`, a: wg.pts[0], b: wg.pts[1] } }, rival(S, w, l, "wager"));
      if (wg.lean >= 0) { const fav = wg.lean === 0 ? wg.a : wg.b; S.her[fav].favor = clamp(S.her[fav].favor + (fav === w ? 3 : 1), -100, 100); S.her[fav === wg.a ? wg.b : wg.a].mood = clamp(S.her[fav === wg.a ? wg.b : wg.a].mood - 4, -100, 100); }
    } else sc.lines.push({ key: "wager.draw", params: { name: `name.${wg.a}`, other: `name.${wg.b}` } });
    sc.wager = null;
  }
  let hadAfter = false;
  // 09.12 night: what becomes of it, drawn (pack_new "сперма как предмет", night_sleep_cleanup): a frame and one line
  if (came) {
    const pick = cumThing(ctx, fin, how);
    if (pick) (sc.cumPic = pick), !(pick === "cum_cup" && fin === "collect_jar") && sc.lines.push({ key: vary(ctx, `cumfx.${pick}.1`), params: { ...name(who), other: `name.${sc.others[0] ?? who}` } }); // castle-145 (night read): "she holds out a vial" and then "she holds out a goblet" - one is enough
  }
  if (came && how === "full") {
    // sheet rows 38, 56-58, 81: what she does with it afterwards, by who she is
    if (has(S, who, "post_orgasm") && sc.mode !== "reward" /* castle-147: his reward is his "to the very end" */ && ctx.rng.chance(0.5)) (hero.sens.penis = clamp(hero.sens.penis - 0.2, 0.2, 2)), sc.lines.push({ key: "fin.post_orgasm", params: name(who) });
    else if (has(S, who, "cleanup") && fin !== "fin_mouth" && ctx.rng.chance(0.5)) sc.lines.push({ key: "fin.cleanup", params: name(who) });
    else if (fin === "fin_mouth" && has(S, who, "cleanup") && ctx.rng.chance(0.5)) sc.lines.push({ key: "fin.snowball", params: name(who) });
    else if (fin === "fin_inside" && has(S, who, "cleanup") && has(S, who, "oral_her") && ctx.rng.chance(0.3)) (sc.cleaning = true), sc.lines.push({ key: "fin.lick_clean", params: name(who) }); // castle-143 (playtest 142 #75 "clean me - or fingers in me? and cleaning is not even written"): only with the line written, and then nothing else after
    if (!sc.herCame && sc.her >= 50 && ctx.rng.chance(0.5)) (sc.herCame += 1), sc.lines.push({ key: "fin.finishing_herself", params: name(who) });
    let after = ctx.rng.chance(0.4) && sc.round < (who === "marta" || who === "ingrid" ? 3 : 2) && !sc.script && !sc.watch && !sc.cleaning ? pickEvent(ctx, "after", who) : null;
    if (after && after.n === 123 && !slipNow) after = null; // castle-143 (playtest 142 #68 "'you came without leave' from nowhere"): her "you came unasked" only when he did, and never while he sleeps // castle-121 (#43): "she does not leave, fingers inside" only when a next round can follow
    if (after) sc.lines.push(evLine(after, who)), (sc.forceMore = true), (hadAfter = true);
    if (after && after.n === 27) sc.nextAct = "fingers_in"; // castle-161 (#102 "fingers inside while soft - and the second round always starts with something else"): the round goes on from her fingers
    // 06.12 night: idea 125 - "Veda is waiting at the door for the second round": she really comes in after Ingrid leaves
    if (after && after.n === 125 && S.her.veda.doing !== "sleep" && S.her.veda.awayUntil <= S.now) (sc.forceMore = false), (S.flags.vedaAfter = 1);
  }
  if (["deny", "barred", "ruined", "left", "stopped"].includes(how) && !his) S.flags[`deniedAt_${who}`] = S.now; else if (came) delete S.flags[`deniedAt_${who}`];
  sc.end = how;
  sc.phase = "after";
  sc.lead = "her";
  if (came) sc.soft = fx(S, "second_wave") ? 0 : hero.daysDry === 0 ? 3 : 2;
  // 07.12 (bots, E): the seal held up nearly every other heroine's scene for two days at a time - now rarer and till tomorrow (G-1: refusals are a spice)
  if (who === "isolde" && how !== "stopped" && !fx(S, "seal") && ((h.mood < 0 && ctx.rng.chance(0.3)) || ctx.rng.chance(0.04))) (S.effects.seal = S.now + 1440), sc.lines.push({ key: "seal.placed" });
  else if (who === "isolde" && fx(S, "seal") && h.mood >= 10) (delete S.effects.seal), sc.lines.push({ key: "seal.lifted" });
  else if (who === "isolde" && !fx(S, "seal_zone") && ctx.rng.chance(0.06)) (S.effects.seal_zone = S.now + 2 * 1440), sc.lines.push({ key: "seal.zone" }); // row 29
  else if (who === "isolde" && !fx(S, "word") && h.mood >= 0 && ctx.rng.chance(0.1)) (S.effects.word = S.now + 2 * 1440), sc.lines.push({ key: "spell.word.set" }); // row 27; castle-128 (#102): two days, not a week
  if (hero.sens.penis < 1 && fx(S, "second_wave")) hero.sens.penis = 1; // row 11: no fall of feeling
  h.desire = clamp(h.desire - (sc.herCame ? 80 : 55), 0, 100);
  h.mood = clamp(h.mood + (sc.willing ? 6 : 2) + (sc.herCame ? 8 : 0) + (how === "stopped" ? -8 : 0), -100, 100);
  h.sway = clamp(h.sway + (how === "stopped" ? -1 : sc.willing ? 1 : 2), -15, 15);
  // B-15: how she treats him afterwards; B-19: she may want more
  sc.more = sc.round < (who === "marta" || who === "ingrid" ? 3 : 2) /* 08.12 night: three rounds of four hours with Veda; two is enough for most */ && came && /* 07.12: "you are free, nothing more" is not followed by her second go */ (sc.forceMore || (h.desire > 30 && ctx.rng.chance(0.4)));
  if (sc.script) sc.more = false; // 08.12 night: she came for one thing, got it and goes
  sc.forceMore = false;
  // 06.12: after "she was called away and ran off" a line of her lying next to him contradicts it - the endings where she leaves or denies him carry their own last line
  if (!hadAfter && how !== "left_bound" && (came || how === "stopped")) sc.lines.push(voice(ctx, who, how === "stopped" ? "after_cold" : sc.more ? "after_more" : h.mood >= 0 ? "after_warm" : "after_cold") ?? { key: `after.${who}.${how === "stopped" ? "cold" : sc.more ? "more" : h.mood >= 0 ? "warm" : "cold"}` });
  // castle-125 (#75): his wish is paid - one line says so; now and then, pleased, she offers him another go on his terms or owes him another wish
  if (sc.mode === "reward" && came) {
    sc.lines.push({ key: vary(ctx, `reward.paid.${who}.1` in castleRu ? `reward.paid.${who}.1` : "reward.paid.1"), params: name(who) });
    if (sc.herCame && ctx.rng.chance(0.15)) (S.contract.rewards += 1), (S.flags[`rw_${who}`] = (S.flags[`rw_${who}`] ?? 0) + 1), sc.lines.push({ key: vary(ctx, "reward.more.1"), params: name(who) });
    else if (ctx.rng.chance(0.15) && sc.round < 2) (sc.more = true), sc.lines.push({ key: vary(ctx, "reward.again.1"), params: name(who) });
  }
  if (sc.script && (["full", "deny", "ruined", "left"].includes(how) || (how === "early" && ["full", "collect"].includes(SCRIPTS.find((y) => y.id === sc.script)!.end)))) sc.lines.push({ key: vary(ctx, `script.${sc.script}.end.1`), params: name(who) }); // 08.12: the scenario's own last word, after the ending
}

function close(ctx: Ctx): void {
  const S = cs(ctx.state), sc = S.scene!;
  for (const l of S.missed) l.at = S.now; // castle-121 (#44): word passed on while they were busy reaches him when it is over
  // castle-140 (#49 "Isolde went off to sleep and I am still talking to her"): "she leaves" means she leaves - to her own rooms; in her own rooms it is he who goes
  const herHome = sc.room === HOME[sc.who], night = !!S.flags.sleepRest;
  const lines: Line[] = [{ key: herHome && !night ? vary(ctx, "sc.summary.home.1") : vary(ctx, "sc.summary"), params: { ...name(sc.who), minutes: S.now - sc.started } }];
  for (const o of sc.others) (S.her[o].desire = clamp(S.her[o].desire - 40, 0, 100)), (S.her[o].intent = "none");
  stat(ctx, "scenes");
  // 07.12 night (play.ts, under the heel: she left him at 99 - and within the hour he "came untouched" in the corridor, three times a day; the denial turned into a release):
  // left without finishing, he walks out flushed but no longer on the very edge; the pressure builds again over hours
  if (!["full", "early", "handsfree", "own"].includes(sc.end ?? "") && sc.end !== "left_bound" && S.hero.arousal > 90) S.hero.arousal = 90;
  if (S.flags.vedaAfter) {
    S.flags.vedaAfter = 0;
    const v = S.her.veda;
    (v.intent = "coming"), (v.doing = "coming"), (v.desire = 100), (S.flags.vedaSecond = 1); // 07.12 (A3): she comes in with her own words for it
    schedule(ctx, S.now + 2, "approach", "veda");
  }
  S.flags.dayScenes = (S.flags.dayScenes ?? 0) + 1;
  // H-18: Isolde counts the days he spends in other arms
  const today = Math.floor(S.now / 1440);
  if (S.flags.jealousDay !== today) (S.flags.jealousDay = today), (S.flags.othersToday = 0), (S.flags.isoldeToday = 0);
  if (sc.who === "isolde" || sc.others.includes("isolde")) S.flags.isoldeToday = 1;
  else S.flags.othersToday = (S.flags.othersToday ?? 0) + 1;
  if ((S.flags.othersToday ?? 0) >= 3 && !S.flags.isoldeToday && S.firsts.isolde_jealous === undefined && S.her.isolde.intent === "none" && S.her.isolde.doing !== "sleep" && S.her.isolde.mood > -20) {
    S.flags.isolde_jealous = 1;
    S.her.isolde.intent = "coming";
    S.her.isolde.doing = "coming";
    S.her.isolde.desire = 100;
    schedule(ctx, S.now + 20, "approach", "isolde");
  }
  if (sc.end === "left_bound") {
    const until = S.now + ctx.rng.int(60, 150);
    const toy = has(S, sc.who, "toy_in") && !blocked(S, "toy_in"); // sheet row 41: she leaves a toy in him
    S.hero.bound = { by: sc.who, until, visited: false, toy };
    setMoment(S, [sc.who], "tied_left", until - S.now);
    if (toy) lines.push({ key: "bound.toy", params: name(sc.who) });
    schedule(ctx, until, "unbind");
  }
  // 06.12: after a scene the castle lets him breathe for two or three hours; and she remembers when it was (for talk the next day)
  S.flags.calmUntil = S.now + Math.round(ctx.rng.int(150, 240) / Math.max(0.5, S.settings.pester));
  // whoever waited at the door while he was with another does not come straight in after her - she has seen enough and leaves
  for (const h of HEROINES) if (S.her[h].intent === "waiting" && h !== sc.who && !sc.others.includes(h)) (S.her[h].intent = "none"), (S.her[h].remembered += 1), lines.push(voice(ctx, h, "missed_busy") ?? { key: `missed.${h}.busy` });
  for (const h of [sc.who, ...sc.others]) S.flags[`last_${h}`] = S.now;
  const lastWho = sc.who;
  S.scene = null;
  S.flags.inScene = 0;
  if (!night && sc.end !== "left_bound" && !herHome && ctx.state.where[lastWho] === ctx.state.where[HERO] && !S.flags.councilScene) (ctx.state.where[lastWho] = HOME[lastWho]), (S.her[lastWho].doing = "rest");
  // castle-138 (Alexey 11.12 12:14): Lissa "was under his hypnosis" - at the end she owns up with a joke, or keeps the face to the last
  if (S.flags.fake) {
    delete S.flags.fake;
    const reveal = ctx.rng.chance(0.5), k = reveal ? "fake_reveal" : "fake_keep";
    if (hasPic("lissa", k)) setMoment(S, ["lissa"], k, 20);
    S.her.lissa.mood = clamp(S.her.lissa.mood + 3, -100, 100);
    lines.push({ key: vary(ctx, `fake.${reveal ? "reveal" : "keep"}.1`), params: name("lissa") });
  }
  // 07.12 (A2): a night scene - he falls asleep again and wakes in the morning
  if (S.flags.sleepRest) {
    const rest = S.flags.sleepRest;
    delete S.flags.sleepRest;
    // castle-129 (playtest 128 #8 "Isolde left only at 7 though it ended at 3:32"): she goes now - or stays and sleeps beside him, by who she is and how she is;
    // what was said is told at its own hour, not in the morning
    if (rest - S.now > 60) {
    const who = lastWho, stay = ctx.rng.chance(clamp(STAY[who] + S.her[who].mood / 200, 0.05, 0.95));
    const said = lines.splice(0).filter((l) => !(stay && l.key.startsWith("sc.summary")));
    said.push({ key: vary(ctx, stay ? "night.stay.1" : "night.leave.1"), params: name(who) });
    S.missed.push(...said.map((l) => ({ ...l, at: S.now })));
    if (stay) (S.her[who].doing = "sleep"), (S.flags.stayWith = HEROINES.indexOf(who) + 1), lines.push({ key: vary(ctx, "night.stay.morning.1"), params: name(who) });
    else (ctx.state.where[who] = HOME[who]), (S.her[who].doing = "sleep");
    } // a morning scene (little left till he gets up) ends as it ends
    S.hero.asleep = true;
    if (rest > S.now) advance(ctx, rest - S.now, false);
    S.hero.asleep = false;
    // castle-140 (#18 #19 "Isolde sleeps in my bed in the picture, I am up; at eight she still sleeps there"): when he gets up she is up too - dressing, and gone within the hour
    if (S.flags.stayWith && ctx.state.where[lastWho] === ctx.state.where[HERO] && S.her[lastWho].doing === "sleep") (S.her[lastWho].doing = "toilette"), (S.flags[`pin_${lastWho}`] = 0);
    delete S.flags.stayWith;
    // castle-138 (Alexey 11.12: "hints in the morning for the nights he did not wake"): he slept through it - in the morning only traces tell him
    if (sc.watch && rest - S.now <= 0) {
      const came = ["full", "early", "handsfree", "own", "ruined"].includes(sc.end ?? ""), back = ["prostate", "prostate_stroke", "dildo_him", "strapon", "anal_him"].includes(SHEET_ID[sc.act] ?? sc.act);
      lines.push({ key: vary(ctx, `hint.slept.${back ? "back" : came ? "cum" : "dry"}.1`), params: name(lastWho) });
    }
    const y = yesterday(ctx);
    lines.push({ key: "sleep.woke", params: { days: S.hero.daysDry } }, ...(y ? [y] : []));
  }
  report(ctx, lines);
  if (!S.hero.bound) whenFree(ctx); // after the summary is read (06.12)
}

/** With a second heroine in the scene: an idea for the two of them, if there is one, sets what they do first. */
export function groupOpener(ctx: Ctx): void {
  const S = cs(ctx.state), sc = S.scene!, other = sc.others[0];
  if (!other) return;
  const ev = pickEvent(ctx, "group", sc.who, { other }) ?? pickEvent(ctx, "group", other, { other: sc.who });
  if (!ev) return;
  sc.lines.push(evLine(ev, ev.who === sc.who ? sc.who : other, ev.who === sc.who ? other : sc.who));
  if (ev.act && usable(S, sc, actDef(ev.act)) && has(S, sc.who, clauseOf(actDef(ev.act)))) sc.act = ev.act;
}

/** X-3: the two of them make a wager of it - who brings him over first. Turns alternate beat by beat; the one whose turn it is when he comes wins. */
export function startWager(ctx: Ctx): void {
  const S = cs(ctx.state), sc = S.scene;
  if (!sc || !sc.others[0] || sc.wager || sc.lead === "him" || S.flags.councilScene || !ctx.rng.chance(0.6)) return;
  sc.wager = { a: sc.who, b: sc.others[0], pts: [0, 0], turn: 0, lean: -1 };
  sc.lines.push({ key: "wager.start", params: { name: `name.${sc.who}`, other: `name.${sc.others[0]}` } });
}

/** B-24: someone walks into a running scene; the one who leads may send her away. Returns true when she stayed. */
export function walkIn(ctx: Ctx, who: HeroineId): boolean {
  const S = cs(ctx.state), sc = S.scene!;
  if (sc.phase === "after" || sc.others.length || sc.lead === "him" || who === sc.who) return false; // 07.12 (#40)
  const stays = has(S, sc.who, "two_on_one") || (sc.who !== "isolde" && ctx.rng.chance(sc.who === "marta" ? 0.5 : 0.25));
  sc.lines.push({ key: `enters.${who}` }, { key: stays ? "sc.admit" : "sc.expel", params: { ...name(sc.who), other: `name.${who}` } });
  sc.note = true;
  if (!stays) sc.lines.push(rival(S, sc.who, who, "expel"));
  if (stays) {
    sc.others.push(who);
    S.her[who].doing = "withHim";
    ctx.state.where[who] = ctx.state.where[HERO]!;
    groupOpener(ctx);
    startWager(ctx);
  }
  return stays;
}

const HIS_ACTS = ["kiss", ...ACTS.filter((a) => a.his).map((a) => a.id)]; // B-10, B-18: a short list, nothing femdom
/** 07.12 (A4): when he takes her by the contract - the plain things a man takes a woman for: her mouth, her body, his hands on her. */
const TAKEN_ACTS = ["kiss", "breast_play", "fingering", "him_touch", "oral_her", "hands", "oral_him", "deepthroat", "titfuck", "thigh_ride", "sixty_nine", "sex", "anal_her"];
/** 07.12 (A1 "spent my token - and the choice was kisses; where is mouth, sex, anal?"): his reward - anything written for her that is not about holding him back. */
const REWARD_ACTS = [...TAKEN_ACTS, "mutual_touching", "grinding", "feet", "facesit", "worship", "fingers_in", "prostate_stroke", "toy_in", "dildo_him_stroke", "pegging", "rimming_him", "rimming_her", "masturbate_show", "striptease"];


/** castle-121 (playtest 120 #17 #51 "4-6 lines a click is too much"): one click in a scene reads as at most three lines - what he did, what she does,
 * and one more; the colour (a thought, a jab, the other one, the turn, a stage word) goes first when there are more. Endings keep all their lines. */
const OPTIONAL: RegExp[] = [/^think\./, /^jab\./, /^sc\.other\./, /^sc\.shift\./, /^v\.[a-z]+\.beat/, /^sc\.size\./, /^sc\.stretchsay\./, /^sc\.flowh?\./, /^sc\.flowher\./];
function trimLines(ctx: Ctx): void {
  const sc = cs(ctx.state).scene;
  if (!sc || sc.phase === "after" || sc.lines.length <= 3) return;
  for (const rx of OPTIONAL) {
    for (let i = sc.lines.length - 1; i >= 0 && sc.lines.length > 3; i--) {
      if (!rx.test(sc.lines[i]!.key)) continue;
      // the last flow line of the click stays when it is the only thing she does in it
      if (/^sc\.flow/.test(sc.lines[i]!.key) && sc.lines.filter((l) => /^sc\.(flow|[a-z_]+\.)/.test(l.key) && !/^sc\.(other|shift|size|stretchsay)\./.test(l.key)).length <= 1) continue;
      sc.lines.splice(i, 1);
    }
  }
}
export function registerScene(api: ModApi): void {
  api.actions.register({
    id: "castle/scene",
    labelKey: "act.scene",
    describe: (a) => ({ key: a.payload!.act ? "scene.do.act" : a.payload!.ask ? "scene.do.beg.ask" : `scene.do.${a.payload!.do}`, params: (a.payload!.act ? { act: `act.${a.payload!.act}` } : a.payload!.her ? { name: `name.${a.payload!.her}` } : undefined) as Record<string, string> | undefined }),
    enumerate(state) {
      const S = cs(state), sc = S.scene;
      if (!sc || S.prompt) return [];
      const d = (x: string): Action => ({ type: "castle/scene", payload: { do: x } });
      if (sc.phase === "after" && sc.more && !sc.watch) return [d("go"), d("stop")]; // 07.12 (A3 "if she wants more - she begins it"): she goes on unless he says "enough"
      if (sc.phase === "after" && sc.watch) return [d("done")];
      if (sc.phase === "after") return [d("done"), ...(["full", "early", "handsfree", "own"].includes(sc.end ?? "") && !sc.cuddled ? [d("cuddle")] : []), ...(sc.round < 3 && ["full", "early", "handsfree", "own"].includes(sc.end ?? "") ? [d("again")] : [])]; // 05.12: no "again" after she left him on the edge or denied him
      if (sc.lead === "him" && sc.mode) return [d("go"), ...(sc.mode === "reward" ? REWARD_ACTS : TAKEN_ACTS).filter((id) => id !== sc.act && (actDef(id).free || has(S, sc.who, clauseOf(actDef(id)))) && usable(S, sc, actDef(id))).map((act) => ({ type: "castle/scene", payload: { do: "act", act } })), ...(S.hero.arousal >= 60 && !sealHolds(S, sc.who, sc.act) && (!ruleHolder(S, "cage") || (sc.act !== "talk" && actDef(sc.act).zone === "ass")) ? [d("cum")] : []), ...(sc.mode === "taken" ? [d("give")] : []), d("stop")]; // 07.12 (bots: a loop) - in the belt "finish" only from behind
      if (sc.lead === "him") return [d("go"), ...HIS_ACTS.filter((id) => has(S, sc.who, clauseOf(actDef(id))) && usable(S, sc, actDef(id))).map((act) => ({ type: "castle/scene", payload: { do: "act", act } })), ...(S.hero.arousal >= 60 && !sealHolds(S, sc.who, sc.act) && (!ruleHolder(S, "cage") || (sc.act !== "talk" && actDef(sc.act).zone === "ass")) ? [d("cum")] : []), d("give"), d("stop")];
      if (sc.watch || sc.frozen) return [d("go"), d("phase")]; // 07.12 (A2): half asleep or frozen - he watches: the next moment, or the next phase
      if (sc.gag) return [d("go"), d("skip"), ...(sc.phase === "edge" ? [d("hold")] : [])]; // gagged: no words at all
      const lean = sc.wager ? [0, 1].filter((i) => sc.wager!.lean !== i).map((i): Action => ({ type: "castle/scene", payload: { do: "lean", her: i === 0 ? sc.wager!.a : sc.wager!.b, i } })) : [];
      return [d("go"), d("skip"), ...lean, ...(sc.pace > -1 ? [d("slower")] : []), ...(sc.pace < 1 ? [d("harder")] : []), ...(has(S, sc.who, "kiss") && !sc.bound && !sc.frozen && sc.act !== "striptease" /* castle-147: "look, no touching" */ && !MOUTH_ACTS.has(sc.act) && !FAR_FACE.has(sc.act) ? [d("kiss")] : []) /* 08.12 night: not while her mouth is on him */, d("dirty"), d("sweet"), /* 07.12 (A2): tied, he still has his words */
        ...(sc.phase === "edge" ? [ruleHolder(S, "ask_to_cum") === sc.who ? { type: "castle/scene", payload: { do: "beg", ask: 1 } } : d("beg"), d("hold")] : []), ...(sc.bound ? [] : [d("take")]), ...(S.her[sc.who].favor >= (S.her[sc.who].mood < -8 ? 15 : 3) ? [d("change")] : []), d("stop")];
    },
    apply(ctx, action) { applyScene(ctx, action); trimLines(ctx); },
  });
  function applyScene(ctx: Ctx, action: Action): void {
      const S = cs(ctx.state), sc = S.scene!, who = sc.who, h = S.her[who], hero = S.hero, what = action.payload!.do as string;
      sc.lines = [];
      sc.note = false;
      sc.openPic = undefined; // castle-140 (#40 "the frame shows a kiss, the text - she rubs on me"): the first moments' frame lasts one click
      if (sc.held) { // castle-129: after the foreplay moment - what the act begins with
        const held = sc.held; sc.held = undefined; sc.openPic = undefined;
        if (what === "go" || what === "skip") return void (advance(ctx, 3, false), (sc.lines = held));
        sc.lines.push(...held);
      }
      /** Her turn: on the edge or past her plan she decides how it ends, otherwise she goes on, changing the act now and then. */
      const hers = () => {
        if (sc.phase === "edge" || sc.beats >= sc.plan) return herDecision(ctx);
        // 08.12: a scenario goes step by step, two moments each - she does not wander off to other acts
        if (sc.script) {
          const x = SCRIPTS.find((y) => y.id === sc.script)!;
          if ((sc.actBeats ?? 0) >= 2 && (sc.step ?? 0) < x.steps.length - 1) (sc.step = (sc.step ?? 0) + 1), (sc.act = x.steps[sc.step]!), (sc.actBeats = 0), sc.lines.push({ key: vary(ctx, ruleHolder(S, "cage") && `script.${x.id}.step${sc.step}.cage.1` in castleRu ? `script.${x.id}.step${sc.step}.cage.1` : `script.${x.id}.step${sc.step}.1`) /* castle-149: in the belt no "she takes you in her hand" */, params: name(who) });
          return void beat(ctx);
        }
        if (sc.act === "talk" || (!sc.finishing && (ctx.rng.chance(0.1) || (sc.lastAct === sc.act && (sc.actBeats ?? 0) >= actLimit(sc.act)))) || !usable(S, sc, actDef(sc.act))) pickAct(ctx);
        if (!S.prompt) beat(ctx);
      };
      if (sc.phase === "after") {
        if (what === "done") return close(ctx);
        if (what === "stop") {
          // 07.12 (A3): he says "enough" to her second go - heard, unless the contract or her access says otherwise
          if (ruleHolder(S, "no_refuse") === who || (S.contract.access[who] === "any" && ctx.rng.chance(0.5))) sc.lines.push({ key: "sc.stop.no", params: name(who) });
          else return void ((sc.more = false), (h.mood = clamp(h.mood - 2, -100, 100)), close(ctx));
        }
        // 06.12 night (B-15: how he treats her after stays with her): lying together a while - a quarter of an hour, she softens
        if (what === "cuddle") {
          sc.cuddled = true;
          advance(ctx, 15, false);
          h.mood = clamp(h.mood + 4, -100, 100);
          h.favor = clamp(h.favor + 1, -100, 100);
          { const cuddles = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `after.cuddle.${who}.${n}`).filter((k) => k in castleRu && (BED_ROOMS.has(sc.room) || !BEDS.test(castleRu[k]!))); // 07.12 night: no blanket in the storeroom
            sc.lines.push({ key: cuddles.length ? ctx.rng.pick(cuddles) : vary(ctx, `after.cuddle.${who}.1`) }); }
          return;
        }
        // B-19: another round - she offered it herself, or he asks and she weighs it
        if (sc.more || h.desire > 20 || h.mood > 10) {
          sc.round += 1;
          sc.cumPic = undefined; sc.finAt = undefined; sc.seenEnd = false; // castle-129 (playtest 128 #13 "the picture shows the cup, the text - on her chest"): the second round finishes its own way
          sc.finishing = false;
          sc.phase = "acts";
          sc.end = null;
          sc.beats = 0;
          sc.waves = 0;
          sc.plan = ctx.rng.int(3, 5);
          sc.more = false;
          sc.switchedToFinish = false;
          sc.deferred = 0;
          sc.undressed = true; // castle-140 (#20): a second round begins undressed
          if (sc.mode && !sc.retook) sc.lead = "him"; // castle-140 (#44 "she took the lead in the first round and gave it back in the second"): what she took stays hers // castle-125 (#75): another go of his wish is his again
          sc.lines.push({ key: sc.round >= 3 ? (sc.soft > 0 ? "sc.again.third.soft" : "sc.again.third") : sc.soft > 0 ? "sc.again.soft" : what === "go" || what === "stop" ? vary(ctx, `sc.again.her.${who}.1`) : "sc.again", params: name(who) }); // B-20; 07.12 (A3): she begins it herself
          pickAct(ctx, true);
          if (sc.nextAct && usable(S, sc, actDef(sc.nextAct)) && has(S, who, clauseOf(actDef(sc.nextAct)))) sc.act = sc.nextAct;
          delete sc.nextAct;
          return beat(ctx);
        }
        sc.lines.push({ key: "after.no", params: name(who) });
        return;
      }
      if (sc.lead === "him") {
        if (what === "give") return void ((sc.lead = "her"), sc.lines.push({ key: vary(ctx, "sc.give"), params: name(who) }));
        if (what === "stop") return finish(ctx, "stopped");
        // 08.12 (Alexey: "that she lets him finish - not quite; about 80-90%, by the heroine"): taken by the contract she mostly lets him; now and then she pulls away at the last moment. His earned reward stays certain.
        if (what === "cum" && hero.arousal >= EDGE && sealHolds(S, who, sc.act)) return void (sc.lines.push({ key: vary(ctx, zoneSeal(S) || !fx(S, "seal") ? "seal.zone.blocked.1" : "seal.blocked") }), (hero.arousal = 90), beat(ctx)); // castle-140 (#22)
        if (what === "cum" && hero.arousal >= EDGE && sc.mode === "taken" && !ctx.rng.chance(TAKEN_OK[who])) return void (sc.lines.push({ key: vary(ctx, `taken.pull.${who}.1`), params: name(who) }), finish(ctx, "deny"));
        if (what === "cum" && hero.arousal >= EDGE && sc.mode) return void ((sc.hisFinish = sc.mode === "taken"), finish(ctx, "full")); // 07.12 (A1): his reward ends as he wants it - every time
        if (what === "cum" && hero.arousal >= EDGE) {
          // 06.12 night: taking the lead does not tear up the contract - whoever holds the broken rule hears of it
          const ao = ruleHolder(S, "anal_only");
          const broke = ao && (sc.act === "talk" || actDef(sc.act).zone !== "ass") ? ao : null; // a term and "ask first" have their own lines in orgasm() and finish()
          if (broke) (S.her[broke].mood = clamp(S.her[broke].mood - 8, -100, 100)), S.missed.push({ key: "rule.own.broken", params: { holder: `name.${broke}` } });
          return finish(ctx, "own");
        }
        // 06.12 night: he wants to finish while his mouth is on her - he moves up into her if the contract has it, or takes himself in hand
        if (what === "cum" && ruleHolder(S, "cage") && (sc.act === "talk" || actDef(sc.act).zone !== "ass")) return void (sc.lines.push({ key: "sc.him.caged" }), beat(ctx)); // 06.12 night: in the belt he cannot finish by his own hand; 07.12: the moment still passes
        if (what === "cum" && (sc.act === "talk" || actDef(sc.act).zone === "her" || actDef(sc.act).zone === "none") && !sc.herUp && !ruleHolder(S, "cage")) {
          sc.herUp = true;
          if (has(S, who, "vaginal") && usable(S, sc, actDef("vaginal")) && !ruleHolder(S, "anal_only") && !fx(S, "seal_zone")) (sc.act = "vaginal"), sc.lines.push({ key: "sc.him.up", params: name(who) });
          else sc.lines.push({ key: "sc.him.self", params: name(who) });
        }
        if (what === "cum") return void ((hero.arousal += 20), (sc.pace = 1), sc.lines.push({ key: vary(ctx, "sc.speed_up") }), advance(ctx, 4, false)); // 05.12: not close yet - he speeds up
        if (what !== "go") sc.act = action.payload!.act as string; // castle-125 (#74 "I can only switch, not go on"): "go" goes on with what he is doing
        sc.hisAct = sc.act;
        beat(ctx);
        // she takes the lead back when her power is high
        if ((sc.phase as string) !== "after" && ctx.rng.chance(sc.mode === "reward" ? 0 : sc.mode === "taken" ? 0.025 : h.power / 200)) (sc.lead = "her"), (sc.retook = true), sc.lines.push({ key: STANDING.has(sc.pv?.key ?? "") ? "sc.retake.stand" : "sc.retake", params: name(who) }); // castle-146: standing at the wall she does not "throw him on his back"; 07.12 (A4): taken by the contract she lets him stay on top about nine times in ten
        return;
      }
      if (what === "go") return hers();
      if (what === "phase") {
        // 07.12 (A2): to the next phase of the scene (the edge, the end) - he is only watching anyway
        const ph = sc.phase, kept: Line[] = [];
        for (let i = 0; i < 12; i++) {
          sc.lines = [];
          hers();
          kept.push(...sc.lines);
          if (S.prompt || sc.phase !== ph) break;
        }
        sc.lines = kept.slice(-5);
        return;
      }
      if (what === "skip") {
        // B-12: to the next moment worth looking at; never the whole session in one click (B-4)
        const kept: Line[] = [];
        for (let i = 0; i < 6; i++) {
          sc.lines = [];
          hers();
          kept.push(...sc.lines.slice(-1));
          if (sc.note || S.prompt || sc.phase !== "acts") { kept.splice(-1, 1, ...sc.lines); break; }
        }
        sc.lines = kept.slice(-4);
        return;
      }
      if (what === "slower" || what === "harder") {
        const obeys = !ctx.rng.chance(h.power / 150);
        if (obeys) sc.pace = clamp(sc.pace + (what === "harder" ? 1 : -1), -1, 1);
        { const pk = obeys ? `sc.pace.${what}` : "sc.pace.no"; sc.lines.push({ key: `${pk}.${who}` in castleRu ? vary(ctx, `${pk}.${who}`) : vary(ctx, pk), params: name(who) }); } // 07.12 night: Isolde does not slow down "obediently"
        return hers();
      }
      if (what === "lean" && sc.wager) {
        // X-3: he gives himself more to one of them - her turns now work better on him; the other notices
        sc.wager.lean = action.payload!.i as 0 | 1;
        sc.lines.push({ key: "wager.lean", params: { name: `name.${action.payload!.her}` } });
        return hers();
      }
      if (what === "kiss" || what === "dirty" || what === "sweet") {
        sc.her = clamp(sc.her + (what === "kiss" ? 6 : 4), 0, 100);
        if (what === "sweet") h.mood = clamp(h.mood + 2, -100, 100);
        hero.arousal += 3;
        sc.lines.push({ key: vary(ctx, `sc.say.${what}`), params: name(who) });
        const reply = what === "kiss" ? null : voice(ctx, who, `reply_${what}`);
        if (reply) sc.lines.push(reply);
        return hers();
      }
      if (what === "beg") return herDecision(ctx, true);
      if (what === "hold") {
        hero.arousal = Math.max(0, hero.arousal - 8);
        h.sway = clamp(h.sway - 1, -15, 15);
        sc.lines.push({ key: "sc.hold", params: name(who) });
        sc.phase = hero.arousal >= EDGE ? "edge" : "acts";
        sc.plan = Math.max(sc.plan, sc.beats + 1);
        if (!usable(S, sc, actDef(sc.act === "talk" ? "kiss" : sc.act))) pickAct(ctx, true);
        return beat(ctx);
      }
      if (what === "take") {
        if (sc.script) return sc.lines.push({ key: vary(ctx, `script.${sc.script}.no.1`), params: name(who) }), hers(); // 08.12: not in a scenario
        // B-10: the takeover is a contest with her power, no new scale
        const ok = ctx.rng.chance(clamp(0.7 - h.power / 120 + (h.mood > 0 ? 0.1 : 0), 0.1, 0.9));
        if (ok) (sc.lead = "him"), (sc.hisSince = S.now);
        // L-5: Ingrid's hidden side - after he has taken the lead from her a few times, once she gives in wholly and likes it
        if (ok && who === "ingrid") {
          S.flags.ingridTaken = (S.flags.ingridTaken ?? 0) + 1;
          if (S.flags.ingridTaken >= 4 && S.firsts.ingrid_switch === undefined) (S.firsts.ingrid_switch = S.now), (h.mood = clamp(h.mood + 15, -100, 100)), (h.favor = clamp(h.favor + 10, -100, 100)), sc.lines.push({ key: "hidden.ingrid" });
        }
        else h.sway = clamp(h.sway + 1, -15, 15);
        { const tk = ok ? "sc.take.ok" : "sc.take.no"; sc.lines.push({ key: `${tk}.${who}` in castleRu ? vary(ctx, `${tk}.${who}`) : vary(ctx, tk), params: name(who) }); } // 07.12 night: Isolde does not "laugh and put everything back"
        return ok ? undefined : hers();
      }
      if (what === "change") {
        h.favor -= h.mood < -8 ? 15 : 3; // B-3
        sc.lines.push({ key: "sc.change", params: name(who) });
        pickAct(ctx, true);
        return beat(ctx);
      }
      // "stop": his word, unless a clause, her access or her power makes it unheard (K-21)
      if (ruleHolder(S, "no_refuse") === who || (S.contract.access[who] === "any" && ctx.rng.chance(0.5))) {
        sc.lines.push({ key: "sc.stop.no", params: name(who) });
        return hers();
      }
      finish(ctx, "stopped");
    }

  api.invariants.add("scene", (s) => {
    const S = cs(s), sc = S.scene;
    if (!!sc !== (S.flags.inScene === 1)) return "scene flag and scene state disagree";
    if (sc && sc.phase === "after" && !sc.end) return "scene is over but has no resolution";
    if (sc && s.where[sc.who] !== s.where[HERO]) return "the heroine of the scene is not with him";
    return null;
  });
}
