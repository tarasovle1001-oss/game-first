// 07.12 (playtest 77, #43 #23 #60): a line must agree with what her body is doing right now. Lines that need her hand on him
// are said only in acts where her hand is on him; while her mouth is busy she does not talk (unless the line says she stops to say it).
import { ru as castleRu } from "../locale/ru";
import type { CastleState } from "../state";

/** Acts where one of her hands is on him (or in him). */
export const HAND_ACTS = new Set([
  "hands", "edging", "tease_denial", "ignore_handjob", "soft_play", "fingers_in", "prostate_stroke", "dildo_him_stroke", "milking_couch", "cage_milk", "toy_in", "fisting",
  "stretch_course", "breast_hug", "herbal_bath", "bedrest", "mutual_touching", "precum_collect", "exam", "bath_together", "cage_check", "chastity",
  "g_four_hands", "g_hold_handjob", "g_handjob_whisper", "g_lazy_two", "g_watch", "g_bath_two", "g_edge_turns", "g_edge_vs_deny", "g_tied_two", "g_order_obey", "g_exam_assist", "g_three", "g_bj_finger",
]);
/** Acts where her mouth is busy with him. */
export const MOUTH_ACTS = new Set(["oral_him", "deepthroat", "sixty_nine", "rimming_him", "g_double_bj", "g_hold_bj", "g_bj_rim", "under_table"]);
/** Lines that speak of her hand on him (checked by hand from the texts, 07.12). */
const HAND_KEYS = new Set([
  "v.ingrid.beat.high.2", "v.ingrid.edge.high.1", "v.isolde.edge.high.2", "v.lissa.edge.mid.1", "v.lissa.edge.mid.2", "v.marta.beat.mid.4", "v.marta.edge.low.1", "v.marta.edge.high.2",
  "v.veda.beat.low.2", "v.veda.edge.mid.2", "sc.flowh.marta.mid.5", "sc.flowh.veda.mid.6", "sc.flowh.veda.mid.1", "sc.cool.marta.1", "sc.cool.marta.2", "sc.cool.lissa.1",
]);
/** Acts where her face is far from his (her mouth below, or his face under her): no "growls into your neck", no "kisses your temple". */
const FACE_AWAY = new Set(["oral_him", "deepthroat", "sixty_nine", "rimming_him", "facesit", "oral_her", "rimming_her", "worship", "feet", "foot_worship", "kneel_serve", "g_double_bj", "g_hold_bj", "g_bj_rim", "g_facesit_stroke", "g_facesit_toy", "g_serve_stroke", "under_table", "titfuck"]);
const NEAR = /в шею|твою шею|в губы|целует тебя|целует твою|мочк|на ухо|тебе в плечо|в плечо|лбом к|в висок|дышит тебе в лицо|тебе в рот/i;
const HER_LINE = /^(v\.|sc\.flowh\.|sc\.cool\.|sc\.edge\.|sc\.shift\.)/;
const PENIS_DIRECT = /у основания|берёт тебя в (кулак|руку|рот|ладон)|зажимает тебя (между|ступн)|дрочит|головк|сжимает (тебя|член)|обхватывает (тебя|член)|ствол|член[а-я]* в (её )?(ладон|кулак|руке)/i;
const STOPS = /останавлива|отрывается|выпускает|отстраняется|поднимает голову|переводит дух/i;

// ---- 09.12 day (castle-121, playtest 120): the scene itself, not only the act, decides what may be said. Set by the castle systems at the start of
// every action; read by fitsAct, which every line picker already calls.
let NOW: CastleState | null = null;
export const setFitState = (S: CastleState | null) => void (NOW = S);
/** Alexey 09.12: everything with feet only when "feet" is written in her contract. */
export const FOOT_RX = /ступн|туфл|подошв|пальц(ами|ы|ах) ног|ногой (под|по |меж|к тебе)|ноги в чулках|носок (туфл|сапог)|целуешь (ей )?ног/i;
export const hasFeet = (S: CastleState, who: string) => S.contract.clauses.some((c) => c.her === who && c.id === "feet");
const WHO_RX = /\.(marta|ingrid|lissa|isolde|veda)\./;
/** Poses that the picture fixes: her back to him / face to face (the plain sex frame is missionary, anal from behind). */
export const BACK_POSE = new Set(["doggy", "prone_bone", "spoon_sex", "window_doggy", "reverse_ride", "mirror_watch_hj", "whisper_hj", "anal_her"]);
const FACE_POSE = new Set(["missionary_lock", "legs_shoulders", "table_sex", "counter_sex", "desk_sex_her", "library_table", "stand_carry", "sex", "lotus", "ride_face_hold"]);
const NOT_BACK = /ты сверху|обнимает тебя ногами|обхватывает тебя ногами|обвивает тебя ногами|смотрит тебе в глаза|в глаза|лицом к лицу|глядя на тебя снизу|на спине под тобой|ложится на спину|смеётся тебе в шею|в шею/i;
const NOT_FACE = /на живот|лицом в подушк|на четвереньк|встаёт сзади|сзади|спиной к тебе|грудью в постель|через плечо|оглядывается/i;
/** He cannot move (her spell, ropes): no line where his hands or hips do something. */
const HIS_MOVE = /ты (гладишь|целуешь|ласкаешь|трогаешь|берёшь|двигаешься|подаёшься|сверху|входишь|переворачиваешь|перехватываешь|тянешься|обнимаешь|прижимаешь|сжимаешь (её|ей))|твои пальцы|вы ласкаете друг друга|сбиваетесь с ритма по очереди|ты не останавливаешься/i;
/** When he leads, she does not "decide it is time" or "take him over". */
const SHE_DRIVES = /всё решает она|решает, что пора|берётся за тебя всерьёз|ведёт тебя к концу|не даёт передышки|ты пробуешь взять верх|прижимает тебя обратно|меняет правила/i;
/** A handjob in words only while her hand is on him. */
const HAND_WORDS = /двигает рукой|хватк[аиу]|в кулак|кулаком|ладонь .{0,12}скользит по тебе|обеими ладошками|берёт тебя в руку|рука не сбивается|руки не сбиваются/i;

