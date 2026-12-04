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

/**
 * Picture keys (the 6th topic of the design): what to show for a heroine right now, most specific first.
 * A pack is a folder of files named `<key>.png` (or `<key>~2.png` for a second frame) next to the game; a missing file falls back to the next key and then to the plain card.
 * Scene with him: `<her>_<act>` by the act's id in the sheet "Акты и сцены". Her own scene: `<her>_her_solo`, a pair: `y_<kind>`. Otherwise a portrait: `<her>_work` / `<her>_nude` / `<her>_rest`.
 */
export function pictureKeys(state: GameState, id: HeroineId, sheetId: (act: string) => string): string[] {
  const S = cs(state), sc = S.scene, h = S.her[id];
  if (sc && (sc.who === id || sc.others.includes(id)) && sc.act !== "talk") return [`${sc.who}_${sheetId(sc.act)}`, `${id}_nude`, `${id}_work`];
  const side = S.side.find((x) => x.who.includes(id));
  if (side) return side.who.length > 1 ? [`y_${side.kind}`, `${id}_nude`, `${id}_work`] : [`${id}_her_solo`, `${id}_nude`, `${id}_work`];
  if (h.doing === "sleep" || h.doing === "rest" || h.doing === "evening") return [`${id}_rest`, `${id}_work`];
  if (h.doing === "withHim" || h.doing === "coming") return [`${id}_wants_him`, `${id}_work`];
  return [`${id}_work`];
}
