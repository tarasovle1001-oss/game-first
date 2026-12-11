// Texts that change with the state (Alexey 05.12: "cover it with texts richly - thoughts and lines, different by states").
// Her voice: v.<her>.<topic>.<tier>.<n>, tier by her power over him (low - she plays as an equal or asks, mid - she plays, high - she owns him) or "cross" when she is in a bad mood.
// His thoughts: think.<topic>.<n>, the topic picked by what weighs on him most right now.
import type { Ctx } from "@tc/core";
import { ru as castleRu } from "../locale/ru";
import { cs, HEROINES, hourOf, type CastleState, type HeroineId, type Line } from "../state";
import { ruleHolder } from "./contract";
import { ROOMS } from "../content/rooms";
import { HERO } from "../state";
import { fitsAct, sceneAct } from "./fit";

const has = (k: string) => k in castleRu;
export const tierOf = (S: CastleState, who: HeroineId) => (S.her[who].mood < -8 ? "cross" : S.her[who].power >= 70 ? "high" : S.her[who].power >= 30 ? "mid" : "low");

/** One of her lines on a topic for her state; falls back from her tier to "mid" and to no tier. Never the same line twice in a row. */
export const BED_ROOMS = new Set(["bedchamber", "isolde_rooms", "quiet", "servants", "infirmary"]);
export const BEDS = /кроват|постел|подушк|одеял|простын/i;
export function voice(ctx: Ctx, who: HeroineId, topic: string, params: Record<string, string | number> = {}): Line | null {
  const S = cs(ctx.state), tier = tierOf(S, who);
  for (const t of [tier, "mid", ""]) {
    const base = t ? `v.${who}.${topic}.${t}` : `v.${who}.${topic}`;
    const keys: string[] = [];
    for (let n = 1; n <= 8 && has(`${base}.${n}`); n++) keys.push(`${base}.${n}`);
    // 06.12 night: in the yard she does not "sit on the edge of the bed" or "kick the door open" - lines that need a door or a bed only where there is one
    if (topic === "come" && keys.length > 1) {
      const cls = ROOMS.find((r) => r.id === ctx.state.where[HERO])?.cls;
      const bad = cls === "outside" ? /двер|порог|кроват|постел|засов|запира|входит|заходит|вламыва|заглядыва/i : cls === "state" ? /двер|порог|кроват|постел|засов|запира/i : cls === "work" ? /кроват|постел/i : null;
      const ok = bad ? keys.filter((k) => !bad.test(castleRu[k] ?? "")) : keys;
      if (ok.length) keys.splice(0, keys.length, ...ok);
    }
    // 07.12 night (play.ts: in Marta's storeroom she "tucks the blanket around you"): in a scene where there is no bed, no lines about beds and blankets
    if (S.scene && !BED_ROOMS.has(S.scene.room) && keys.length) { const ok = keys.filter((k) => !BEDS.test(castleRu[k] ?? "")); keys.splice(0, keys.length, ...ok); }
    // 07.12 (#43 #23 #60): in a scene, only lines that agree with what her hands and mouth are doing
    const act = sceneAct(S, who);
    { const cg = !!ruleHolder(S, "cage"), ok = keys.filter((k) => fitsAct(k, act, cg)); keys.splice(0, keys.length, ...ok); } // castle-121: outside scenes too (feet only by contract)
    if (!keys.length) continue;
    const last = S.flags[`v_${who}_${topic}`] ?? 0;
    // 06.12 night: a single line for this state, said just now - let the caller's plain line speak instead of the same words twice
    if (keys.length === 1 && last === 1 && S.now - (S.flags[`vt_${who}_${topic}`] ?? -1e9) < 60) continue;
    S.flags[`vt_${who}_${topic}`] = S.now;
    const prev = S.flags[`vp_${who}_${topic}`] ?? 0;
    let i = ctx.rng.int(0, keys.length - 1);
    // 06.12 night: not the last one, and with 3+ lines not the one before it either
    for (let k = 0; k < keys.length && (i + 1 === last || (keys.length > 2 && i + 1 === prev)); k++) i = (i + 1) % keys.length;
    S.flags[`vp_${who}_${topic}`] = last;
    S.flags[`v_${who}_${topic}`] = i + 1;
    return { key: keys[i]!, params: { name: `name.${who}`, ...params } };
  }
  return null;
}