/** May this line be said while she is doing `act`? */
export function fitsAct(key: string, act: string | undefined, caged = false): boolean {
  if (NOW) { try { if (!sceneFits(NOW, key, act)) return false; } catch { NOW = null; } } // a state from an earlier action is no longer readable
  // 07.12 night (play.ts, under the heel: Marta "squeezes you at the base" of a locked belt): in the belt no line takes his penis in hand, unless it speaks of the belt
  if (caged && /^(v\.|sc\.)/.test(key) && PENIS_DIRECT.test(castleRu[key] ?? "") && !/пояс|клетк|прут/i.test(castleRu[key] ?? "")) return false;
  if (!act || act === "talk") return !HAND_KEYS.has(key);
  if (HAND_KEYS.has(key) && !HAND_ACTS.has(act)) return false;
  const text = castleRu[key] ?? "";
  if (FACE_AWAY.has(act) && /^(v\.|sc\.flow)/.test(key) && NEAR.test(text)) return false;
  if (MOUTH_ACTS.has(act) && HER_LINE.test(key) && text.includes("\"") && !STOPS.test(text)) return false;
  // 07.12 night (play.ts: Ingrid on his lap "sits back, wiping her mouth"): a line about her mouth having been on him only after her mouth was on him
  if (!MOUTH_ACTS.has(act) && act !== "kiss" && HER_LINE.test(key) && /утира[а-я]* (рот|губы)|облизывает губы|изо рта/i.test(text)) return false;
  return true;
}
/** The act of the running scene, if `who` is in it. */
export const sceneAct = (S: CastleState, who: string): string | undefined => (S.scene && (S.scene.who === who || S.scene.others.includes(who as never)) ? S.scene.act : undefined);

/** The checks that need the state: feet, his bonds, the pose of the picture, who leads (castle-121). */
function sceneFits(S: CastleState, key: string, act: string | undefined): boolean {
  const text = castleRu[key] ?? "";
  if (!text || !/^(v\.|sc\.|pv\.|script\.|heat\.|cumfx\.|pmom\.|pester\.)/.test(key)) return true;
  const sc = S.scene, who = WHO_RX.exec(key + ".")?.[1] ?? sc?.who;
  if (who && FOOT_RX.test(text) && !hasFeet(S, who) && !/^(sc\.feet|sc\.lazy_hump|sc\.worship|pv\.(stocking_fj|dinner_fj|huge_fj|tiny_fj|foot_wash|shoe_kiss|boot_lace|footrest))/.test(key)) return false;
  if (!sc) return true;
  if ((sc.frozen || sc.bound || S.hero.bound) && HIS_MOVE.test(text)) return false;
  if (sc.lead === "him" && SHE_DRIVES.test(text)) return false;
  if (act === "oral_him" && /целиком|до (самого )?горла|до основания/i.test(text)) return false; // castle-121 (#17): that is deepthroat
  if (act && !HAND_ACTS.has(act) && HAND_WORDS.test(text) && !/^sc\.(hands|ignore_handjob|fist_hump)/.test(key)) return false;
  const pose = sc.pv && sc.pv.act === act ? sc.pv.key ?? act : act;
  if (pose && BACK_POSE.has(pose) && NOT_BACK.test(text)) return false;
  if (pose && FACE_POSE.has(pose) && NOT_FACE.test(text)) return false;
  return true;
}
