// NTR and NTS in one place (27.11). NTR = the hidden marriage (she hides it, he does not know), NTS = the open one (he knows, lets it be).
// Any log line can have a wording per mode without code: add "<key>@ntr" and/or "<key>@nts" to the locales and the line
// written in that mode is the variant (the plain key stays the fallback). For behaviour, systems ask ntr() / nts().
import type { GameState, ModApi } from "@tc/core";
import { content } from "../content";
import { bs } from "../state";

export const ntr = (state: GameState) => bs(state).mode === "hidden";
export const nts = (state: GameState) => bs(state).mode === "open";

const EN = content.locales.en ?? {};
const HAS = new Set(Object.keys(EN).filter((k) => k.endsWith("@ntr") || k.endsWith("@nts")));
/** The key of a line as it is written in this mode: its NTR / NTS wording when there is one. */
export function modeKey(state: GameState, key: string): string {
  if (!HAS.size || key.includes("@")) return key;
  const v = `${key}@${ntr(state) ? "ntr" : "nts"}`;
  return HAS.has(v) ? v : key;
}

// [25.12 Alexey: "the context of a scene has to be known for the text to be right"] The same for what she has on: a line that names
// her skirt, her buttons or her apron has a wording "<key>@naked", written when she is on the floor with nothing on at all.
const BARE = new Set(Object.keys(EN).filter((k) => k.endsWith("@naked")));
export function nakedKey(state: GameState, key: string): string {
  if (key.includes("@")) return key;
  const base = key.replace(/#\d+$/, "");
  // she has just danced her clothes off for him: the end of it does not "straighten her skirt" (the line that she dresses follows: encounters.ts)
  const recent = state.log.slice(-14).filter((e) => e.day === state.time.day);
  const danced = recent.map((e) => e.key.startsWith("log.act.striptease.") && !e.key.includes(".refuse")).lastIndexOf(true);
  const stripped = /^log\.enc\.(ends|she_ends|apart)$/.test(base) && danced >= 0 && !recent.slice(danced).some((e) => e.key.startsWith("log.strip.dressed"));
  if (bs(state).heroine.bare !== "all" && !stripped) return key;
  return BARE.has(`${base}@naked`) ? `${base}@naked` : key;
}

export function registerModes(api: ModApi) {
  api.lines.resolve(modeKey);
  api.lines.resolve(nakedKey);
}
