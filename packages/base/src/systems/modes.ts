// NTR and NTS in one place (27.11). NTR = the hidden marriage (she hides it, he does not know), NTS = the open one (he knows, lets it be).
// Any log line can have a wording per mode without code: add "<key>@ntr" and/or "<key>@nts" to the locales and the line
// written in that mode is the variant (the plain key stays the fallback). For behaviour, systems ask ntr() / nts().
import type { GameState, ModApi } from "@tc/core";
import { content } from "../content";
import { bs } from "../state";
import { variantKey } from "../text";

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

// [25.12] The lines a month of play reads most ("she is worn out", "he goes to the toilet", "you did not answer") took their wording by
// chance, and chance gave the same one 20-27 times. For these the wordings go round in turn, each key on its own count.
const TURN = /^log\.(refuse\.why\.|roam\.|ask\.unanswered|crowd\.gathers\.|crowd\.follow\.|take\.tried|approach\.|attend\.serve\.|hint\.tips|enc\.again\.|lodger\.|back\.hall)/;
export function turnKey(state: GameState, key: string): string {
  if (key.includes("#") || key.includes("@") || !TURN.test(key)) return key;
  const b = bs(state) as unknown as { lineTurn?: Record<string, { n: number; at: string }> };
  const t = (b.lineTurn ??= {});
  // (a line can be resolved more than once before it is written: the count moves once per place in the log)
  const at = `${state.turn}:${state.log.length}`;
  const cur = t[key];
  const n = cur && cur.at === at ? cur.n : (cur?.n ?? state.time.day) + 1;
  t[key] = { n, at };
  // "#1" is the first wording said outright: a bare key would be given a wording by chance where the line is shown
  const picked = variantKey(key, (count) => n % count);
  return picked === key ? `${key}#1` : picked;
}

export function registerModes(api: ModApi) {
  api.lines.resolve(modeKey);
  api.lines.resolve(nakedKey);
  api.lines.resolve(turnKey);
}
