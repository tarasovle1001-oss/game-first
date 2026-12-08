// What the screen shows, derived from state every time (B-25, B-26, S-14). Nothing here changes the game.
import type { GameState } from "@tc/core";
import { cs, HERO, HEROINES, type HeroineId } from "./state";

/** B-25: who is in focus - talking to him or coming to him > in his room > wants him more. He is never the main picture. */
export function focusOrder(state: GameState): HeroineId[] {
  const S = cs(state);
  const score = (id: HeroineId) => {
    const h = S.her[id];
    return (S.moment && S.moment.until > S.now && S.moment.who.includes(id) ? 900 : 0) + (S.prompt?.kind === "approach" && S.prompt.who === id ? 1000 : 0) + (S.side.some((x) => x.who.includes(id)) ? 800 : 0) + (h.intent === "coming" ? 500 : 0) + (state.where[id] === state.where[HERO] ? 200 : 0) + h.desire;
  };
  return [...HEROINES].sort((a, b) => score(b) - score(a));
}
// S-14: her mood and desire are shown in words, favor by steps without the number
export const moodWord = (v: number) => (v <= -30 ? "angry" : v <= -8 ? "cold" : v < 8 ? "even" : v < 30 ? "warm" : "glad");
export const desireWord = (v: number) => (v < 25 ? "calm" : v < 50 ? "thinking" : v < 75 ? "wants" : "burning");
export const favorWord = (v: number) => (v <= -20 ? "owed" : v < -5 ? "cool" : v < 15 ? "even" : v < 50 ? "warm" : "fond");

/** W-1, W-6: what she has on right now. Derived, never stored: nude in a scene, home clothes when she rests, the dress he gave her when she is in a good mood (every other day), work clothes otherwise. */
export function outfit(state: GameState, id: HeroineId): "nude" | "home" | "gift" | "work" {
  const S = cs(state), h = S.her[id], sc = S.scene;
  if ((sc && (sc.who === id || sc.others.includes(id)) && sc.act !== "talk") || S.side.some((x) => x.who.includes(id))) return "nude";
  if (["sleep", "rest", "evening", "toilette"].includes(h.doing)) return "home";
  if (h.gown && h.mood >= 8 && (Math.floor(S.now / 1440) + id.length) % 2 === 0) return "gift";
  return "work";
}

/**
 * Picture keys (the 6th topic of the design): what to show for a heroine right now, most specific first.
 * A pack is a folder of files named `<key>.png`, more frames `<key>~2.png` .. `<key>~6.png`, finish frames `<key>~cum.png`, `<key>~cum2.png` next to the game; a missing file falls back to the next key and then to the plain card.
 * Scene with him: `<her>_<act>` by the act's id in the sheet "Акты и сцены". Her own scene: `<her>_her_solo`, a pair: `y_<kind>`. Otherwise a portrait: `<her>_work` / `<her>_nude` / `<her>_rest` (home clothes) / `<her>_gift` (the dress he gave).
 */
/** 08.12 night: the pictures chat drew "he sleeps on" frames too (pack_new: night_sleep_bj, _hj, _ride, _tj, _facesit, _fj, _kiss_body) - a fallback for a night act without its own night frame. */
const SLEEP_ALT: Record<string, string> = { blowjob: "sleep_bj", deepthroat: "sleep_bj", handjob: "sleep_hj", ignore_handjob: "sleep_hj", riding: "sleep_ride", thigh_ride: "sleep_ride", grinding: "sleep_ride", titfuck: "sleep_tj", facesitting: "sleep_facesit", footjob: "sleep_fj", lazy_hump: "sleep_fj", kissing: "sleep_kiss_body", breast_play: "sleep_kiss_body" };
export function pictureKeys(state: GameState, id: HeroineId, sheetId: (act: string) => string): string[] {
  const S = cs(state), sc = S.scene, h = S.her[id];
  // 08.12 night: a scene in the night (she woke him) asks first for its night frame - in bed, in the dark, he half asleep - then the day one
  if (sc && (sc.who === id || sc.others.includes(id)) && sc.act !== "talk") return [...(sc.watch ? [`${sc.who}_night_${sheetId(sc.act)}`, ...(SLEEP_ALT[sheetId(sc.act)] ? [`${sc.who}_night_${SLEEP_ALT[sheetId(sc.act)]}`] : [])] : []), `${sc.who}_${sheetId(sc.act)}`, `${id}_nude`, `${id}_work`];
  if (S.moment && S.moment.until > S.now && S.moment.who.includes(id)) return [S.moment.key, `${id}_work`];
  const side = S.side.find((x) => x.who.includes(id));
  if (side) return side.who.length > 1 ? [`y_${side.kind}`, `${id}_nude`, `${id}_work`] : [`${id}_her_solo`, `${id}_nude`, `${id}_work`];
  if (h.doing === "sleep" || h.doing === "rest" || h.doing === "evening") return [`${id}_rest`, `${id}_work`];
  const gift = outfit(state, id) === "gift";
  if (h.doing === "withHim" || h.doing === "coming") return [...(gift ? [`${id}_gift`] : []), `${id}_wants_him`, `${id}_work`];
  return gift ? [`${id}_gift`, `${id}_work`] : [`${id}_work`];
}

/** B-7: which frame of a key to show. `tick` grows while the scene goes on (a new frame every 3 moments, another set on each round); `cum` - the scene resolved with him coming, the finish frames go first. */
export function pictureMoment(state: GameState, id: HeroineId): { tick: number; cum: boolean; hot: boolean } {
  const S = cs(state), sc = S.scene;
  if (!sc || (sc.who !== id && !sc.others.includes(id))) return { tick: 0, cum: false, hot: false };
  const came = sc.phase === "after" && ["full", "early", "handsfree", "own"].includes(sc.end ?? "");
  // 05.12 (Alexey: "c3 - precum and strings, cum only on his orgasms"): the peak frames `~hot` while he is close (80+) and has not come yet
  return { tick: Math.floor(sc.beats / 3) + (sc.round - 1) * 2, cum: came, hot: !came && sc.phase !== "after" && S.hero.arousal >= 80 };
}
