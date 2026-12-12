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
  power: number; // S-7, 0..100: counted after every move from her clauses of the contract plus `sway`
  sway: number; // the small part of power that comes from behaviour: he gave in / he refused and held (-15..15)
  grip: number; // S-13, skill of her own part of the household
  doing: string; // what she is busy with right now (text key suffix)
  awayUntil: number; // short absences (R-5); 0 = not away
  intent: "none" | "coming" | "waiting" | "evening"; // on her way to him / waits by the door till he is done / will come in the evening
  gown?: boolean; // W-6: he has given her a dress from the village; she wears it when she is in the mood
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
  size: number; // H-16: 0 small, 1 ordinary, 2 large
  asleep: boolean;
  mana: number; // M-5: his own magic, 0..10
  bound: { by: HeroineId; until: number; visited: boolean; toy?: boolean } | null; // K-17: left tied up alone; sheet row 41: with a toy inside
  task: { id: string; left: number; away: boolean; room?: string; started?: number; total?: number; pested?: boolean } | null; // minutes of work still to do; they do not run while he is interrupted
}

export type Line = { key: string; params?: Record<string, string | number>; at?: number }; // at: when it happened, for lines that wait for the next report (05.12)
/** T-4: what the player must answer before time moves on. Never depends on the clock. */
export type Prompt =
  | { kind: "approach"; who: HeroineId; during: string | null; line?: string; waited?: boolean; caught?: boolean; from?: string; fromOther?: HeroineId } // waited: she stood by the door till he was done; caught: she walked in on him by himself (06.12)
  | { kind: "offer"; who: HeroineId; clause: string; why: "edge" | "act"; line?: string } // K-5, B-17: she proposes to write something in
  | { kind: "walkin"; who: HeroineId[] } // he walked in on a scene of theirs
  | { kind: "case"; id: string } // A-2: a suit before the lord's court, two ways to rule
  | { kind: "hypno"; who: HeroineId } // castle-139: she lifts the pendulum - he looks or resists (only while the trance is shallow)
  | { kind: "council" } // C-1: the weekly council asks for his vote on the question at hand
  | { kind: "game"; id: "chess" | "cards" | "dice"; who?: HeroineId } // a game with one of them or in the tavern: how he plays
  | { kind: "solo"; how: string; beats: number; lines: Line[] } // 05.12: "by himself" as a little scene of its own - pace, edge, finish
  | { kind: "talk"; who: HeroineId; lines: Line[]; done: string[] } // 06.12 night: a conversation - he picks what to talk about
  | { kind: "report"; lines: Line[] };

/** One written clause. `her` holds it: an act is what she may do with him, a rule is what he keeps and she watches over. */
export interface ClauseState {
  id: string;
  her: HeroineId;
  mode: "always" | "punish"; // K-2 (shown only in the interface)
  since: number;
  until: number; // K-6: 0 = for good
}
export interface ContractState {
  clauses: ClauseState[];
  access: Record<HeroineId, "asks" | "free" | "any">;
  nights: Record<HeroineId, number>;
  notes: { at: number; key: string; params?: Record<string, string | number> }[]; // K-9: the history lives in the margins
  struck: { id: string; her: HeroineId; at: number }[];
  refuse?: { id: string; her: HeroineId; at: number }[]; // 08.12 (Alexey: "let's try"): a basic act she struck out for herself - needs no clause, but she can refuse it
  term: { by: HeroineId; until: number } | null; // sheet rows 30-31: a term of abstinence she has set; kept to the end, it earns him a scene of his choice
  breatherUntil: number; // K-22: his word pauses the rules for a day
  breatherNext: number;
  rewards: number; // K-22: scenes of his choice earned by keeping a term (spent in the scene mode)
}

