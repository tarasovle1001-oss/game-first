// Castle (game 2): the whole state of the game mod. Design log: project doc claude/game2-design.md (ids like T-1, S-4 below point there).
import type { GameState } from "@tc/core";

export const CASTLE_ID = "castle";
export const HERO = "lord";
export type HeroineId = "marta" | "ingrid" | "lissa" | "isolde" | "veda";
export const HEROINES: readonly HeroineId[] = ["marta", "ingrid", "lissa", "isolde", "veda"];

/** T-2: everything that will happen is an item on one timeline. `at` is in absolute minutes. */
export interface AgendaItem {
  id: number;
  at: number;
  type: string; // "approach" | "task:end" | "back" ...
  who?: string;
  data?: Record<string, string | number>;
}

export interface HeroineState {
  desire: number; // S-4, 0..100
  mood: number; // S-5, -100..100, drifts to 0
  favor: number; // S-6, -100..100
  power: number; // S-7, 0..100 (step 2: mostly counted from her clauses of the contract)
  grip: number; // S-13, skill of her own part of the household
  doing: string; // what she is busy with right now (text key suffix)
  awayUntil: number; // short absences (R-5); 0 = not away
  intent: "none" | "coming" | "waiting" | "evening"; // on her way to him / waits by the door till he is done / will come in the evening
  remembered: number; // times she wanted him and he was busy or refused (B-23), used by her character later
}

export interface HeroState {
  arousal: number; // S-1, 0..100+
  daysDry: number; // S-2
  sens: { penis: number; ass: number }; // S-11 multipliers
  stretch: number; // index into STRETCH_CM (S-3)
  stretchWork: number; // progress to the next step
  name: number; // S-8, reputation of the lord, 0..100
  coin: number;
  asleep: boolean;
  task: { id: string; left: number; away: boolean } | null; // minutes of work still to do; they do not run while he is interrupted
}

export type Line = { key: string; params?: Record<string, string | number> };
/** T-4: what the player must answer before time moves on. Never depends on the clock. */
export type Prompt =
  | { kind: "approach"; who: HeroineId; during: string | null }
  | { kind: "report"; lines: Line[] };

export interface CastleState {
  now: number; // T-1: the only clock, absolute minutes from day 1 00:00, only goes forward
  nextId: number;
  agenda: AgendaItem[];
  hero: HeroState;
  her: Record<HeroineId, HeroineState>;
  prompt: Prompt | null;
  missed: Line[]; // B-23: "while you were busy" lines, shown and cleared with the next report
  flags: Record<string, number>;
  stats: { due: number; fired: number }; // T-7: every scheduled item must fire exactly once
}

export const cs = (state: GameState): CastleState => state.mods[CASTLE_ID] as CastleState;
export const DAY = 1440;
export const dayOf = (now: number) => Math.floor(now / DAY) + 1;
export const minuteOf = (now: number) => now % DAY;
export const hourOf = (now: number) => Math.floor(minuteOf(now) / 60);
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** S-3: how much he takes, diameter in cm. The fist of Lissa fits from 6.5, of the others from 7.5. Decided by Claude 04.12, Alexey may change. */
export const STRETCH_CM = [2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7.5, 9] as const;
