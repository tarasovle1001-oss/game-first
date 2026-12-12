// What the screen shows, derived from state every time (B-25, B-26, S-14). Nothing here changes the game.
import type { GameState } from "@tc/core";
import { PIC_HAVE } from "./content/pics";
import { CLOTHED_SCENES } from "./content/dress";
import { hasFeet } from "./systems/fit";
import { cs, HERO, HEROINES, hourOf as _hour, type CastleState, type HeroineId, type SceneState } from "./state";

/** B-25: who is in focus - talking to him or coming to him > in his room > wants him more. He is never the main picture. */
export function focusOrder(state: GameState): HeroineId[] {
  const S = cs(state);
  const score = (id: HeroineId) => {
    const h = S.her[id];
    return (S.moment && S.moment.until > S.now && S.moment.who.includes(id) ? 900 : 0) + (S.prompt && (S.prompt as { who?: string }).who === id ? 1000 : 0) /* castle-142 (#58 "I talk to Isolde - the main frame is Lissa"): whoever he is answering */ + (S.side.some((x) => x.who.includes(id)) ? 800 : 0) + (S.hero.task && TASK_DUO[S.hero.task.id] === id ? 850 : 0) /* castle-125 (#70): the one he works with */ + (h.intent === "coming" ? 300 : 0) + (state.where[id] === state.where[HERO] && h.doing !== "sleep" ? 600 : 0) /* castle-125 (#65): next to him beats on her way */ + h.desire;
  };
  return [...HEROINES].sort((a, b) => score(b) - score(a));
}
/** castle-140: moments she makes from somewhere else - their frame stays though she is not in his room */
const FAR_MOMENT = /(^|_)(linked_toy|unseen_touch|tied_left|puppet_hands|hypno_phantom|potion_sleep|night_|morning_|apron_breakfast)/;
const TASK_DUO: Record<string, string> = { duo_marta: "marta", duo_ingrid: "ingrid", duo_lissa: "lissa", duo_isolde: "isolde", duo_veda: "veda" };
// S-14: her mood and desire are shown in words, favor by steps without the number
export const moodWord = (v: number) => (v <= -30 ? "angry" : v <= -8 ? "cold" : v < 8 ? "even" : v < 30 ? "warm" : "glad");
export const desireWord = (v: number) => (v < 25 ? "calm" : v < 50 ? "thinking" : v < 75 ? "wants" : "burning");
export const favorWord = (v: number) => (v <= -20 ? "owed" : v < -5 ? "cool" : v < 15 ? "even" : v < 50 ? "warm" : "fond");

/** W-1, W-6: what she has on right now. Derived, never stored: nude in a scene, home clothes when she rests, the dress he gave her when she is in a good mood (every other day), work clothes otherwise. */
/** castle-142: the days she wears the dress he gave her (when in a good mood, every other day) - the same rule as her portrait */
export const giftDay = (S: CastleState, id: HeroineId) => !!S.her[id].gown && S.her[id].mood >= 8 && (Math.floor(S.now / 1440) + id.length) % 2 === 0;
export function outfit(state: GameState, id: HeroineId): "nude" | "home" | "gift" | "work" {
  const S = cs(state), h = S.her[id], sc = S.scene;
  if ((sc && (sc.who === id || sc.others.includes(id)) && sc.act !== "talk") || S.side.some((x) => x.who.includes(id))) return "nude";
  if (["sleep", "rest", "evening", "toilette"].includes(h.doing)) return "home";
  if (giftDay(S, id)) return "gift";
  return "work";
}

/**
 * Picture keys (the 6th topic of the design): what to show for a heroine right now, most specific first.
 * A pack is a folder of files named `<key>.png`, more frames `<key>~2.png` .. `<key>~6.png`, finish frames `<key>~cum.png`, `<key>~cum2.png` next to the game; a missing file falls back to the next key and then to the plain card.
 * Scene with him: `<her>_<act>` by the act's id in the sheet "Акты и сцены". Her own scene: `<her>_her_solo`, a pair: `y_<kind>`. Otherwise a portrait: `<her>_work` / `<her>_nude` / `<her>_rest` (home clothes) / `<her>_gift` (the dress he gave).
 */