/** B-1..B-29: a running scene. Lives in the state like everything else; what is on screen is `lines` until the next step (T-4). */
export interface SceneState {
  nextAct?: string; // castle-161: the act the next round goes on with (her fingers stayed inside)
  earlyStart?: boolean; // castle-130: he came to her on the brim - the first touch finishes him
  held?: Line[]; // castle-129: the act's opening lines, waiting behind the foreplay moment
  seenTag?: string; seenPic?: string; seenLines?: string; seenEnd?: boolean; seenScript?: boolean; // castle-128: coverage - what was already counted in this scene
  // 06.12: the flow of the text - the act shown last and for how many beats, the stage (start / mid / late), keys already shown this scene, his-lead line said
  lastAct?: string;
  actBeats?: number;
  stage?: string;
  seen?: string[];
  deferred?: number;
  holds?: number;
  switchedToFinish?: boolean;
  cuddled?: boolean;
  herUp?: boolean; // he moved from pleasing her to finishing himself
  herPick?: boolean; // she chose the act just now (not his click)
  ledSaid?: boolean;
  mode?: "taken" | "reward"; // 07.12 (A4, A1): he took her by the contract / it is his reward - he leads, in plain positions, and she does not take it back
  hisFinish?: boolean;
  watch?: "sleep"; // 07.12 (A2): her night or morning with him half asleep - he only watches
  frozen?: boolean; bed?: boolean /* castle-157: the scene began in his bed (woken from a nap or a night) */; heat?: boolean; hisSince?: number; script?: string; step?: number; /* 08.12: an unbreakable scenario */ /* 08.12: when he took the lead */ /* 08.12: "she broke loose" - came to have him, plain acts, lets him finish */ // 07.12 (A2 #56): "Freeze" - he feels everything and cannot move or speak // he chose to finish (the rules see it as his doing)
  hisAct?: string; // 07.12 (#24): the act he started himself - she goes on with it or near it
  finishing?: boolean; // 05.12: she decided to finish him, but he is not close yet - she brings him up first
  who: HeroineId; // the one who leads it (or led it before he took over)
  others: HeroineId[]; // B-24: whoever walked in and was let stay
  room: string;
  wanted: string | null; // the act she proposed to write in and waits an answer for
  phase: "acts" | "edge" | "after"; // entry is the first beat, the resolution is the step into "after" (B-6)
  act: string;
  lead: "her" | "him"; // B-4: she leads by default
  pace: number; // -1 slower, 0, 1 harder
  her: number; // her pleasure, 0..100 (B-14)
  herCame: number;
  beats: number;
  plan: number; // how many significant moments she means to take (B-21)
  waves: number; // how many times she has taken him to the edge and back (B-12)
  round: number; // B-19: second and third go
  soft: number; // B-20: beats until he is hard again; 0 = hard
  bound: boolean;
  gag: boolean;
  forceMore: boolean; // an "after" idea: she does not let go and goes for another round
  willing: boolean;
  started: number;
  undressed?: boolean; // castle-140: they are out of their clothes - no more acts or frames in clothes
  undressedNext?: boolean;
  retook?: boolean; // castle-140 (#44): she took the lead back in this scene - a next round stays hers
  openPic?: string; // 09.12 night: the frame of the first moments (potion_feed_kiss)
  pv?: { act: string; key?: string }; // 09.12 day (castle-121): the picture variant fixed when the act began - the picture and the lines agree on it
  finAt?: string; // castle-126: where he came (fin_hand, fin_mouth...) - for the finish frame of acts that have none
  cumPic?: string; // 09.12 night: what she does with it afterwards, drawn (cum_cup, cum_kiss, night_sleep_cleanup...)
  offered: boolean; // one proposal to write something in per scene is enough
  end: string | null; // how it resolved; set once
  cleaning?: boolean; // castle-143: she sat on his face to be cleaned - the after is that
  more: boolean; // she wants another round (B-19)
  note: boolean; // something worth stopping a skip for happened on this beat
  wager?: { a: HeroineId; b: HeroineId; pts: [number, number]; turn: 0 | 1; lean: -1 | 0 | 1 } | null; // X-3: two of them on him race to bring him over; turns alternate, he may lean towards one
  lines: Line[];
}

export interface EcoState {
  grain: number;
  goods: number;
  comp?: Record<string, number>; // rare components of potions (05.12)
  essence: number; // V-3: what Veda collects from him on the edge - the dear ingredient of the strongest potions
  herbs: number; // W-7: the common stock of herbs, grown in Veda's garden
  pop: number;
  jobs: Record<"farm" | "tax" | "craft" | "trade", number>; // E-2
  b: Record<string, number>; // levels of household buildings
  queue: { id: string; until: number } | null; // E-4
  hold: Record<HeroineId, number>; // levels of the heroines' own buildings (P-7)
  chambers: string[]; // P-5: forever
  title: number; // 0, 1 baron, 2 count
  prestige: number; // points in hand
  coinFrac?: number; // the part of an hour's income that has not yet made a whole coin
  earned: number; // coin earned in this run: what the next reset pays prestige for
  ups: Record<string, number>;
  runs: number;
}

export interface CouncilState {
  items: { kind: "night" | "clause" | "complaint" | "coin" | "key" | "access"; her: HeroineId; clause?: string }[];
  at: number;
  veto: boolean; // one veto per council (C-3)
  sway: boolean; // C-4: one promise per council
  canVote: boolean; // C-5
  lines: Line[];
  quiet?: "away" | "under"; // decided without his voice: he is away (Lissa tells it later) or under the table (he hears it)
}

