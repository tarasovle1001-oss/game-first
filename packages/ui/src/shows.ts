// What the player is shown (30.11, Alexey: "one base: what the bots saw and what I saw"). After every move the scene on screen is
// counted by its type and picture key, kept in the browser across games, and written into the playtest report (=== shows ===).
// tools/shows-report.ts puts it next to the bots (bots-themes.json) and the pack.
import { pictureScene } from "@tc/base";
import { sceneKey } from "@tc/core";
import type { GameState } from "@tc/core";
import { engine } from "./game";

const KEY = "test-city.shows";
export type Shows = { v: 1; since: string; builds: string[]; moves: number; scenes: Record<string, number>; keys: Record<string, number> };
const empty = (): Shows => ({ v: 1, since: new Date().toISOString().slice(0, 16), builds: [], moves: 0, scenes: {}, keys: {} });
export function loadShows(): Shows {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "null") as Shows | null;
    return s?.v === 1 ? s : empty();
  } catch {
    return empty();
  }
}
let cache: Shows | null = null;
let dirty = 0;
/** One move: the picture now on screen. Saved every few moves (localStorage is slow to write each time). */
export function countShow(state: GameState, build: string) {
  const d = pictureScene(engine, state);
  if (!d) return;
  const s = (cache ??= loadShows());
  if (!s.builds.includes(build)) s.builds.push(build);
  s.moves += 1;
  s.scenes[d.type] = (s.scenes[d.type] ?? 0) + 1;
  const k = sceneKey(d);
  s.keys[k] = (s.keys[k] ?? 0) + 1;
  if (++dirty >= 10) flushShows();
}
export function flushShows() {
  if (!cache) return;
  dirty = 0;
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    /* storage unavailable (file://, private mode): the counts live until the tab closes */
  }
}
export const resetShows = () => {
  cache = empty();
  flushShows();
};
if (typeof window !== "undefined") window.addEventListener("beforeunload", flushShows);
