// The household as an incremental sub-game (E-1..E-14, P-1..P-8). Numbers are a first guess by Claude: tuned only by a bot, not by a living player.
import type { HeroineId } from "../state";

export type Job = "farm" | "tax" | "craft" | "trade";
export const JOBS: { id: Job; layer: number }[] = [{ id: "farm", layer: 0 }, { id: "tax", layer: 0 }, { id: "craft", layer: 1 }, { id: "trade", layer: 2 }];
/** Household buildings: they fall back to nothing on a reset (P-5). E-4: no rising prices, a build queue of one and a limit on levels in total. */
export const BUILDINGS: { id: string; layer: number; max: number; cost: number; hours: number }[] = [
  { id: "field", layer: 0, max: 5, cost: 30, hours: 6 }, { id: "granary", layer: 0, max: 4, cost: 40, hours: 8 }, { id: "huts", layer: 0, max: 5, cost: 45, hours: 8 },
  { id: "mill", layer: 0, max: 3, cost: 70, hours: 12 }, { id: "workshop", layer: 1, max: 4, cost: 90, hours: 12 }, { id: "market", layer: 2, max: 4, cost: 120, hours: 16 },
];
/** Her own part of the household (E-6, P-7): the building is forever, its levels fall on a reset; putting coin into it is how favor is earned by the household. */
export const HOLDINGS: Record<HeroineId, string> = { marta: "stores", ingrid: "garrison", lissa: "servants", isolde: "court", veda: "garden" };
/** Chambers of the castle: forever, each opens something (P-5, R-3). */
export const CHAMBERS: { id: string; coin: number; goods: number }[] = [
  { id: "library", coin: 250, goods: 0 }, { id: "bath", coin: 300, goods: 0 }, { id: "quiet", coin: 400, goods: 10 }, { id: "laboratory", coin: 450, goods: 20 },
  { id: "armory", coin: 450, goods: 20 }, { id: "salon", coin: 600, goods: 40 }, { id: "passages", coin: 800, goods: 60 },
];
/** P-3, P-4, P-8: two titles, taken by the player himself for prestige; each opens one more layer of the household. */
export const TITLES = [{ id: "baron", prestige: 4 }, { id: "count", prestige: 7 }];
/** E-10: long global improvements bought with prestige; they survive every reset and make each run a little faster. */
export const UPGRADES: { id: string; cost: number; max: number }[] = [{ id: "hands", cost: 2, max: 5 }, { id: "barns", cost: 2, max: 4 }, { id: "fame", cost: 3, max: 4 }];
export const START = { pop: 6, grain: 40, jobs: { farm: 4, tax: 2, craft: 0, trade: 0 } };
export const prestigeFor = (earned: number) => Math.floor(Math.sqrt(earned / 250));
