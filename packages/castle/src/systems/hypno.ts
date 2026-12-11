import type { ModApi } from "@tc/core";
import { clamp, cs, HERO, HEROINES, hourOf, setMoment, type HeroineId } from "../state";
import { has, ruleHolder } from "./contract";
import { orgasm } from "./hero";
import { hasPic } from "../view";
import { vary } from "./voice";
import { dryLocked } from "./alchemy";
import { startScene } from "./scene";

/**
 * castle-138 (Alexey 11.12 12:10 "femdom plus hypnosis"): her sessions with the pendulum and what they leave in him.
 * `flags.trance` 0..5 is how deep he goes - it grows by one with each session he does not resist (at most one a day).
 * Each step opens an anchor she may use at any hour: 1 - a snap and he is hard, 2 - a snap and he sleeps where he sits,
 * 3 - the phantom hand (she strokes the air, he feels it), 4 - in trance he serves her (licks, strokes by her count, lies switched off under her),
 * 5 - a snap and he comes untouched. The report says why: the depth and what it opened.
 * And the reverse (12:14): Lissa hands him the pendulum and "gives in" - a scene for his pleasure; at the end she owns up, or never does.
 */
export const tranceDepth = (S: { flags: Record<string, number> }) => S.flags.trance ?? 0;

export function registerHypno(api: ModApi): void {
  api.events.on("castle:hour", (ctx) => {
    const S = cs(ctx.state), hero = S.hero, hour = hourOf(S.now);
    if (S.scene || S.prompt || hero.asleep || hour < 9 || hour > 21) return;
    const here = HEROINES.filter((h) => S.her[h].doing !== "sleep" && ctx.state.where[h] === ctx.state.where[HERO] && S.her[h].intent === "none" && S.her[h].awayUntil <= S.now && S.her[h].mood > -10);
    if (!here.length) return;
    const her: HeroineId = ctx.rng.pick(here), h = S.her[her], depth = tranceDepth(S), p = { name: `name.${her}` };
    const cage = !!ruleHolder(S, "cage"), limp = (S.effects.limp ?? 0) > S.now, busy = !!hero.task;
    const say = (key: string, extra: Record<string, number | string> = {}) => S.missed.push({ key, params: { ...p, ...extra } });
    const seen = (k: string) => ((S.seen ??= {})[`hypno:${k}`] = (S.seen[`hypno:${k}`] ?? 0) + 1);

    // the reverse: Lissa plays along with HIS hypnosis
    if (her === "lissa" && !busy && !cage && !limp && hour >= 17 && h.mood >= 5 && hasPic("lissa", "fake_trance") && (S.flags.fakeAt ?? -99999) < S.now - 3 * 1440 && ctx.rng.chance(0.35)) {
      const acts = [...(has(S, "lissa", "oral_him") ? ["oral_him"] : []), ...(has(S, "lissa", "vaginal") ? ["vaginal"] : []), ...(has(S, "lissa", "titfuck") ? ["titfuck"] : [])];
      if (!acts.length) acts.push("hands");
      S.flags.fake = 1; S.flags.fakeAt = S.now; seen("fake");
      startScene(ctx, "lissa", true, ctx.rng.pick(acts), [{ key: vary(ctx, "fake.start.1"), params: p }], "reward");
      const sc2 = cs(ctx.state).scene as { openPic?: string } | null; if (sc2) sc2.openPic = "fake_trance";
      return;
    }

    // a session: at most once a day, by one who has the power (or the craft: Isolde's eyes, Veda's pendulum)
    if (!busy && depth < 5 && (h.power >= 10 || her === "isolde" || her === "veda") && hasPic(her, "hypno_pendulum") && (S.flags.tranceAt ?? -99999) < S.now - 1200 && ctx.rng.chance(0.4)) {
      S.flags.tranceAt = S.now;
      const resist = depth === 0 ? 0.3 : depth === 1 ? 0.15 : 0;
      if (ctx.rng.chance(resist)) { seen("resist"); say(vary(ctx, "hypno.resist.1")); say("hypno.why.resist", { n: depth }); return; }
      S.flags.trance = depth + 1; hero.arousal = clamp(hero.arousal + 10, 0, 100); seen("session");
      setMoment(S, [her], "hypno_pendulum", 20);
      say(vary(ctx, `hypno.session.${her}.1`)); say(`hypno.depth.${depth + 1}`);
      return;
    }

    // the anchors: not more often than once in three hours
    if (depth < 1 || (S.flags.anchorAt ?? -99999) > S.now - 300 || !ctx.rng.chance(0.3)) return;
    const opts: [string, boolean][] = [
      ["snap_hard", !cage && !limp],
      ["sleep_snap", depth >= 2 && !busy && hour >= 12 && hour <= 18],
      ["phantom", depth >= 3 && !busy && !cage && !limp],
      ["trance_lick", depth >= 4 && !busy && has(S, her, "oral_her")],
      ["trance_stroke", depth >= 4 && !busy && !cage && !limp],
      ["trance_ride", depth >= 4 && !busy && !cage && !limp && has(S, her, "vaginal")],
      ["snap_cum", depth >= 5 && !cage && !limp && !dryLocked(S) && hero.arousal >= 60 && !ruleHolder(S, "ask_to_cum")],
    ];
    const can = opts.filter(([k, ok]) => ok && hasPic(her, `hypno_${k === "snap_cum" ? "snap_hard" : k}`)).map(([k]) => k);
    if (!can.length) return;
    const k = ctx.rng.pick(can);
    S.flags.anchorAt = S.now; seen(k);
    setMoment(S, [her], `hypno_${k === "snap_cum" ? "snap_hard" : k}`, k === "sleep_snap" ? 30 : 15);
    say(vary(ctx, `hypno.${k}.1`));
    if (k === "snap_hard") hero.arousal = Math.max(hero.arousal, 70);
    else if (k === "sleep_snap") (hero.arousal = clamp(hero.arousal + 15, 0, 100)), (h.desire = clamp(h.desire - 20, 0, 100)), say(vary(ctx, "hypno.sleep_snap.after.1"));
    else if (k === "phantom") { hero.arousal = clamp(hero.arousal + 35, 0, 100); if (hero.arousal >= 100 && !dryLocked(S)) S.missed.push(...orgasm(ctx, "handsfree")), say(vary(ctx, "hypno.phantom.cum.1")); }
    else if (k === "trance_lick") (h.desire = 0), (h.mood = clamp(h.mood + 2, -100, 100)), (hero.arousal = clamp(hero.arousal + 10, 0, 100));
    else if (k === "trance_stroke") hero.arousal = Math.max(hero.arousal, 95);
    else if (k === "trance_ride") (h.desire = 0), (hero.arousal = clamp(hero.arousal + 25, 0, 97));
    else if (k === "snap_cum") S.missed.push(...orgasm(ctx, "handsfree"));
  });
}
