// A-2, A-3, A-7 and plain rest: what the lord can spend his own time on. Durations are in minutes (T-2).
export interface TaskDef {
  id: string;
  room: string | null; // where it is done; null = anywhere
  minutes: number;
  hours?: [number, number]; // may only be started inside these hours
  coin: number;
  name: number; // S-8
  away?: boolean; // A-3: out of the castle, nobody comes to him
}
export const TASKS: TaskDef[] = [
  { id: "letters", room: "study", minutes: 60, coin: 6, name: 0.5 },
  { id: "court", room: "hall", minutes: 120, hours: [9, 15], coin: 4, name: 2 },
  { id: "rounds", room: "yard", minutes: 240, hours: [7, 14], coin: 14, name: 1, away: true },
  { id: "herbs", room: "yard", minutes: 60, hours: [6, 20], coin: 0, name: 0 }, // M-6: he may go for herbs himself
  { id: "rest", room: null, minutes: 30, coin: 0, name: 0 },
];
