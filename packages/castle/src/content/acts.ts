// What can happen inside a scene (B-1). Each act stands on a clause of the contract (K-1): not written in - she first offers to write it in (B-17).
import type { HeroineId } from "../state";

export interface ActDef {
  id: string;
  clause?: string; // the clause of the contract it stands on; when absent, the id itself is the clause
  sheet?: string; // its id in the sheet "Акты и сцены" (the key for pictures later)
  lines?: 1 | 2; // how many text lines it has (default 2)
  cond?: "cage" | "soft" | "passage"; // only when he is locked / soft / they are in a passage
  his?: boolean; // offered to him when he leads (B-10)
  only?: HeroineId; // an act of one heroine alone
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
  { id: "deepthroat", clause: "oral_him", zone: "penis", gain: 17, hers: 3, lines: 1 }, { id: "sixty_nine", clause: "oral_him", zone: "penis", gain: 12, hers: 12, lines: 1, his: true },
  { id: "titfuck", clause: "hands", zone: "penis", gain: 12, hers: 3, lines: 1 }, { id: "thigh_ride", clause: "hands", zone: "penis", gain: 10, hers: 4, lines: 1 }, { id: "grinding", clause: "hands", zone: "penis", gain: 9, hers: 8, lines: 1 },
  { id: "mutual_touching", clause: "hands", zone: "penis", gain: 9, hers: 9, lines: 1, his: true }, { id: "breast_play", clause: "kiss", zone: "her", gain: 4, hers: 7, lines: 1, his: true }, { id: "fingering", clause: "hands", zone: "her", gain: 4, hers: 12, lines: 1, his: true },
  { id: "sex", clause: "vaginal", zone: "penis", gain: 15, hers: 10, hard: true, lines: 1, his: true }, { id: "anal_her", sheet: "anal", clause: "vaginal", zone: "penis", gain: 16, hers: 7, hard: true, lines: 1, his: true },
  { id: "rimming_her", clause: "oral_her", zone: "her", gain: 5, hers: 12, femdom: true, lines: 1 }, { id: "lap_sit", clause: "kiss", zone: "penis", gain: 8, hers: 4, lines: 1 },
  { id: "rimming_him", clause: "fingers_in", zone: "ass", gain: 9, hers: 2, femdom: true, lines: 1 }, { id: "prostate_stroke", clause: "fingers_in", zone: "ass", gain: 15, hers: 3, femdom: true, lines: 1 },
  { id: "dildo_him_stroke", clause: "toy_in", zone: "ass", gain: 16, hers: 4, femdom: true, stretch: 1, lines: 1 }, { id: "stretch_course", clause: "toy_in", zone: "ass", gain: 8, hers: 3, femdom: true, stretch: 0, lines: 1, only: "veda" },
  { id: "tease_denial", clause: "edging", zone: "penis", gain: 10, hers: 5, femdom: true, lines: 1 }, { id: "chastity", clause: "edging", zone: "penis", gain: 8, hers: 4, femdom: true, lines: 1, cond: "cage" },
  { id: "cage_check", clause: "cage", zone: "none", gain: 6, hers: 3, femdom: true, lines: 1, cond: "cage" }, { id: "cage_milk", clause: "fingers_in", zone: "ass", gain: 10, hers: 3, femdom: true, lines: 1, cond: "cage" },
  { id: "ignore_handjob", clause: "hands", zone: "penis", gain: 8, hers: 0, femdom: true, lines: 1 }, { id: "lazy_hump", clause: "hands", zone: "penis", gain: 9, hers: 1, femdom: true, lines: 1 },
  { id: "soft_play", clause: "hands", zone: "penis", gain: 5, hers: 3, femdom: true, lines: 1, cond: "soft" }, { id: "kneel_serve", clause: "kneel", zone: "none", gain: 3, hers: 4, femdom: true, lines: 1 },
  { id: "corridor_pin", clause: "kiss", zone: "none", gain: 7, hers: 5, lines: 1, cond: "passage" },
];
/** The sheet's name for the acts that were in the game before the sync. */
export const SHEET_ID: Record<string, string> = { kiss: "kissing", hands: "handjob", oral_him: "blowjob", oral_her: "cunnilingus", vaginal: "riding", feet: "footjob", worship: "foot_worship", facesit: "facesitting", spank: "spank_him", fingers_in: "prostate", toy_in: "dildo_him", fisting: "fisting_him" };
export const clauseOf = (a: ActDef) => a.clause ?? a.id;
/** Sheet rows 48-60: how it ends for him, by the act he finished in. */
export const FINISH: Record<string, string> = { oral_him: "fin_mouth", deepthroat: "fin_mouth", sixty_nine: "fin_mouth", titfuck: "fin_chest", feet: "fin_feet", vaginal: "fin_inside", sex: "fin_inside", anal_her: "fin_inside", fingers_in: "prostate_cum", prostate_stroke: "prostate_cum", cage_milk: "prostate_cum", toy_in: "prostate_cum", pegging: "prostate_cum", fisting: "prostate_cum", mutual_touching: "fin_self", lazy_hump: "fin_feet" };
export const actDef = (id: string) => ACTS.find((a) => a.id === id)!;
/** H-09: any act is possible with any of them, but what is not hers comes rarely. Weights of her own acts; the rest weigh 0.3. */
export const TASTE: Record<HeroineId, Record<string, number>> = {
  marta: { edging: 6, hands: 4, fingers_in: 3, oral_her: 2, kiss: 1, spank: 2, tease_denial: 5, chastity: 6, cage_check: 5, cage_milk: 3, ignore_handjob: 4, lazy_hump: 2, soft_play: 2, prostate_stroke: 2 },
  ingrid: { oral_him: 6, vaginal: 4, facesit: 4, pegging: 4, toy_in: 2, spank: 2, kiss: 2, hands: 2, deepthroat: 7, sixty_nine: 3, thigh_ride: 3, corridor_pin: 6, dildo_him_stroke: 2, grinding: 2, titfuck: 1 },
  lissa: { hands: 5, feet: 5, edging: 4, kiss: 3, oral_her: 2, spank: 1, lap_sit: 6, tease_denial: 6, grinding: 4, thigh_ride: 3, lazy_hump: 4, chastity: 3, soft_play: 3, mutual_touching: 2 },
  isolde: { worship: 6, oral_her: 6, facesit: 4, feet: 3, kiss: 1, hands: 1, kneel_serve: 6, rimming_her: 3, ignore_handjob: 4, lazy_hump: 3, titfuck: 2, tease_denial: 2 },
  veda: { hands: 5, fingers_in: 6, toy_in: 4, kiss: 3, edging: 2, fisting: 2, oral_him: 1, stretch_course: 5, prostate_stroke: 5, cage_milk: 4, rimming_him: 2, titfuck: 3, soft_play: 3, dildo_him_stroke: 3, mutual_touching: 2 },
};
/** How long she likes to keep him: [fewest, most] significant moments of an ordinary scene (B-21) and how many waves on the edge she can go (B-12). */
export const LENGTH: Record<HeroineId, { beats: [number, number]; waves: number }> = {
  marta: { beats: [6, 9], waves: 6 }, ingrid: { beats: [4, 6], waves: 1 }, lissa: { beats: [4, 7], waves: 3 }, isolde: { beats: [5, 8], waves: 4 }, veda: { beats: [5, 8], waves: 3 },
};
