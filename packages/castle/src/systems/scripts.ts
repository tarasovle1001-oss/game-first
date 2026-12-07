// 08.12 (Alexey 02:40): "unbreakable scenarios" - rare scenes where she came for one thing and will not be talked out of it:
// a fixed run of acts and a fixed ending, his attempts to take over fail with her own line. About once in five days per heroine, when the moment fits.
import type { HeroineId } from "../state";

export type ScriptEnd = "full" | "deny" | "ruined" | "left" | "collect" | "maybe";
export interface ScriptDef { id: string; who: HeroineId; steps: string[]; end: ScriptEnd; hours: [number, number] }
/** hours: [from, to) by the clock, wrapping past midnight when from > to */
export const SCRIPTS: ScriptDef[] = [
  { id: "ingrid_snack", who: "ingrid", steps: ["oral_him", "deepthroat"], end: "full", hours: [11, 19] }, // after drill she comes for her "protein"
  { id: "ingrid_watch", who: "ingrid", steps: ["vaginal", "vaginal"], end: "full", hours: [22, 2] }, // off the night watch, she rides him and goes to sleep
  { id: "veda_harvest", who: "veda", steps: ["fingers_in", "milking_couch"], end: "collect", hours: [9, 20] }, // her collection day: the vial must be filled
  { id: "veda_bath", who: "veda", steps: ["herbal_bath", "hands"], end: "full", hours: [17, 23] }, // the evening herbal bath - a treatment, so lie still
  { id: "marta_audit", who: "marta", steps: ["edging", "tease_denial"], end: "deny", hours: [18, 23] }, // the weekly audit: by the hourglass, nothing is let go
  { id: "marta_ledger", who: "marta", steps: ["ignore_handjob", "lazy_hump"], end: "ruined", hours: [9, 18] }, // she does the accounts; he is something on the side
  { id: "isolde_toilette", who: "isolde", steps: ["worship", "oral_her"], end: "left", hours: [7, 11] }, // her morning toilette: he serves, she dresses, he gets nothing
  { id: "lissa_bet", who: "lissa", steps: ["edging", "tease_denial", "hands"], end: "maybe", hours: [10, 22] }, // she bet Ingrid she can keep him on the edge for an hour
];
export const inHours = (h: number, [a, b]: [number, number]) => (a <= b ? h >= a && h < b : h >= a || h < b);
