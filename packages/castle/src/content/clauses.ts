// K-0..K-22: what can be written into the contract. A clause is either a practice she is allowed (act) or a rule he lives by (rule).
// NOTE: this list is Claude's condensation of the accepted table (117 rows, sheet "Уговор или нет"); it is not yet synced with it row by row.
import type { HeroineId } from "../state";

export interface ClauseDef {
  id: string;
  kind: "act" | "rule";
  w: number; // how much power it gives her (S-7)
  needs?: string[]; // K-7: she must already hold these
}
export const CLAUSES: ClauseDef[] = [
  { id: "kiss", kind: "act", w: 1 }, { id: "hands", kind: "act", w: 2 }, { id: "oral_him", kind: "act", w: 3 }, { id: "oral_her", kind: "act", w: 2 },
  { id: "vaginal", kind: "act", w: 3 }, { id: "edging", kind: "act", w: 3 }, { id: "feet", kind: "act", w: 2 }, { id: "worship", kind: "act", w: 3, needs: ["feet"] },
  { id: "facesit", kind: "act", w: 3 }, { id: "spank", kind: "act", w: 3 }, { id: "fingers_in", kind: "act", w: 4 }, { id: "toy_in", kind: "act", w: 5, needs: ["fingers_in"] },
  { id: "pegging", kind: "act", w: 7, needs: ["toy_in"] }, { id: "fisting", kind: "act", w: 9, needs: ["toy_in"] }, { id: "bind", kind: "act", w: 4 },
  { id: "bind_alone", kind: "act", w: 6, needs: ["bind"] }, { id: "two_on_one", kind: "act", w: 5 },
  { id: "ask_to_cum", kind: "rule", w: 6 }, { id: "no_touch", kind: "rule", w: 6 }, { id: "cage", kind: "rule", w: 10, needs: ["no_touch"] },
  { id: "wear_toy", kind: "rule", w: 5, needs: ["toy_in"] }, { id: "names", kind: "rule", w: 3 }, { id: "kneel", kind: "rule", w: 3 }, { id: "no_refuse", kind: "rule", w: 8 },
  // --- synced with the sheet "Уговор или нет" (04.12): every row marked "Уговор" that was missing ---
  { id: "thighs", kind: "act", w: 1 }, { id: "titfuck", kind: "act", w: 1 }, { id: "sixty_nine", kind: "act", w: 2 }, { id: "rim_him", kind: "act", w: 4 }, { id: "rim_her", kind: "act", w: 3 }, { id: "anal_her", kind: "act", w: 2 },
  { id: "in_and_stroke", kind: "act", w: 5, needs: ["fingers_in"] }, { id: "stroke_order", kind: "act", w: 3 }, { id: "long_edge", kind: "act", w: 4, needs: ["edging"] }, { id: "post_orgasm", kind: "act", w: 4 },
  { id: "gag", kind: "act", w: 4, needs: ["bind"] }, { id: "cleanup", kind: "act", w: 4 }, { id: "dose", kind: "act", w: 4 }, { id: "size", kind: "act", w: 5 }, { id: "futa", kind: "act", w: 6 },
  { id: "visit_her", kind: "act", w: 0 }, { id: "take_her", kind: "act", w: -6 }, // his own rights: the second one takes power from her
  { id: "anal_only", kind: "rule", w: 8, needs: ["fingers_in"] }, { id: "term5", kind: "rule", w: 5 }, { id: "term10", kind: "rule", w: 8, needs: ["term5"] }, { id: "evening_check", kind: "rule", w: 4 },
  { id: "collar", kind: "rule", w: 5 }, { id: "serve", kind: "rule", w: 3 }, { id: "isolde_evening", kind: "rule", w: 3 }, { id: "isolde_exclusive", kind: "rule", w: 3, needs: ["isolde_evening"] },
  // sheet rows 10, 40: he sleeps in her rooms on her night; she names the punishment for any slip
  { id: "sleep_hers", kind: "rule", w: 3 }, { id: "punish", kind: "rule", w: 5 },
];
export const clauseDef = (id: string) => CLAUSES.find((c) => c.id === id)!;

/** K-4: what each of them wants to see written, in the order she will push for it. */
export const WISHES: Record<HeroineId, string[]> = {
  marta: ["edging", "ask_to_cum", "no_touch", "punish", "evening_check", "bind", "long_edge", "term5", "cage", "fingers_in", "post_orgasm", "bind_alone", "names", "collar", "term10", "gag", "anal_only"],
  ingrid: ["oral_him", "vaginal", "sixty_nine", "facesit", "thighs", "spank", "fingers_in", "toy_in", "in_and_stroke", "post_orgasm", "pegging", "bind", "no_refuse", "futa"],
  lissa: ["hands", "feet", "thighs", "edging", "stroke_order", "names", "two_on_one", "spank", "cleanup", "post_orgasm", "size", "bind", "gag", "dose"],
  isolde: ["worship", "oral_her", "kneel", "isolde_evening", "serve", "sleep_hers", "facesit", "rim_her", "names", "feet", "isolde_exclusive", "stroke_order", "ask_to_cum", "collar", "cleanup", "titfuck", "no_refuse"],
  veda: ["hands", "fingers_in", "sleep_hers", "dose", "titfuck", "toy_in", "in_and_stroke", "edging", "rim_him", "wear_toy", "long_edge", "size", "fisting", "anal_only"],
};
export type Access = "asks" | "free" | "any"; // "о доступе": comes when he is free / may interrupt his work / his "no" is not heard
export interface Preset { clauses: Partial<Record<HeroineId, string[]>>; all: string[]; access: Record<HeroineId, Access>; nights: Record<HeroineId, number> }
// "living" is the sheet's column "На старте": what is allowed from the first day
const living: Preset = {
  all: ["kiss", "hands", "oral_him", "oral_her", "vaginal", "thighs", "titfuck", "sixty_nine", "visit_her"],
  clauses: { marta: ["edging"], ingrid: [], lissa: ["feet"], isolde: ["feet", "worship", "kneel", "isolde_evening"], veda: ["fingers_in"] },
  access: { marta: "free", ingrid: "free", lissa: "free", isolde: "free", veda: "free" },
  nights: { marta: 1, ingrid: 1, lissa: 0, isolde: 2, veda: 1 },
};
/** N-1: the contract he starts with. */
export const PRESETS: Record<string, Preset> = {
  clean: { all: ["kiss", "hands", "visit_her"], clauses: {}, access: { marta: "asks", ingrid: "asks", lissa: "asks", isolde: "asks", veda: "asks" }, nights: { marta: 0, ingrid: 0, lissa: 0, isolde: 2, veda: 0 } },
  living,
  heel: {
    all: living.all,
    clauses: { marta: ["edging", "long_edge", "ask_to_cum", "no_touch", "cage", "evening_check", "bind", "bind_alone", "post_orgasm", "punish"], ingrid: ["fingers_in", "toy_in", "in_and_stroke", "pegging", "no_refuse", "facesit"], lissa: ["feet", "edging", "names", "stroke_order", "cleanup"], isolde: ["feet", "worship", "kneel", "isolde_evening", "isolde_exclusive", "names", "facesit", "serve", "collar", "sleep_hers"], veda: ["fingers_in", "toy_in", "wear_toy", "dose", "in_and_stroke"] },
    access: { marta: "free", ingrid: "any", lissa: "free", isolde: "any", veda: "free" },
    nights: { marta: 2, ingrid: 1, lissa: 1, isolde: 2, veda: 1 },
  },
};