/** 08.12 night: the pictures chat drew "he sleeps on" frames too (pack_new: night_sleep_bj, _hj, _ride, _tj, _facesit, _fj, _kiss_body) - a fallback for a night act without its own night frame. */
/** 09.12 night: night frames under another name (night_kiss for kissing), and the morning ones - she is already on him when he wakes, the tip of her tongue in the morning, the whisper on the edge, tied in his sleep. */
const NIGHT_NAME: Record<string, string> = { kissing: "kiss" };
function nightExtra(S: CastleState, sc: SceneState, base: string): string[] {
  const h = _hour(S.now), morning = h >= 5 && h < 11, out: string[] = [];
  // two of them by his bed at night (pack_new g_night_*): whoever walked in stays
  if (sc.others.length) {
    const g: Record<string, string> = { blowjob: "g_night_two_bj", deepthroat: "g_night_two_bj", riding: "g_night_ride_hand", sex: "g_night_ride_hand", handjob: "g_sandwich_hj", kissing: morning ? "g_night_wake_two" : "g_night_sandwich", edging: "g_bed_two_tease", tease_denial: "g_bed_two_tease" };
    out.push(g[base] ?? "g_night_sandwich");
  }
  const first = (sc.seen ?? []).find((x) => x.startsWith("act:"));
  if (sc.bound && (!first || first === `act:${sc.act}`)) out.push("night_sleep_tie");
  if (morning && ["riding", "sex", "thigh_ride", "grinding"].includes(base)) out.push("night_wake_ride");
  if (morning && ["blowjob", "kissing"].includes(base)) out.push("night_sleep_lick");
  if (["edging", "tease_denial", "handjob"].includes(base) && (sc.started % 3 === 0)) out.push("night_whisper_edge");
  return out;
}
const SLEEP_ALT: Record<string, string[]> = {
  blowjob: ["sleep_bj", "sleep_69", "sleep_kiss_body"], deepthroat: ["sleep_bj", "sleep_69"], sixty_nine: ["sleep_69", "sleep_bj"], handjob: ["sleep_hj", "sleep_cuddle_hj", "sleep_thighs"], ignore_handjob: ["sleep_hj", "sleep_cuddle_hj"],
  edging: ["sleep_cuddle_hj", "sleep_hj"], tease_denial: ["sleep_cuddle_hj", "sleep_hj"], riding: ["sleep_ride", "sleep_reverse", "sleep_grind"], sex: ["sleep_ride", "sleep_reverse"], thigh_ride: ["sleep_thighs", "sleep_grind", "sleep_ride"],
  grinding: ["sleep_grind", "sleep_ride"], titfuck: ["sleep_tj"], facesitting: ["sleep_facesit"], cunnilingus: ["sleep_facesit", "sleep_hand_use"], footjob: ["sleep_fj"], lazy_hump: ["sleep_fj"], kissing: ["sleep_kiss_body", "sleep_cuddle_hj"], breast_play: ["sleep_kiss_body", "sleep_tj"],
  prostate: ["sleep_prostate", "sleep_toy_in"], prostate_stroke: ["sleep_prostate"], dildo_him: ["sleep_toy_in", "sleep_prostate"], masturbate_show: ["sleep_use_toy", "sleep_hand_use"], him_touch: ["sleep_hand_use"], fingering: ["sleep_hand_use"], measure: ["sleep_measure"], chastity: ["sleep_cage_on"],
};
/** castle-138 (Alexey 11.12: "more scenes where he sleeps on"): he did not wake - the frames where he sleeps come first, one of them for the whole scene (by the scene's start), the half-awake night frame after them. */
function sleepKeys(sc: SceneState, base: string): string[] {
  const all = (SLEEP_ALT[base] ?? []).filter((k) => hasPic(sc.who, `night_${k}`));
  if (!all.length) return [];
  const i = h32(`${sc.started}:${base}`) % all.length;
  return [...all.slice(i), ...all.slice(0, i)].map((k) => `night_${k}`);
}
export function pictureKeys(state: GameState, id: HeroineId, sheetId: (act: string) => string): string[] {
  const S = cs(state), sc = S.scene, h = S.her[id];
  // 08.12 night: a scene in the night (she woke him) asks first for its night frame - in bed, in the dark, he half asleep - then the day one
  if (sc && (sc.who === id || sc.others.includes(id)) && sc.act !== "talk") {
    const base = sheetId(sc.act), came = sc.phase === "after" && ["full", "early", "handsfree", "own", "ruined"].includes(sc.end ?? "");
    // 09.12 night: after he came the finish frame she chose goes first; while it goes on - the act's variant for this place and state
    const gift = !sc.watch && giftDay(S, sc.who), open0 = sc.openPic && sc.beats <= 1 ? (gift && hasPic(sc.who, `${sc.openPic}_gift`) ? `${sc.openPic}_gift` : sc.openPic) : undefined;
    const fin = sc.phase === "after" && sc.cuddled ? "after_cuddle" : came ? finishPic(S, sc, base) : open0, v = sc.watch ? undefined : sc.pv && sc.pv.act === sc.act ? sc.pv.key : undefined; // castle-121: the variant chosen with its line, not a new guess
    // castle-142: once they are undressed, the naked version of a frame drawn with her dressed goes first (<key>_n, generated 12.12)
    const nv = (k: string) => (sc.undressed ? (hasPic(sc.who, `${k}_n`) || hasPic(sc.who, `${k}_n~cum`) ? [`${sc.who}_${k}_n`] : []) : gift && hasPic(sc.who, `${k}_gift`) ? [`${sc.who}_${k}_gift`] : []); // castle-142: still dressed and in his gift - the gift frame
    // castle-143 (playtest 142 #76 "it says on her face, the frames show only the edge"): when the act has no finish frames of its own, the frame of where he came goes before it
    const ownCum = (k?: string) => !!k && hasPic(sc.who, `${k}~cum`);
    const earlyFin = came && !sc.watch && !TOY_FIN.has(sc.act) && !fin && !ownCum(v) && !ownCum(base) && sc.end !== "ruined";
    return [...(fin ? [`!${sc.who}_${fin}`] : []), ...(!sc.watch && sc.bed && (_hour(S.now) >= 22 || _hour(S.now) < 6) && hasPic(sc.who, `night_${NIGHT_NAME[base] ?? base}`) ? [`${sc.who}_night_${NIGHT_NAME[base] ?? base}`] /* castle-161 (#95 #96): woken at night in his bed - the night frame of the act, the same dress all the scene */ : []), ...(sc.watch ? [...nightExtra(S, sc, base).map((k) => `${sc.who}_${k}`), ...sleepKeys(sc, base).map((k) => `${sc.who}_${k}`), `${sc.who}_night_${NIGHT_NAME[base] ?? base}`, ...(base === "riding" ? [`${sc.who}_night_ride`] : []), ] : []), ...(v ? [...nv(v), `${sc.who}_${v}`] : []), ...(earlyFin ? finFallback(sc).flatMap((k) => [...nv(k), `${sc.who}_${k}`]) /* castle-148 (audit: after spank the hands-free finish showed her plain handjob): undressed - the naked version of the finish frame first */ : []), ...nv(base), `${sc.who}_${base}`, ...(SIMILAR[base] ? [`${sc.who}_${SIMILAR[base]}`] : []), ...(came && !TOY_FIN.has(sc.act) && !earlyFin ? finFallback(sc).map((k) => `${sc.who}_${k}`) : []), `${id}_nude`, `${id}_work`];
  }
  // castle-140 (#14 "Lissa is in the village already - and the frame still has her at the table with me"): a moment with her is shown while she is still with him (what she does from afar keeps its frame)
  if (S.moment && S.moment.until > S.now && S.moment.who.includes(id) && (state.where[id] === state.where[HERO] || FAR_MOMENT.test(S.moment.key))) return [S.moment.key, `${id}_work`];
  const side = S.side.find((x) => x.who.includes(id));
  if (side) return side.who.length > 1 ? [`y_${side.kind}`, `${id}_nude`, `${id}_work`] : [`${id}_her_solo`, `${id}_nude`, `${id}_work`];
  // castle-121 (playtest 120 #13): asleep is not "resting" - her own sleep frame (P-01: not drawn yet), beside him in his bed the night frames, then home clothes
  if (h.doing === "sleep") return state.where[id] === "bedchamber" ? [h.mood <= -8 ? `${id}_night_cold_back` : `${id}_night_sleeping`, `${id}_sleep`, `${id}_rest`] : [`${id}_sleep`, `${id}_rest`, `${id}_work`]; // castle-130: in his bed - beside him; in hers - alone (the new _sleep frames)
  if (h.doing === "rest" || h.doing === "evening") return [`${id}_rest`, `${id}_work`];
  const gift = outfit(state, id) === "gift";
  if ((h.doing === "withHim" || h.doing === "coming") && h.desire >= 50) return [...(gift ? [`${id}_gift`] : []), `${id}_wants_him`, `${id}_work`]; // castle-121 (#2): just after him, calm - not the "wants you" frame
  return gift ? [`${id}_gift`, `${id}_work`] : [`${id}_work`];
}