export interface CastleState {
  rivals: Record<string, number>; // X-3: "a:b" -> times a got the better of b (stole the key, threw her out, broke her rule, won a wager)
  promised: HeroineId | null; // C-4: who he bought a vote from at the council with a promise of a night; kept when she next has him
  seen?: Record<string, number>; // castle-128 (Alexey: "how many scenes are reachable, and the same from my game"): what he has seen, counted by kind - act:, act@her:, script:, end:, fin:, pic:, picmiss:, moment:, line:
  seenEv: Record<number, number>; // which ideas from the sheet "Идеи сцен" have already happened, and how many times
  firsts: Record<string, number>; // N-4: the chronicle of first times: what -> the minute it first happened
  lordName: string;
  effects: Record<string, number>; // potions and spells at work: id -> the minute it ends (M-1, M-2)
  stash: Record<string, number>; // W-7: his own potions
  gifted: Record<string, number>; // W-5: the day each of them last got a gift
  side: { kind: string; who: HeroineId[]; room: string; until: number; ev?: number; v?: number }[]; // B-27: scenes that run without him
  key: HeroineId | null; // W-4: who has stolen the key of the cage; null = it is with the one who holds the clause
  council: CouncilState | null;
  calendar: { nights: (HeroineId | null)[]; swapped?: number }; // C-8: whose night each day of the week is
  settings: { pester: number; ecoSpeed: number; yuri: number; red: string[]; tone?: number; short?: number }; // tone: -1 softer, 0, 1 stricter; short: 1 = fewer flavour lines // the player's settings; changeable at any moment
  eco: EcoState;
  scene: SceneState | null;
  contract: ContractState;
  now: number; // T-1: the only clock, absolute minutes from day 1 00:00, only goes forward
  nextId: number;
  agenda: AgendaItem[];
  hero: HeroState;
  her: Record<HeroineId, HeroineState>;
  prompt: Prompt | null;
  missed: Line[]; // B-23: "while you were busy" lines, shown and cleared with the next report
  flags: Record<string, number>;
  weather?: string; // the weather of the day (clear, rain, heat, snow, fog)
  request?: { who: HeroineId; id: string; day: number; until: number; done: boolean; dry?: number } | null; // a small request of the day from one of them
  lastCouncil?: { lines: Line[]; day: number; told: boolean } | null; // C-6: what the council decided without him - Lissa tells it for favor
  moment?: { who: HeroineId[]; key: string; until: number } | null; // a picture for a short thing outside a scene (a flash, a hand under the table, left tied): shown until `until`
  stats: { due: number; fired: number }; // T-7: every scheduled item must fire exactly once
}

export const cs = (state: GameState): CastleState => state.mods[CASTLE_ID] as CastleState;
export const DAY = 1440;
export const dayOf = (now: number) => Math.floor(now / DAY) + 1;
export const minuteOf = (now: number) => now % DAY;
export const hourOf = (now: number) => Math.floor(minuteOf(now) / 60);
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** S-3: how much he takes, diameter in cm. The fist of Lissa fits from 6.5, of the others from 7.5. Decided by Claude 04.12, Alexey may change. */
/** 07.12 night: "2,5 см", not "2.5 см" - the decimal comma for the texts */
export const cmStr = (n: number): string => String(n).replace(".", ",");
export const STRETCH_CM = [2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7.5, 9] as const;
/** A short picture outside a scene: `<first of them>_<act>` for `minutes` (sheet rows 41, 45, 47, 92, 116). */
export function setMoment(S: CastleState, who: HeroineId[], act: string, minutes = 30): void {
  S.moment = { who, key: `${who[0]}_${act}`, until: S.now + minutes };
}
/** X-3: one heroine got the better of another; the winner glows, the loser sulks. Returns a line for the chronicle. */
export function rival(S: CastleState, a: HeroineId, b: HeroineId, why: string): Line {
  S.rivals[`${a}:${b}`] = (S.rivals[`${a}:${b}`] ?? 0) + 1;
  S.her[a].mood = clamp(S.her[a].mood + 3, -100, 100);
  S.her[b].mood = clamp(S.her[b].mood - 3, -100, 100);
  return { key: `rival.${why}`, params: { name: `name.${a}`, other: `name.${b}` } };
}
/** How far a is ahead of b in their score (negative: b leads). */
export const rivalLead = (S: CastleState, a: HeroineId, b: HeroineId) => (S.rivals[`${a}:${b}`] ?? 0) - (S.rivals[`${b}:${a}`] ?? 0);
