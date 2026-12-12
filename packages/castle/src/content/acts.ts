// What can happen inside a scene (B-1). Each act stands on a clause of the contract (K-1): not written in - she first offers to write it in (B-17).
import type { HeroineId } from "../state";

export interface ActDef {
  id: string;
  clause?: string; // the clause of the contract it stands on; when absent, the id itself is the clause
  sheet?: string; // its id in the sheet "Акты и сцены" (the key for pictures later)
  lines?: 1 | 2; // how many text lines it has (default 2)
  cond?: "cage" | "soft" | "passage" | "never" | "council"; // only when he is locked / soft / they are in a passage; "never" - a picture key for a moment outside the scene choice
  his?: boolean; // offered to him when he leads (B-10)
  only?: HeroineId; // an act of one heroine alone
  group?: boolean; // needs a second heroine in the scene (K-23)
  free?: boolean; // needs no clause: Veda's duty as the healer (H-07)
  room?: string; // only in this room
  futa?: boolean; // only while she is under the potion (H-16)
  zone: "penis" | "ass" | "her" | "none"; // S-11: which of his sensitivities it works on
  gain: number; // his arousal per beat
  hers: number; // her pleasure per beat (B-14)
  hard?: boolean; // needs him hard (B-20)
  femdom?: boolean; // not offered to him when he takes the lead (B-10)
  stretch?: number; // S-3: the lowest step of the ladder it needs
}
export const ACTS: ActDef[] = [
  { id: "kiss", zone: "none", gain: 4, hers: 4 }, { id: "hands", zone: "penis", gain: 12, hers: 2 }, { id: "oral_him", zone: "penis", gain: 16, hers: 3 },
  { id: "oral_her", zone: "her", gain: 5, hers: 15 }, { id: "vaginal", zone: "penis", gain: 15, hers: 11, hard: true }, { id: "edging", zone: "penis", gain: 14, hers: 4, femdom: true },
  { id: "feet", zone: "penis", gain: 10, hers: 3, femdom: true }, { id: "worship", zone: "her", gain: 4, hers: 8, femdom: true }, { id: "facesit", zone: "her", gain: 6, hers: 16, femdom: true },
  { id: "spank", zone: "ass", gain: 5, hers: 5, femdom: true }, { id: "fingers_in", zone: "ass", gain: 11, hers: 3, femdom: true }, { id: "toy_in", zone: "ass", gain: 12, hers: 4, femdom: true, stretch: 1 },
  { id: "pegging", zone: "ass", gain: 14, hers: 8, femdom: true, stretch: 3 }, { id: "fisting", zone: "ass", gain: 15, hers: 6, femdom: true, stretch: 10 },
  // --- synced with the sheet "Акты и сцены" (04.12): the acts of one heroine with him, rows 2-47 ---
  { id: "deepthroat", clause: "oral_him", zone: "penis", gain: 17, hers: 3 }, { id: "sixty_nine", clause: "sixty_nine", zone: "penis", gain: 12, hers: 12, his: true },
  { id: "titfuck", clause: "titfuck", zone: "penis", gain: 12, hers: 3 }, { id: "thigh_ride", clause: "thighs", zone: "penis", gain: 10, hers: 4, hard: true /* castle-161 (#89 "no thighs while he is soft") */ }, { id: "grinding", clause: "thighs", zone: "penis", gain: 9, hers: 8 },
  { id: "mutual_touching", clause: "hands", zone: "penis", gain: 9, hers: 9, his: true }, { id: "breast_play", clause: "kiss", zone: "her", gain: 4, hers: 7, his: true }, { id: "fingering", clause: "hands", zone: "her", gain: 4, hers: 12, his: true },
  { id: "sex", clause: "vaginal", zone: "penis", gain: 15, hers: 10, hard: true, his: true }, { id: "anal_her", sheet: "anal", clause: "anal_her", zone: "penis", gain: 16, hers: 7, hard: true, his: true },
  { id: "rimming_her", clause: "rim_her", zone: "her", gain: 5, hers: 12, femdom: true }, { id: "lap_sit", clause: "kiss", zone: "penis", gain: 8, hers: 4 },
  { id: "rimming_him", clause: "rim_him", zone: "ass", gain: 9, hers: 2, femdom: true }, { id: "prostate_stroke", clause: "in_and_stroke", zone: "ass", gain: 15, hers: 3, femdom: true },
  { id: "dildo_him_stroke", clause: "in_and_stroke", zone: "ass", gain: 16, hers: 4, femdom: true, stretch: 1 }, { id: "stretch_course", clause: "toy_in", zone: "ass", gain: 8, hers: 3, femdom: true, stretch: 0, only: "veda" },
  { id: "tease_denial", clause: "edging", zone: "penis", gain: 10, hers: 5, femdom: true }, { id: "chastity", clause: "edging", zone: "penis", gain: 8, hers: 4, femdom: true, cond: "cage" },
  { id: "cage_check", clause: "cage", zone: "none", gain: 6, hers: 3, femdom: true, cond: "cage" }, { id: "cage_milk", clause: "fingers_in", zone: "ass", gain: 10, hers: 3, femdom: true, cond: "cage" },
  { id: "ignore_handjob", clause: "hands", zone: "penis", gain: 8, hers: 0, femdom: true }, { id: "lazy_hump", clause: "feet", zone: "penis", gain: 9, hers: 1, femdom: true, hard: true }, { id: "fist_hump", clause: "hands", zone: "penis", gain: 9, hers: 1, femdom: true, hard: true }, // castle-121: "move yourself" against her sole (feet) or her still fist (hands)
  { id: "soft_play", clause: "hands", zone: "penis", gain: 5, hers: 3, femdom: true, cond: "soft" }, { id: "kneel_serve", clause: "kneel", zone: "none", gain: 3, hers: 4, femdom: true },
  { id: "corridor_pin", clause: "kiss", zone: "none", gain: 7, hers: 5, cond: "passage" },
  // 09.12 night (pack_new massage_her, massage_hump): he rubs oil into her back; after it she may rub herself on him between her buttocks and let him finish on her back
  // 09.12 night (pack_new giant_*, Alexey: "просто великанша"): under her giant potion the whole scene is one act - he is a toy in her hands
  { id: "giant_play", clause: "kiss", zone: "penis", gain: 12, hers: 6 },
  { id: "massage_her", clause: "kiss", zone: "her", gain: 3, hers: 7, his: true }, { id: "massage_hump", clause: "thighs", zone: "penis", gain: 11, hers: 6, hard: true },
  // sheet row 44: he serves her at table with a toy inside him
  { id: "serve_table", clause: "serve", zone: "ass", gain: 7, hers: 5, femdom: true, stretch: 1 },
  // sheet rows 41, 47, 92, 116, 120: moments outside the scene choice - text and a picture key, never picked as an act
  { id: "tied_left", clause: "bind_alone", zone: "ass", gain: 0, hers: 0, cond: "never", lines: 1 }, { id: "unseen_touch", clause: "kiss", zone: "penis", gain: 0, hers: 0, cond: "never", lines: 1 },
  { id: "flash", clause: "kiss", zone: "none", gain: 0, hers: 0, cond: "never", lines: 1 }, { id: "under_table", clause: "oral_him", zone: "penis", gain: 0, hers: 0, cond: "never", lines: 1 },
  { id: "g_under_table_two", clause: "two_on_one", zone: "penis", gain: 0, hers: 0, cond: "never", group: true, lines: 1 }, { id: "g_council_under", clause: "two_on_one", zone: "penis", gain: 9, hers: 3, cond: "council", group: true, femdom: true },
  // --- Veda's medical acts, rows 61-66 ---
  { id: "exam", zone: "none", gain: 5, hers: 2, only: "veda", free: true }, { id: "milking_couch", clause: "fingers_in", zone: "ass", gain: 12, hers: 2, only: "veda", femdom: true },
  { id: "precum_collect", clause: "edging", zone: "penis", gain: 12, hers: 3, only: "veda", femdom: true }, { id: "bedrest", clause: "bind", zone: "penis", gain: 9, hers: 3, only: "veda", femdom: true },
  { id: "breast_hug", clause: "hands", zone: "penis", gain: 11, hers: 5, only: "veda" }, { id: "herbal_bath", clause: "hands", zone: "penis", gain: 10, hers: 4, only: "veda", room: "bath" },
  // --- shows and small things, rows 78-93 ---
  { id: "stroke_for_her", clause: "stroke_order", zone: "penis", gain: 11, hers: 5, femdom: true }, { id: "masturbate_show", clause: "kiss", zone: "none", gain: 7, hers: 13 },
  { id: "striptease", clause: "kiss", zone: "none", gain: 6, hers: 3 }, { id: "him_touch", clause: "kiss", zone: "her", gain: 3, hers: 5, his: true }, { id: "bath_together", clause: "kiss", zone: "penis", gain: 9, hers: 8, room: "bath" },
  // --- body changes, rows 133-134 (H-16) ---
  { id: "futa_her", clause: "futa", zone: "her", gain: 6, hers: 15, futa: true }, { id: "futa_top", clause: "futa", zone: "ass", gain: 15, hers: 12, futa: true, stretch: 3 },
  // --- two on one, rows 96-122 (K-23): all directed at him ---
  ...(
    [
      ["g_four_hands", "hands", "penis", 15, 3], ["g_bj_rim", "rim_him", "penis", 18, 3], ["g_bj_finger", "in_and_stroke", "penis", 18, 3], ["g_hold_handjob", "hands", "penis", 13, 4], ["g_hold_bj", "oral_him", "penis", 16, 4],
      ["g_double_bj", "oral_him", "penis", 19, 3], ["g_handjob_whisper", "hands", "penis", 13, 5], ["g_facesit_stroke", "facesit", "penis", 14, 14], ["g_facesit_toy", "toy_in", "ass", 13, 14], ["g_peg_bj", "pegging", "ass", 19, 8],
      ["g_feet_hold", "feet", "penis", 12, 4], ["g_edge_turns", "edging", "penis", 15, 4], ["g_edge_vs_deny", "edging", "penis", 14, 4], ["g_tied_two", "bind", "ass", 14, 4], ["g_exam_assist", "fingers_in", "ass", 12, 3],
      ["g_order_obey", "hands", "penis", 12, 5], ["g_serve_stroke", "oral_her", "penis", 12, 14], ["g_three", "fingers_in", "ass", 18, 5], ["g_watch", "hands", "penis", 12, 6], ["g_bath_two", "hands", "penis", 10, 4],
      ["g_ride_facesit", "vaginal", "penis", 16, 14], ["g_lazy_two", "hands", "penis", 9, 0], ["g_key_dispute", "cage", "none", 8, 3],
      ["g_post_two", "post_orgasm", "penis", 12, 4], ["g_all_five", "two_on_one", "penis", 16, 6],
    ] as [string, string, ActDef["zone"], number, number][]
  ).map(([id, clause, zone, gain, hers]): ActDef => ({ id, clause, zone, gain, hers, group: true, femdom: true, ...(id === "g_exam_assist" ? { only: "veda" as const } : {}), ...(id === "g_bath_two" ? { room: "bath" } : {}), ...(id === "g_ride_facesit" ? { hard: true } : {}), ...(id === "g_key_dispute" ? { cond: "cage" as const } : {}), ...(id === "g_post_two" ? { cond: "soft" as const } : {}), ...(id === "g_facesit_toy" ? { stretch: 1 } : {}), ...(id === "g_peg_bj" ? { stretch: 3 } : {}) })),
];
/** The sheet's name for the acts that were in the game before the sync. */
export const SHEET_ID: Record<string, string> = { kiss: "kissing", hands: "handjob", oral_him: "blowjob", oral_her: "cunnilingus", vaginal: "riding", feet: "footjob", worship: "foot_worship", facesit: "facesitting", spank: "spank_him", fingers_in: "prostate", toy_in: "dildo_him", fisting: "fisting_him" };
export const clauseOf = (a: ActDef) => a.clause ?? a.id;
/** Sheet rows 48-60: how it ends for him, by the act he finished in. */
export const FINISH: Record<string, string> = { oral_him: "fin_mouth", deepthroat: "fin_mouth", sixty_nine: "fin_mouth", titfuck: "fin_chest", feet: "fin_feet", vaginal: "fin_inside", sex: "fin_inside", anal_her: "fin_inside", fingers_in: "prostate_cum", prostate_stroke: "prostate_cum", cage_milk: "prostate_cum", toy_in: "prostate_cum", pegging: "prostate_cum", fisting: "prostate_cum", mutual_touching: "fin_self", lazy_hump: "fin_feet", grinding: "fin_self", thigh_ride: "fin_thighs", massage_hump: "fin_back", giant_play: "fin_giant" }; // 07.12 night: astride or between her thighs it does not land "on her face"
export const actDef = (id: string) => ACTS.find((a) => a.id === id)!;
/** H-09: any act is possible with any of them, but what is not hers comes rarely. Weights of her own acts; the rest weigh 0.3. */
export const TASTE: Record<HeroineId, Record<string, number>> = {
  marta: { massage_hump: 1, serve_table: 1, edging: 6, hands: 4, fingers_in: 3, oral_her: 2, kiss: 1, spank: 2, tease_denial: 5, chastity: 6, cage_check: 5, cage_milk: 3, ignore_handjob: 4, lazy_hump: 1, fist_hump: 2, soft_play: 2, prostate_stroke: 2 },
  ingrid: { massage_hump: 2, oral_him: 6, vaginal: 4, facesit: 4, pegging: 4, toy_in: 2, spank: 2, kiss: 2, hands: 2, deepthroat: 7, sixty_nine: 3, thigh_ride: 3, corridor_pin: 6, dildo_him_stroke: 2, grinding: 2, titfuck: 1 },
  lissa: { massage_her: 2, massage_hump: 3, hands: 5, feet: 5, edging: 4, kiss: 3, oral_her: 2, spank: 1, lap_sit: 6, tease_denial: 6, grinding: 4, thigh_ride: 3, lazy_hump: 2, fist_hump: 4, chastity: 3, soft_play: 3, mutual_touching: 2 },
  isolde: { massage_her: 4, serve_table: 4, worship: 6, oral_her: 6, facesit: 4, feet: 3, kiss: 1, hands: 1, kneel_serve: 6, rimming_her: 3, ignore_handjob: 4, lazy_hump: 1.5, fist_hump: 3, titfuck: 2, tease_denial: 2 },
  veda: { massage_her: 2, massage_hump: 2, hands: 5, fingers_in: 6, toy_in: 4, kiss: 3, edging: 2, fisting: 2, oral_him: 1, stretch_course: 5, prostate_stroke: 5, cage_milk: 4, rimming_him: 2, titfuck: 3, soft_play: 3, dildo_him_stroke: 3, mutual_touching: 2 },
};
/** How long she likes to keep him: [fewest, most] significant moments of an ordinary scene (B-21) and how many waves on the edge she can go (B-12). */
export const LENGTH: Record<HeroineId, { beats: [number, number]; waves: number }> = {
  marta: { beats: [6, 9], waves: 6 }, ingrid: { beats: [4, 6], waves: 1 }, lissa: { beats: [4, 7], waves: 3 }, isolde: { beats: [5, 8], waves: 4 }, veda: { beats: [5, 8], waves: 3 },
};
