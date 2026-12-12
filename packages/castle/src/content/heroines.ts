import type { HeroineId } from "../state";

/** One row of a daily schedule (R-5): from this hour she is in this room doing this. Rows are sorted by hour. */
export interface Slot { from: number; room: string; doing: string }
export interface HeroineDef {
  id: HeroineId;
  age: number;
  home: string;
  schedule: Slot[];
  desireRate: number; // S-4: points per hour (castle-161, playtest 160 #107 "still too lusty and pestering": about a third lower)
  threshold: number; // desire at which she starts thinking of coming to him
  errand: number; // chance per hour of a short absence
  whenBusy: "enter" | "remember" | "evening" | "after"; // B-23: what she does when he is busy
  /** Stub until the scene mode (step 3): how her quick visit usually ends for him. Weights. */
  ends: { tease: number; ruined: number; full: number; serve: number };
  start: { mood: number; desire: number };
}

export const HEROINE_DEFS: Record<HeroineId, HeroineDef> = {
  marta: {
    id: "marta", age: 35, home: "storeroom", desireRate: 4, threshold: 60, /* 07.12 (bots, #61): she came half as often as the others */ errand: 0.04, whenBusy: "evening",
    schedule: [{ from: 0, room: "storeroom", doing: "sleep" }, { from: 6, room: "storeroom", doing: "ledgers" }, { from: 9, room: "kitchen", doing: "orders" }, { from: 12, room: "hall", doing: "household" }, { from: 15, room: "storeroom", doing: "ledgers" }, { from: 19, room: "gallery", doing: "rounds" }, { from: 22, room: "storeroom", doing: "sleep" }],
    ends: { tease: 6, ruined: 1, full: 2, serve: 1 }, start: { mood: 0, desire: 30 }, // 08.12 (Alexey: "a little more in ordinary scenes - she still gives the least"): full 1 -> 2
  },
  ingrid: {
    id: "ingrid", age: 28, home: "guardroom", desireRate: 5, threshold: 55, errand: 0.06, whenBusy: "enter",
    schedule: [{ from: 0, room: "guardroom", doing: "sleep" }, { from: 5, room: "yard", doing: "drill" }, { from: 9, room: "guardroom", doing: "watch" }, { from: 13, room: "hall", doing: "meal" }, { from: 14, room: "yard", doing: "drill" }, { from: 18, room: "guardroom", doing: "watch" }, { from: 23, room: "guardroom", doing: "sleep" }],
    ends: { tease: 1, ruined: 1, full: 5, serve: 2 }, start: { mood: 10, desire: 45 },
  },
  lissa: {
    id: "lissa", age: 21, home: "servants", desireRate: 4.5, threshold: 50, errand: 0.1, whenBusy: "enter",
    schedule: [{ from: 0, room: "servants", doing: "sleep" }, { from: 6, room: "bedchamber", doing: "cleaning" }, { from: 9, room: "gallery", doing: "cleaning" }, { from: 11, room: "study", doing: "cleaning" }, { from: 13, room: "kitchen", doing: "meal" }, { from: 14, room: "hall", doing: "cleaning" }, { from: 17, room: "isolde_rooms", doing: "cleaning" }, { from: 20, room: "kitchen", doing: "rest" }, { from: 23, room: "servants", doing: "sleep" }],
    ends: { tease: 5, ruined: 2, full: 4, serve: 0 }, start: { mood: 15, desire: 40 },
  },
  isolde: {
    id: "isolde", age: 30, home: "isolde_rooms", desireRate: 3, threshold: 65, errand: 0.03, whenBusy: "remember",
    schedule: [{ from: 0, room: "isolde_rooms", doing: "sleep" }, { from: 8, room: "isolde_rooms", doing: "toilette" }, { from: 10, room: "hall", doing: "audience" }, { from: 13, room: "hall", doing: "meal" }, { from: 14, room: "gallery", doing: "walk" }, { from: 16, room: "isolde_rooms", doing: "letters" }, { from: 20, room: "isolde_rooms", doing: "evening" }, { from: 23, room: "isolde_rooms", doing: "sleep" }],
    ends: { tease: 2, ruined: 0, full: 2, serve: 6 }, start: { mood: 0, desire: 25 },
  },
  veda: {
    id: "veda", age: 32, home: "infirmary", desireRate: 3.5, threshold: 60, errand: 0.07, whenBusy: "after",
    schedule: [{ from: 0, room: "infirmary", doing: "sleep" }, { from: 6, room: "yard", doing: "herbs" }, { from: 8, room: "infirmary", doing: "brewing" }, { from: 13, room: "kitchen", doing: "meal" }, { from: 14, room: "infirmary", doing: "patients" }, { from: 18, room: "infirmary", doing: "brewing" }, { from: 22, room: "infirmary", doing: "sleep" }],
    ends: { tease: 2, ruined: 0, full: 4, serve: 0 }, start: { mood: 10, desire: 35 },
  },
};
export const slotAt = (def: HeroineDef, hour: number): Slot => [...def.schedule].reverse().find((s) => s.from <= hour) ?? def.schedule[0]!;