/** 06.12 night: a line that has variants key, key.2 ... key.6 - one of them, not the one said last time. */
export function vary(ctx: Ctx, key: string): string {
  // "x.1" means the numbered set x.1 ... x.8; any other key - itself plus key.2 ... key.6
  const base = key.endsWith(".1") ? key.slice(0, -2) : null;
  const S = cs(ctx.state), keys = (base ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => `${base}.${n}`) : [key, ...[2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `${key}.${n}`)]) /* castle-148: up to 12 / 10 variants (night run: the solo and dirty-talk lines repeated 5-10 times in three days) */.filter((k) => has(k));
  if (keys.length < 2) return key;
  const last = S.flags[`vary_${key}`] ?? -1;
  let i = ctx.rng.int(0, keys.length - 1);
  if (i === last) i = (i + 1) % keys.length;
  S.flags[`vary_${key}`] = i;
  return keys[i]!;
}

/** What weighs on him most right now - the topic of a thought. */
export function thoughtTopic(S: CastleState): string {
  const h = S.hero, hour = hourOf(S.now);
  const cage = ruleHolder(S, "cage"), term = S.contract.term && S.contract.term.until > S.now;
  if (h.bound) return "bound";
  if (cage && h.daysDry >= 3) return "cage_long";
  if (cage) return "cage";
  if (term && h.arousal >= 60) return "term_hard";
  if (term) return "term";
  if (h.arousal >= 85) return "edge";
  if (h.arousal >= 55) return "hot";
  if (h.daysDry >= 5) return "dry";
  if (h.stretch >= 7 && S.now - (S.flags.stretchAt ?? -1e9) < 2 * 1440) return "stretched"; // 07.12 (#50): only in the days after he was stretched further
  if (Object.values(S.her).some((x) => x.favor <= -20)) return "owed";
  // 06.12 night (Claude played: "morning, nobody wanted you yet" after two scenes; "a quiet minute" right after one): what just happened comes first
  if (lastWith(S) && S.now - lastWith(S)!.at < 120) return "after";
  if (S.weather && S.weather !== "clear" && hour >= 8 && hour < 19 && (S.now / 60) % 3 < 1) return `weather_${S.weather}`;
  if (hour >= 19) return "evening";
  const today6 = Math.floor(S.now / 1440) * 1440 + 360;
  if (hour < 10 && !(lastWith(S) && lastWith(S)!.at >= today6)) return "morning";
  if (lastWith(S) && S.now - lastWith(S)!.at < 240) return "after";
  return "calm";
}

/** Who he was with last and when (S.flags.last_<her>, set when a scene closes). */
export function lastWith(S: CastleState): { who: HeroineId; at: number } | null {
  let best: { who: HeroineId; at: number } | null = null;
  for (const h of HEROINES) { const at = S.flags[`last_${h}`]; if (at !== undefined && (!best || at > best.at)) best = { who: h, at }; }
  return best;
}

/** One of his thoughts for his state, or null if there is no line for it. 06.12 night: not more often than once in two hours (a scene's edge aside),
 *  and never the same line twice in a row. */
export function thought(ctx: Ctx, forced?: string): Line | null {
  const S = cs(ctx.state), topic = forced ?? thoughtTopic(S);
  if (!forced && S.now - (S.flags.thoughtAt ?? -1e9) < 120) return null;
  const keys: string[] = [];
  for (let n = 1; n <= 8 && has(`think.${topic}.${n}`); n++) keys.push(`think.${topic}.${n}`);
  if (!keys.length) return null;
  const lastN = S.flags[`th_${topic}`] ?? 0, fresh = keys.filter((_, i) => i + 1 !== lastN);
  const key = ctx.rng.pick(fresh.length ? fresh : keys);
  S.flags[`th_${topic}`] = keys.indexOf(key) + 1;
  if (!forced) S.flags.thoughtAt = S.now;
  const holder = topic === "after" ? lastWith(S)!.who : ruleHolder(S, "cage") ?? S.contract.term?.by ?? "marta";
  return { key, params: { days: S.hero.daysDry, name: `name.${holder}` } };
}
