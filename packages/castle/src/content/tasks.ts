// A-2, A-3, A-7 and plain rest: what the lord can spend his own time on. Durations are in minutes (T-2).
export interface TaskDef {
  id: string;
  room: string | null; // where it is done; null = anywhere
  minutes: number;
  hours?: [number, number]; // may only be started inside these hours
  coin: number;
  name: number; // S-8
  away?: boolean; // A-3: out of the castle, nobody comes to him
  public?: boolean; // done before people: an aroused lord risks his face (D-05)
  duo?: string; // A-5: done together with this heroine, who cannot keep her hands to herself
  every?: number; // only on every N-th day
  goto?: string; // 07.12 (#25): where it is done - he and the one who does it with him go there
}
export const TASKS: TaskDef[] = [
  { id: "letters", room: "study", minutes: 60, coin: 5, name: 0.3 },
  { id: "court", room: "hall", minutes: 120, hours: [9, 15], coin: 4, name: 1, public: true },
  { id: "guests", room: "hall", minutes: 120, hours: [17, 21], coin: 20, name: 3, public: true, every: 5 }, // A-4
  { id: "duo_marta", room: null, minutes: 60, coin: 10, name: 0.5, duo: "marta", goto: "storeroom" }, { id: "duo_ingrid", room: null, minutes: 60, coin: 0, name: 1, duo: "ingrid", goto: "yard" },
  { id: "duo_lissa", room: null, minutes: 45, coin: 0, name: 0, duo: "lissa" }, { id: "duo_isolde", room: null, minutes: 90, coin: 8, name: 2, duo: "isolde", public: true, goto: "hall" }, { id: "duo_veda", room: null, minutes: 45, coin: 0, name: 0, duo: "veda", goto: "infirmary" },
  { id: "rounds", room: "yard", minutes: 240, hours: [7, 14], coin: 14, name: 1, away: true },
  { id: "herbs", room: "yard", minutes: 60, hours: [6, 20], coin: 0, name: 0 }, // M-6: he may go for herbs himself
  { id: "morning", room: "hall", minutes: 45, hours: [8, 10], coin: 5, name: 1, public: true, every: 2 }, // A-1: the morning council of the household, every other day
  { id: "hunt", room: "yard", minutes: 300, hours: [7, 12], coin: 10, name: 4, away: true, every: 10 }, // A-8: the hunt, Ingrid rides along
  { id: "tourney", room: "yard", minutes: 180, hours: [10, 16], coin: -20, name: 5, public: true, every: 15 }, // A-8: a tournament before the whole county
  { id: "read", room: "library", minutes: 60, coin: 0, name: 0.5 }, // R-3: the library - reading brings back his own magic
  { id: "rest", room: null, minutes: 30, coin: 0, name: 0 },
];
