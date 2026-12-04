// What the screen shows, derived from state every time (B-25, B-26, S-14). Nothing here changes the game.
import type { GameState } from "@tc/core";
import { cs, HERO, HEROINES, type HeroineId } from "./state";

/** B-25: who is in focus - talking to him or coming to him > in his room > wants him more. He is never the main picture. */
export function focusOrder(state: GameState): HeroineId[] {
  const S = cs(state);
  const score = (id: HeroineId) => {
    const h = S.her[id];
    return (S.prompt?.kind === "approach" && S.prompt.who === id ? 1000 : 0) + (S.side.some((x) => x.who.includes(id)) ? 800 : 0) + (h.intent === "coming" ? 500 : 0) + (state.where[id] === state.where[HERO] ? 200 : 0) + h.desire;
  };
  return [...HEROINES].sort((a, b) => score(b) - score(a));
}
// S-14: her mood and desire are shown in words, favor by steps without the number
export const moodWord = (v: number) => (v <= -30 ? "angry" : v <= -8 ? "cold" : v < 8 ? "even" : v < 30 ? "warm" : "glad");
export const desireWord = (v: number) => (v < 25 ? "calm" : v < 50 ? "thinking" : v < 75 ? "wants" : "burning");
export const favorWord = (v: number) => (v <= -20 ? "owed" : v < -5 ? "cool" : v < 15 ? "even" : v < 50 ? "warm" : "fond");
