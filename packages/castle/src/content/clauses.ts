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
  { id: "vaginal", kind: "act", w: 3 }, { id: "edging", kind: "act", w: 3 }, { id: "feet", kind: "act", w: 2 }, { id: "worship", kind: "act", w: 3 },
  { id: "facesit", kind: "act", w: 3 }, { id: "spank", kind: "act", w: 3 }, { id: "fingers_in", kind: "act", w: 4 }, { id: "toy_in", kind: "act", w: 5, needs: ["fingers_in"] },
  { id: "pegging", kind: "act", w: 7, needs: ["toy_in"] }, { id: "fisting", kind: "act", w: 9, needs: ["toy_in"] }, { id: "bind", kind: "act", w: 4 },
  { id: "bind_alone", kind: "act", w: 6, needs: ["bind"] }, { id: "two_on_one", kind: "act", w: 5 },
  { id: "ask_to_cum", kind: "rule", w: 6 }, { id: "no_touch", kind: "rule", w: 6 }, { id: "cage", kind: "rule", w: 10, needs: ["no_touch"] },
  { id: "wear_toy", kind: "rule", w: 5, needs: ["toy_in"] }, { id: "names", kind: "rule", w: 3 }, { id: "kneel", kind: "rule", w: 3 }, { id: "no_refuse", kind: "rule", w: 8 },
];
export const clauseDef = (id: string) => CLAUSES.find((c) => c.id === id)!;

/** K-4: what each of them wants to see written, in the order she will push for it. */
export const WISHES: Record<HeroineId, string[]> = {
  marta: ["edging", "ask_to_cum", "no_touch", "bind", "cage", "fingers_in", "bind_alone", "names"],
  ingrid: ["oral_him", "vaginal", "facesit", "spank", "fingers_in", "toy_in", "pegging", "no_refuse"],
  lissa: ["hands", "feet", "edging", "names", "two_on_one", "spank"],
  isolde: ["worship", "oral_her", "kneel", "facesit", "names", "ask_to_cum", "no_refuse"],
  veda: ["hands", "fingers_in", "toy_in", "edging", "wear_toy", "fisting"],
};
/** Which practice stands behind each way her visit can end (the stub of step 1 now asks the contract). */
export const END_ACT: Record<HeroineId, { full: string; serve: string; tease: string }> = {
  marta: { full: "hands", serve: "oral_her", tease: "edging" },
  ingrid: { full: "oral_him", serve: "facesit", tease: "hands" },
  lissa: { full: "hands", serve: "oral_her", tease: "edging" },
  isolde: { full: "feet", serve: "oral_her", tease: "worship" },
  veda: { full: "fingers_in", serve: "kiss", tease: "hands" },
};

export type Access = "asks" | "free" | "any"; // "о доступе": comes when he is free / may interrupt his work / his "no" is not heard
export interface Preset { clauses: Partial<Record<HeroineId, string[]>>; all: string[]; access: Record<HeroineId, Access>; nights: Record<HeroineId, number> }
const living: Preset = {
  all: ["kiss", "hands"],
  clauses: { marta: ["edging"], ingrid: ["oral_him", "vaginal"], lissa: ["feet"], isolde: ["worship", "oral_her", "kneel"], veda: ["fingers_in"] },
  access: { marta: "asks", ingrid: "free", lissa: "free", isolde: "asks", veda: "asks" },
  nights: { marta: 1, ingrid: 1, lissa: 0, isolde: 2, veda: 1 },
};
/** N-1: the contract he starts with. */
export const PRESETS: Record<string, Preset> = {
  clean: { all: ["kiss"], clauses: {}, access: { marta: "asks", ingrid: "asks", lissa: "asks", isolde: "asks", veda: "asks" }, nights: { marta: 0, ingrid: 0, lissa: 0, isolde: 2, veda: 0 } },
  living,
  heel: {
    all: living.all,
    clauses: { marta: ["edging", "ask_to_cum", "no_touch", "cage", "bind"], ingrid: ["oral_him", "vaginal", "fingers_in", "toy_in", "no_refuse"], lissa: ["feet", "edging", "names"], isolde: ["worship", "oral_her", "kneel", "names", "facesit"], veda: ["fingers_in", "toy_in", "wear_toy"] },
    access: { marta: "free", ingrid: "any", lissa: "free", isolde: "any", veda: "free" },
    nights: { marta: 2, ingrid: 1, lissa: 1, isolde: 2, veda: 1 },
  },
};
