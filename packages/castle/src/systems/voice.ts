// Texts that change with the state (Alexey 05.12: "cover it with texts richly - thoughts and lines, different by states").
// Her voice: v.<her>.<topic>.<tier>.<n>, tier by her power over him (low - she plays as an equal or asks, mid - she plays, high - she owns him) or "cross" when she is in a bad mood.
// His thoughts: think.<topic>.<n>, the topic picked by what weighs on him most right now.
import type { Ctx } from "@tc/core";
import { ru as castleRu } from "../locale/ru";
import { cs, hourOf, type CastleState, type HeroineId, type Line } from "../state";
import { ruleHolder } from "./contract";

const has = (k: string) => k in castleRu;
export const tierOf = (S: CastleState, who: HeroineId) => (S.her[who].mood < -8 ? "cross" : S.her[who].power >= 70 ? "high" : S.her[who].power >= 30 ? "mid" : "low");

/** One of her lines on a topic for her state; falls back from her tier to "mid" and to no tier. Never the same line twice in a row. */
export function voice(ctx: Ctx, who: HeroineId, topic: string, params: Record<string, string | number> = {}): Line | null {
  const S = cs(ctx.state), tier = tierOf(S, who);
  for (const t of [tier, "mid", ""]) {
    const base = t ? `v.${who}.${topic}.${t}` : `v.${who}.${topic}`;
    const keys: string[] = [];
    for (let n = 1; n <= 8 && has(`${base}.${n}`); n++) keys.push(`${base}.${n}`);
    if (!keys.length) continue;
    const last = S.flags[`v_${who}_${topic}`] ?? 0;
    let i = ctx.rng.int(0, keys.length - 1);
    if (keys.length > 1 && i + 1 === last) i = (i + 1) % keys.length;
    S.flags[`v_${who}_${topic}`] = i + 1;
    return { key: keys[i]!, params: { name: `name.${who}`, ...params } };
  }
  return null;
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
  if (h.stretch >= 7) return "stretched";
  if (Object.values(S.her).some((x) => x.favor <= -20)) return "owed";
  if (S.weather && S.weather !== "clear" && hour >= 8 && hour < 19 && (S.now / 60) % 3 < 1) return `weather_${S.weather}`;
  if (hour >= 19) return "evening";
  if (hour < 10) return "morning";
  return "calm";
}

/** One of his thoughts for his state, or null if there is no line for it. */
export function thought(ctx: Ctx, forced?: string): Line | null {
  const S = cs(ctx.state), topic = forced ?? thoughtTopic(S);
  const keys: string[] = [];
  for (let n = 1; n <= 8 && has(`think.${topic}.${n}`); n++) keys.push(`think.${topic}.${n}`);
  if (!keys.length) return null;
  const key = ctx.rng.pick(keys);
  const holder = ruleHolder(S, "cage") ?? S.contract.term?.by ?? "marta";
  return { key, params: { days: S.hero.daysDry, name: `name.${holder}` } };
}
