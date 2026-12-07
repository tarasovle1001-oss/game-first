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

/** May this line be said while she is doing `act`? */
export function fitsAct(key: string, act: string | undefined, caged = false): boolean {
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