/** B-7: which frame of a key to show. `tick` grows while the scene goes on (a new frame every 3 moments, another set on each round); `cum` - the scene resolved with him coming, the finish frames go first. */
export function pictureMoment(state: GameState, id: HeroineId): { tick: number; cum: boolean; hot: boolean; nude: boolean } {
  const S = cs(state), sc = S.scene;
  if (!sc || (sc.who !== id && !sc.others.includes(id))) return { tick: Math.floor(S.now / 30), cum: false, hot: false, nude: false }; // castle-125 (#70)
  const came = sc.phase === "after" && ["full", "early", "handsfree", "own", "ruined"].includes(sc.end ?? "");
  // 05.12 (Alexey: "c3 - precum and strings, cum only on his orgasms"): the peak frames `~hot` while he is close (80+) and has not come yet
  return { tick: Math.floor(sc.beats / 4) + (sc.round - 1) * 2, cum: came, hot: !came && sc.phase !== "after" && S.hero.arousal >= 80, nude: !!sc.undressed && !sc.watch && !(sc.bed && (_hour(S.now) >= 22 || _hour(S.now) < 6)) }; // castle-145: a night frame is what she wore to his bed - no dress filter while he sleeps
}

// ---------------------------------------------------------------------------------------------------------------------------------
// 09.12 night (castle-109, Alexey: "завести в игре сцены под одобренные картинки из pack_new"): picture variants of an act.
// The same act can be drawn in another place, pose or dress (towel_hj in the bath, counter_sex in the kitchen, stocks_bj while he is
// left tied, tiny_* after the shrinking potion). One variant per act of a scene, fixed by a hash of the scene and the act (no state):
// conditioned variants that fit right now weigh 2, the plain ones 1, the act's own frame 1.5. The key falls back to the act's frame
// when this heroine has no frame for the variant (the screen probes the files). A variant may carry one line `pv.<variant>.N`.
type When = (S: CastleState, sc: SceneState) => boolean;
const R = (...rooms: string[]): When => (_S, sc) => rooms.includes(sc.room);
const NIGHT: When = (S) => { const h = _hour(S.now); return h >= 21 || h < 5; };
const MORN: When = (S) => { const h = _hour(S.now); return h >= 5 && h < 11; };
const EVE: When = (S) => { const h = _hour(S.now); return h >= 18; };
const TIED: When = (S, sc) => !!S.hero.bound || (!!sc.bound && !sc.frozen);
const LEFT: When = (S) => !!S.hero.bound; // K-17: he was left tied, she came to him (the "hall" frames)
const FROZEN: When = (_S, sc) => !!sc.frozen;
const SMALL: When = (S) => S.hero.size === 0 || (S.effects.sug_tiny ?? 0) > S.now; // castle-139: under her suggestion he SEES it tiny
const BIG: When = (S) => S.hero.size === 2;
const and = (...w: When[]): When => (S, sc) => w.every((f) => f(S, sc));
const DUNGEON = R("quiet", "storeroom", "guardroom", "armory"), BEDS_ = R("bedchamber", "isolde_rooms"), CHAIRS = R("study", "salon", "library", "kitchen", "quiet"), POSTS = R("quiet", "yard", "guardroom", "hall");
const KEEN: When = (S) => (S.effects.keen_front ?? 0) > S.now, DOSED: When = (S) => ["heat", "full_cup", "size_up", "keen_front"].some((e) => (S.effects[e] ?? 0) > S.now);
const NOTTIED: When = (S, sc) => !S.hero.bound && !sc.bound;
const GROUP2: When = (_S, sc) => sc.others.length >= 2;
// castle-133: her face on his size goes by her character and mood (Alexey 11.12: "delight on the huge one, contempt / boredom on the tiny one" - an axis of her emotions, not separate scenes)
const her_ = (...who: string[]): When => (_S, sc) => who.includes(sc.who);
const SOUR: When = (S, sc) => S.her[sc.who].mood < 0, SWEET: When = (S, sc) => S.her[sc.who].mood > 0;
const or = (...w: When[]): When => (S, sc) => w.some((f) => f(S, sc));
const FX = (id: string): When => (S) => (S.effects[id] ?? 0) > S.now;
const CAST: When = (S) => !!S.flags.cast, BLOOM: When = (S, sc) => (S.effects[`bloom_${sc.who}`] ?? 0) > S.now, MID: When = (S) => S.hero.size === 1;
const SCORN = and(SMALL, or(her_("isolde", "marta"), SOUR)), MOCK = and(SMALL, or(her_("lissa", "ingrid"), SWEET)), PITY = and(SMALL, her_("veda", "lissa"), (S, sc) => S.her[sc.who].mood >= 0);
type PV = [string, When?];
export const PICVAR: Record<string, PV[]> = {
  handjob: [["potion_glow", KEEN], ["towel_hj", R("bath")], ["towel_handjob", R("bath")], ["wash_him", R("bath")], ["hair_wash_hj", R("bath")], ["sauna_hj", R("bath")], ["oil_hj", R("infirmary", "bath")], ["apron_hj", R("kitchen")], ["corset_hj", R("bedchamber", "isolde_rooms")], ["robe_hj", and(R("bedchamber"), MORN)], ["mirror_watch_hj", R("bedchamber", "isolde_rooms")], ["lap_pillow_hj", R("salon", "quiet", "bedchamber")], ["gloves_hj"], ["whisper_hj", NOTTIED], ["xcross_hj", and(TIED, R("quiet"))], ["stocks_hj", LEFT], ["hall_pillar_hj", LEFT], ["hall_bench_hj", LEFT], ["hall_para_hj", FROZEN], ["wall_hole_hj", R("storeroom", "servants")], ["para_chair", FROZEN], ["tiny_fingers", SMALL], ["time_stop_hj", FROZEN], ["tiny_bored_hj", SMALL], ["tiny_pinky", MOCK], ["huge_two_hands", BIG], ["huge_measure_forearm", and(BIG, SWEET)], ["huge_awe", BIG], ["library_shh_hj", R("library")], ["potion_numb", FX("numb_front")], ["birch_hj", and(NOTTIED, BEDS_)], ["freeze_undress", FROZEN], ["hourglass_hj"], ["reward_oil_hj", (_S, sc) => sc.mode === "reward"]],
  ignore_handjob: [["reading_hj", R("library", "study", "salon")], ["tiny_fingers", SMALL]],
  blowjob: [["servant_kneel_lap", R("salon", "study", "hall", "gallery")], ["breakfast_bj", and(R("kitchen", "salon"), MORN)], ["desk_order_bj", R("study")], ["wall_hole_bj", R("storeroom", "servants")], ["stocks_bj", LEFT], ["hall_pillar_bj", LEFT], ["hall_bench_bj", LEFT], ["hall_para_bj", FROZEN], ["paralyzed_chair_bj", FROZEN], ["chained_wall_bj", and(TIED, DUNGEON)], ["huge_bj", BIG], ["tiny_bj", SMALL], ["huge_kiss_tip", BIG], ["huge_cant_fit", BIG], ["bath_bj", R("bath")], ["freeze_bj", FROZEN], ["tied_bed_bj", and(TIED, BEDS_)]],
  deepthroat: [["chained_wall_bj", and(TIED, DUNGEON)]],
  riding: [["amazon"], ["reverse_ride"], ["lotus"], ["ride_face_hold"], ["ride_pin", TIED], ["blind_ride", TIED], ["apron_ride", R("kitchen")], ["corset_ride", R("bedchamber", "isolde_rooms")], ["garter_ride", R("bedchamber", "salon")], ["robe_ride", and(R("bedchamber"), MORN)], ["tub_ride", R("bath")], ["fireplace_ride", and(R("salon", "hall", "bedchamber"), EVE)], ["throne_ride", R("hall", "gallery")], ["stairs_ride", R("stairs")], ["chained_wall_ride", and(TIED, DUNGEON)], ["hall_pillar_ride", LEFT], ["hall_bench_ride", LEFT], ["hall_para_ride", FROZEN], ["para_ride", FROZEN], ["tiny_ride", SMALL], ["sleep_mask_ride", TIED], ["tiny_ride_bored", SMALL], ["tiny_slip_out", SMALL], ["huge_ride", BIG], ["huge_ride_bliss", BIG], ["sauna_ride", R("bath")], ["freeze_backride", FROZEN], ["tied_bed_ride", and(TIED, BEDS_)], ["reward_praise_ride", (_S, sc) => sc.mode === "reward"]],
  sex: [["bath_sex", R("bath")], ["doggy"], ["spoon_sex"], ["prone_bone"], ["missionary_lock"], ["legs_shoulders"], ["stand_carry", NOTTIED], ["table_sex", R("kitchen", "salon", "study")], ["counter_sex", R("kitchen")], ["desk_sex_her", R("study")], ["library_table", R("library")], ["window_doggy", NIGHT], ["wall_pin_her", and(NOTTIED, R("stairs", "gallery", "storeroom"))]],
  sixty_nine: [["sixty_nine_side"]],
  // castle-142 (#61-63): the bath drawn for the acts that had no bath frame (round q21)
  footjob: [["stocking_fj"], ["dinner_fj", and(R("kitchen", "salon"), EVE)], ["huge_fj", BIG], ["tiny_fj", SMALL]],
  lazy_hump: [],
  titfuck: [["bath_titfuck", R("bath")], ["huge_tj", BIG], ["bloom_titfuck", BLOOM]],
  breast_play: [["breast_tease"]],
  breast_hug: [],
  cunnilingus: [["bath_cunni", R("bath")], ["limp_mouth_duty", FX("limp")], ["throne_cunni", R("hall", "isolde_rooms", "gallery")], ["standing_cunni", NOTTIED], ["cunni_lying"], ["under_skirt", and(NOTTIED, (S, sc) => !NIGHT(S, sc))]],
  facesitting: [["face_chair_read", R("library", "study", "salon")]],
  rimming_her: [["ass_worship"]],
  foot_worship: [["foot_wash", R("bath")], ["boot_lace", MORN], ["shoe_kiss"]],
  kneel_serve: [["hair_brush"], ["kneel_present"], ["kneel_beg", (S) => S.hero.arousal >= 70], ["human_chair"], ["human_table", R("salon", "hall", "study")], ["footrest_throne", R("hall", "isolde_rooms", "gallery")], ["boot_lace", MORN], ["kiss_hand"], ["beg_legs", (S) => S.hero.arousal >= 70]],
  serve_table: [["human_table"]],
  prostate: [["bath_prostate", R("bath")], ["oil_prostate", R("infirmary", "bath", "bedchamber")], ["stocks_prostate", LEFT], ["hall_pillar_prostate", LEFT], ["hall_bench_prostate", LEFT], ["hall_para_prostate", FROZEN], ["potion_keen_back", FX("keen_back")], ["birch_prostate", and(NOTTIED, BEDS_)]],
  prostate_stroke: [["oil_prostate", R("infirmary", "bath", "bedchamber")], ["stocks_prostate", LEFT], ["hall_bench_prostate", LEFT], ["hall_para_prostate", FROZEN]],
  cage_milk: [["table_milk", R("kitchen", "infirmary")]],
  milking_couch: [["table_milk", R("kitchen", "infirmary")], ["oil_prostate"], ["milk_stand", R("laboratory", "infirmary", "kitchen")], ["milk_journal"]],
  pegging: [["stocks_peg", LEFT], ["peg_face"]],
  dildo_him: [["stocks_peg", LEFT], ["front_ignored", SMALL], ["front_ignored"], ["cast_three"], ["cast_in_small", and(CAST, SMALL)], ["cast_in_mid", and(CAST, MID)], ["cast_in_big", and(CAST, or(BIG, MID))]],
  edging: [["bath_tease", R("bath")], ["potion_feather", KEEN], ["feather_tease", TIED], ["blindfold_tease", TIED], ["post_tease", and(TIED, POSTS)], ["wrists_bed", and(TIED, R("bedchamber", "isolde_rooms"))], ["potion_dry", FX("dry_lock")], ["huge_thighs", BIG]],
  tease_denial: [["bath_tease", R("bath")], ["potion_feather", KEEN], ["sph_compare_lover", SMALL], ["para_statue", FROZEN], ["sheer_robe_tease"], ["chair_tease_lap"], ["breast_tease"], ["feather_tease", TIED], ["blindfold_tease", TIED], ["spread_bed_fingers", and(TIED, BEDS_)], ["tied_chair_lap", and(TIED, CHAIRS)], ["tiny_ruler", SMALL], ["sph_note", SMALL], ["tiny_contempt", SCORN], ["tiny_laugh_point", MOCK], ["tiny_pity_pat", PITY], ["tiny_pinch_gesture", MOCK], ["tiny_toy_compare", SMALL], ["tiny_palm_hide", SMALL], ["magic_ropes", TIED]],
  masturbate_show: [["tied_watch_dildo", TIED], ["toy_watch"]],
  striptease: [["towel_drop", R("bath", "bedchamber")], ["sheer_robe_tease"], ["garter_tease"]],
  lap_sit: [["cockwarm_read", R("library", "study")], ["lap_grind"], ["chair_tease_lap"], ["tied_chair_lap", and(TIED, CHAIRS)]],
  grinding: [["lap_grind"], ["chair_tease_lap"]],
  thigh_ride: [],
  kissing: [["bath_kiss", R("bath")], ["bed_warm", R("bedchamber")], ["library_shelf_pin", R("library")]],
  him_touch: [["massage_her", R("bath", "bedchamber", "infirmary")], ["wash_her", R("bath")]],
  mutual_touching: [],
  cage_check: [["potion_glow", KEEN], ["chastity_unlock"], ["inspect_stand"], ["tiny_cage", SMALL], ["ruler_measure", SMALL]],
  chastity: [["tiny_cage", SMALL]],
  exam: [["inspect_stand"], ["ruler_measure"], ["huge_measure", BIG]],
  bath_together: [["wash_him"], ["wash_her"], ["paralyzed_bath", (_S, sc) => !!sc.frozen]],
  herbal_bath: [["wash_him"], ["paralyzed_bath", (_S, sc) => !!sc.frozen]],
  bedrest: [["para_bed", FROZEN], ["para_feed", FROZEN]],
  stretch_course: [], // by step of the ladder, see below
  // 09.12 night (castle-111): he strokes himself for her - on his back with his legs over his head, trying to reach himself (with the size potion he can)
  stroke_for_her: [["self_candle_solo"]],
  soft_play: [["limp_hj"], ["limp_bj"], ["limp_insert"], ["limp_angry", or(her_("isolde", "marta"), SOUR)], ["limp_laugh", or(her_("lissa", "ingrid"), SWEET)], ["limp_pity", and(her_("veda", "lissa", "marta"), (S, sc) => S.her[sc.who].mood >= 0)]],
  // two on one
  g_four_hands: [["g_potion_two", DOSED], ["g_two_hj"], ["g_three_hj", GROUP2], ["g_two_towel_hj", R("bath")], ["g_two_apron_hj", R("kitchen")], ["g_read_hj_two", R("library", "study")], ["g_tea_hj_two", R("salon")], ["g_kiss_two_hj"]],
  g_hold_handjob: [["g_kiss_two_hj"], ["g_sandwich_hj", R("bedchamber")]],
  g_handjob_whisper: [["g_sandwich_hj"]],
  g_double_bj: [["g_bj_two_kneel"], ["g_three_bj", GROUP2], ["g_lap_two_bj"]],
  g_hold_bj: [["g_lap_two_bj"]],
  g_feet_hold: [["g_feet_two"], ["g_feet_face_two"], ["g_feet_kiss_two"], ["g_wash_feet_two", R("bath")]],
  g_facesit_stroke: [["g_facesit_hj"]],
  g_ride_facesit: [["g_spitroast_her"], ["g_turns_ride"]],
  g_peg_bj: [],
  g_edge_vs_deny: [["g_sph_two", SMALL], ["g_sph_two_laugh", SMALL], ["g_tease_deny"], ["g_feather_two"], ["g_bed_two_tease"]],
  g_edge_turns: [["g_tease_deny"], ["g_feather_two"]],
  g_tied_two: [["g_tied_bed_two", BEDS_], ["g_tied_chair_two", CHAIRS], ["g_tied_watch_two"], ["g_two_lingerie_tied"]],
  g_watch: [["g_yuri_above"], ["g_ride_watch"]],
  g_exam_assist: [["g_inspect_two"], ["g_measure_two"]],
  g_key_dispute: [["g_cage_two"]],
  g_bath_two: [["g_bath_wash_two"], ["g_two_towel_hj"]],
  g_three: [["g_milk_two"], ["g_milk_table_two"]],
  g_lazy_two: [["g_two_hj"], ["g_read_hj_two", R("library", "study")]],
  g_order_obey: [["g_human_table_two"], ["g_inspect_two"]],
};
/** For acts whose frames a heroine may lack (pics-for-core-0912, "похожие акты"): show her frame of the near act. */
export const SIMILAR: Record<string, string> = { fist_hump: "ignore_handjob", giant_play: "potion_giant_her", massage_hump: "massage_her", oil_prostate: "prostate", stretch_1: "stretch_course", stretch_2: "stretch_course", stretch_3: "stretch_course" };
const SETUP = /^(servant_kneel_lap|cockwarm_read|table_milk|wall_hole|stocks|hall_|xcross|chained_wall|breakfast_bj|desk_order|desk_under|dinner_fj|library_ladder|throne_|footrest_throne|human_|time_stop|paralyzed_chair|para_|apron_|corset_|garter_|robe_|towel_|lace_dress|sheer_robe|gloves_|stocking_fj|g_two_towel|g_two_apron|g_tea_hj|g_stocks|g_hall|g_two_lingerie|sleep_mask|blind_ride|tied_chair|g_tied_chair|g_milk_table)/;
const CLOTHED_PIC = /^(under_skirt|freeze_undress|lap_grind|chair_tease_lap|bulge_|corridor_pin|grope_|reading_hj|servant_kneel_lap)/;
const BATH_PIC = /^(bath_|towel_|sauna_|tub_|wash_|hair_wash|paralyzed_bath)/;
const FOOT_PIC = /(^|_)(fj|foot|feet)(_|$)|stocking_fj|boot_lace|shoe_kiss|footrest|wash_feet/;
const DRESS_PIC = /^(corset_|garter_|sheer_robe|gloves_|lace_dress)/;
const LETTER: Record<string, string> = { marta: "m", ingrid: "i", lissa: "l", isolde: "z", veda: "v" };
/** 09.12: does she have a main frame of this key (content/pics.ts, generated from the pack)? */
export const hasPic = (who: string, key: string) => (PIC_HAVE[key] ?? "").includes(LETTER[who] ?? "?");
const h32 = (s: string) => { let x = 2166136261; for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619); return x >>> 0; };
/** The variant of the act now on screen (or undefined - the act's own frame). Pure: the same scene, act and moment give the same answer. */
const STAND_PIC = new Set(["hall_para_bj", "hall_para_ruined", "hall_para_prostate", "inspect_stand", "stand_carry", "wall_pin_her", "window_doggy", "standing_cunni", "corridor_pin", "milk_stand", "counter_sex", "table_sex", "desk_sex_her", "library_shelf_pin", "stairs_ride"]);
export function picVariant(S: CastleState, sc: SceneState, sheet: string): string | undefined {
  // Veda's stretching course is drawn by the step of the ladder (stretch_1..3, only Veda)
  // the giantess: the frame changes every two moments
  if (sheet === "giant_play") { const g = ["potion_giant_her", "giant_lick", "giant_finger", "giant_breast_squeeze", "giant_her_breast", "giant_her_foot"].filter((k) => hasPic(sc.who, k) && (!FOOT_PIC.test(k) || hasFeet(S, sc.who))); if (!g.length) return undefined; return g[(h32(`${sc.started}`) + Math.floor(sc.beats / 2)) % g.length]; }
  if (sheet === "stretch_course" && sc.who === "veda") return `stretch_${S.hero.stretch <= 2 ? 1 : S.hero.stretch <= 5 ? 2 : 3}`;
  // castle-138: Lissa "under his hypnosis" - the whole scene is drawn in her pretending frames
  if (S.flags.fake && sc.who === "lissa") { const f = ({ blowjob: "fake_bj", deepthroat: "fake_bj", titfuck: "fake_tj", riding: "fake_ride", sex: "fake_ride" } as Record<string, string>)[sheet]; if (f && hasPic("lissa", f)) return f; }
  const list = PICVAR[sheet];
  if (!list || !list.length) return undefined;
  const opts: { k?: string; w: number }[] = [{ w: 1.5 }];
  // a variant that sets the scene up (a hole in the wall, the stocks, under the table, her dress) only for the act the scene began with -
  // mid-scene it would be a jump from his bed into the stocks
  const inBed = !!sc.bed || (sc.room === "bedchamber" && (NIGHT(S, sc) || S.hero.asleep || !!sc.watch));
  const first = (sc.seen ?? []).find((x) => x.startsWith("act:")), atStart = !first || first === `act:${sc.act}`;
  for (const [k, when] of list) {
    if (!atStart && SETUP.test(k)) continue;
    if ((sc.undressed || !atStart) && CLOTHED_PIC.test(k)) continue;
    if (sc.undressed && CLOTHED_SCENES.has(k) && !hasPic(sc.who, `${k}_n`)) continue; // castle-142: a variant drawn with her dressed, and no naked version of it - the act's own frame instead // castle-140 (#16 #20 #31): a frame in clothes (under her skirt, undressing him, a grind on his lap) only while they are still dressed
    if (inBed && STAND_PIC.has(k)) continue; // castle-147 (night run: the night belt check said "stand straight" to him lying in bed): at night in his bed no standing variant
    if (FOOT_PIC.test(k) && !hasFeet(S, sc.who)) continue; // Alexey 09.12: feet only when written in her contract
    if (DRESS_PIC.test(k) && !S.her[sc.who].gown) continue; // lingerie and corsets only once he has bought her something to wear (playtest 120 #23)
    if (!hasPic(sc.who, k)) continue; // no frame of hers - no variant (and no line about a picture that is not there)
    if (!when) opts.push({ k, w: 1 }); else if (when(S, sc)) opts.push({ k, w: sc.room === "bath" && BATH_PIC.test(k) ? 6 : 2 }); } // castle-142 (#61-63): in the bath its own frames come first
  // a tied or frozen body has no place in a free pose, and a free one is not drawn in stocks
  const total = opts.reduce((a, o) => a + o.w, 0);
  let r = (h32(`${sc.started}:${sheet}:${sc.who}:${sc.round}`) % 10000) / 10000 * total;
  for (const o of opts) { if ((r -= o.w) < 0) return o.k; }
  return undefined;
}
/** After he came: what the finish is drawn as - the cum-as-a-thing frame she chose, the flood of the "full cup" potion, the cleanup while he slept. */
/** castle-126 (#98 #99): an act without its own finish frames still shows him coming - the frame of where he came (her hand, mouth, breasts, inside; hands-free - the prostate frames). */
/** castle-143 (playtest 142 #69 "it was not fingers - show the toy"): a toy in him ends on the toy's own frame, never the fingers' finish */
const TOY_FIN = new Set(["toy_in", "stretch_course", "dildo_him", "tied_toy", "linked_toy"]);
const FIN_FALLBACK: Record<string, string[]> = {
  fin_self_face: ["handjob"], fin_hand: ["handjob"], fin_switch_hand: ["handjob"], collect_jar: ["handjob"], fin_self: ["handjob"], fin_feet: ["footjob", "handjob"], fin_face: ["blowjob", "handjob"], fin_mouth: ["blowjob", "deepthroat"],
  fin_chest: ["titfuck", "handjob"], fin_inside: ["sex", "riding"], fin_back: ["massage_hump", "sex"], fin_thighs: ["thigh_ride", "handjob"], prostate_cum: ["prostate", "prostate_stroke"], fin_ass: ["anal", "sex"],
};
function finFallback(sc: SceneState): string[] {
  if (sc.end === "handsfree") return ["prostate", "prostate_stroke", "handjob"];
  return [...(FIN_FALLBACK[sc.finAt ?? ""] ?? []), "handjob"];
}
export function finishPic(S: CastleState, sc: SceneState, sheet: string): string | undefined {
  if (sc.cumPic) return sc.cumPic;
  if ((S.effects.full_cup ?? 0) > S.now) {
    const mouth = ["blowjob", "deepthroat", "sixty_nine"].includes(sheet), inside = ["riding", "sex", "anal"].includes(sheet);
    return mouth ? "flood_mouth" : inside ? (h32(`${sc.started}`) % 2 ? "flood_inside" : "flood_doggy") : "flood_milk";
  }
  return undefined;
}
