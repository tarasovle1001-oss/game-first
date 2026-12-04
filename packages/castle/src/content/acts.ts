// What can happen inside a scene (B-1). Each act stands on a clause of the contract (K-1): not written in - she first offers to write it in (B-17).
import type { HeroineId } from "../state";

export interface ActDef {
  id: string; // same id as its clause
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
];
export const actDef = (id: string) => ACTS.find((a) => a.id === id)!;
/** H-09: any act is possible with any of them, but what is not hers comes rarely. Weights of her own acts; the rest weigh 0.3. */
export const TASTE: Record<HeroineId, Record<string, number>> = {
  marta: { edging: 6, hands: 4, fingers_in: 3, oral_her: 2, kiss: 1, spank: 2 },
  ingrid: { oral_him: 6, vaginal: 4, facesit: 4, pegging: 4, toy_in: 2, spank: 2, kiss: 2, hands: 2 },
  lissa: { hands: 5, feet: 5, edging: 4, kiss: 3, oral_her: 2, spank: 1 },
  isolde: { worship: 6, oral_her: 6, facesit: 4, feet: 3, kiss: 1, hands: 1 },
  veda: { hands: 5, fingers_in: 6, toy_in: 4, kiss: 3, edging: 2, fisting: 2, oral_him: 1 },
};
/** How long she likes to keep him: [fewest, most] significant moments of an ordinary scene (B-21) and how many waves on the edge she can go (B-12). */
export const LENGTH: Record<HeroineId, { beats: [number, number]; waves: number }> = {
  marta: { beats: [6, 9], waves: 6 }, ingrid: { beats: [4, 6], waves: 1 }, lissa: { beats: [4, 7], waves: 3 }, isolde: { beats: [5, 8], waves: 4 }, veda: { beats: [5, 8], waves: 3 },
};
