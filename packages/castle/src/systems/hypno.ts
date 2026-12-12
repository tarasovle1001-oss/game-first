import type { Ctx, ModApi } from "@tc/core";
import { clamp, cs, HERO, HEROINES, hourOf, setMoment, type HeroineId, type Line } from "../state";
import { has, openLevel, ruleHolder } from "./contract";
import { orgasm } from "./hero";
import { hasPic } from "../view";
import { vary } from "./voice";
import { dryLocked, spillOk } from "./alchemy";
import { startScene } from "./scene";
import { report } from "./heroines";

/**
 * castle-138/139 (Alexey 11.12 "femdom plus hypnosis"): her sessions with the pendulum and what they leave in him.
 * `flags.trance` 0..5 is how deep he goes - one step with each session he does not hold out against (about one a day).
 * While it is shallow (0-2) she asks and he chooses: to look or to resist (it holds 70 / 50 / 25%); from 3 on she does not ask.
 * Each step opens an anchor she may use at any hour: 1 - a snap and he is hard (at the council too), 2 - a snap and he sleeps where he sits,
 * 3 - the phantom hand, and a suggestion for the day ("it is tiny": he sees himself tiny; "lick when she sits down"),
 * 4 - in trance he serves her (licks, strokes by her count, lies switched off under her), and the word-lock: he cannot come until she says the word,
 * 5 - a snap and he comes untouched. The report says why: the depth and what it opened.
 * The reverse: Lissa hands him the pendulum and "gives in" - a scene for his pleasure; at the end she owns up, or never does.
 */
export const tranceDepth = (S: { flags: Record<string, number> }) => S.flags.trance ?? 0;
const HOLD = [0.7, 0.5, 0.25];

function session(ctx: Ctx, her: HeroineId, resisted: boolean): Line[] {
  const S = cs(ctx.state), depth = tranceDepth(S), p = { name: `name.${her}` };
  const seen = (k: string) => ((S.seen ??= {})[`hypno:${k}`] = (S.seen[`hypno:${k}`] ?? 0) + 1);
  S.flags.tranceAt = S.now;
  if (resisted && ctx.rng.chance(HOLD[depth] ?? 0)) {
    seen("resist"); S.her[her].mood = clamp(S.her[her].mood - 2, -100, 100);
    return [{ key: vary(ctx, "hypno.resist.1"), params: p }, { key: "hypno.why.resist", params: { n: depth, pct: Math.round((HOLD[depth] ?? 0) * 100) } }];
  }
  S.flags.trance = depth + 1; S.hero.arousal = clamp(S.hero.arousal + 10, 0, 100); seen("session");
  if (!resisted) S.her[her].mood = clamp(S.her[her].mood + 1, -100, 100);
  setMoment(S, [her], "hypno_pendulum", 20);
  return [...(resisted ? [{ key: vary(ctx, "hypno.resist.fail.1"), params: p }, { key: "hypno.why.fail", params: { n: depth, pct: Math.round((1 - (HOLD[depth] ?? 0)) * 100) } }] : []), { key: vary(ctx, `hypno.session.${her}.1`), params: p }, { key: `hypno.depth.${depth + 1}` }];
}

export function registerHypno(api: ModApi): void {
  api.actions.register({
    id: "castle/hypno",
    labelKey: "act.hypno",
    describe: (a) => ({ key: `act.hypno.${a.payload!.how}` }),
    enumerate(state) {
      const S = cs(state);
      return S.prompt?.kind === "hypno" ? ["look", "resist"].map((how) => ({ type: "castle/hypno", payload: { how } })) : [];
    },
    apply(ctx, a) {
      const S = cs(ctx.state), who = (S.prompt as { who: HeroineId }).who;
      S.prompt = null;
      report(ctx, session(ctx, who, a.payload!.how === "resist"));
    },
  });

  api.events.on("castle:hour", (ctx) => {
    const S = cs(ctx.state), hero = S.hero, hour = hourOf(S.now);
    if (S.scene || S.prompt || hero.asleep || hour < 9 || hour > 21) return;
    if ((S.flags.remoteAt ?? -1e9) > S.now - 50 || S.flags.activity) return; // castle-140 (#42 "a mess of text"): one such thing in an hour - not her session, a phantom mouth and a snap at once; and not in the middle of a game with her
    if (S.flags.wordBy && !dryLocked(S)) { delete S.flags.wordBy; S.missed.push({ key: "hypno.word.fade" }); }
    const free = (h: HeroineId) => S.her[h].doing !== "sleep" && S.her[h].intent === "none" && S.her[h].awayUntil <= S.now && S.her[h].mood > -10 && !S.side.some((x) => x.who.includes(h));
    const here = HEROINES.filter((h) => free(h) && ctx.state.where[h] === ctx.state.where[HERO]);
    const depth = tranceDepth(S), cage = !!ruleHolder(S, "cage"), limp = (S.effects.limp ?? 0) > S.now, busy = !!hero.task;
    const seen = (k: string) => ((S.flags.remoteAt = S.now), ((S.seen ??= {})[`hypno:${k}`] = (S.seen[`hypno:${k}`] ?? 0) + 1));

    // a session: about once a day, by one who has the power (or the craft: Isolde's eyes, Veda's pendulum); if no one is near, she comes for it herself
    if (depth < 5 && (S.flags.tranceAt ?? -99999) < S.now - 1200) {
      const able = (h: HeroineId) => (S.her[h].power >= 10 || h === "isolde" || h === "veda") && hasPic(h, "hypno_pendulum");
      const out = ctx.state.where[HERO] === "village"; // castle-140 (#28 "Isolde walked all the way to the village to hypnotise me"): only in the castle she comes for it
      const near = here.filter(able), far = near.length || busy || out ? [] : HEROINES.filter((h) => free(h) && able(h) && ctx.state.where[h] !== "village"); // at his work only she who is already beside him
      const who0 = near.length && ctx.rng.chance(busy ? 0.15 : 0.4) ? ctx.rng.pick(near) : far.length && ctx.rng.chance(0.12) ? ctx.rng.pick(far) : undefined;
      // castle-145 (night read: "Veda comes into the kitchen - 'sit, a session today' - with Marta and Lissa right there"): a session only without other eyes
      const who = who0 && !HEROINES.some((h) => h !== who0 && ctx.state.where[h] === ctx.state.where[HERO] && S.her[h].doing !== "sleep") ? who0 : undefined;
      if (who) {
        S.flags.remoteAt = S.now;
        if (!near.length) (ctx.state.where[who] = ctx.state.where[HERO]!), S.missed.push({ key: ["bedchamber", "isolde_rooms", "infirmary", "servants", "storeroom", "quiet", "study", "library", "laboratory"].includes(ctx.state.where[HERO]!) ? vary(ctx, "hypno.come.1") : "hypno.come.1", params: { name: `name.${who}` } }); // castle-151: "comes in without knocking and shuts the door" only where there is a door of a room
        if (depth < 3) { S.prompt = { kind: "hypno", who }; return; }
        S.missed.push(...session(ctx, who, false));
        return;
      }
    }
    if (!here.length) return;
    const her: HeroineId = ctx.rng.pick(here), h = S.her[her], p = { name: `name.${her}` };
    const say = (key: string, extra: Record<string, number | string> = {}) => S.missed.push({ key, params: { ...p, ...extra } });

    // the reverse: Lissa plays along with HIS hypnosis
    if (her === "lissa" && !busy && !cage && !limp && hour >= 17 && h.mood >= 5 && hasPic("lissa", "fake_trance") && (S.flags.fakeAt ?? -99999) < S.now - 3 * 1440 && ctx.rng.chance(0.35)) {
      const acts = [...(has(S, "lissa", "oral_him") ? ["oral_him"] : []), ...(has(S, "lissa", "vaginal") ? ["vaginal"] : []), ...(has(S, "lissa", "titfuck") ? ["titfuck"] : [])];
      if (!acts.length) acts.push("hands");
      S.flags.fake = 1; S.flags.fakeAt = S.now; seen("fake");
      startScene(ctx, "lissa", true, ctx.rng.pick(acts), [{ key: vary(ctx, "fake.start.1"), params: p }], "reward");
      const sc2 = cs(ctx.state).scene as { openPic?: string } | null; if (sc2) sc2.openPic = "fake_trance";
      return;
    }

    // the suggestion of the day works by itself: she sits down - he is on his knees
    if ((S.effects.sug_lick ?? 0) > S.now && !busy && has(S, her, "oral_her") && hasPic(her, "hypno_trance_lick") && (S.flags.anchorAt ?? -99999) < S.now - 120 && ctx.rng.chance(0.3)) {
      S.flags.anchorAt = S.now; seen("sug_lick"); setMoment(S, [her], "hypno_trance_lick", 15);
      (h.desire = 0), (h.mood = clamp(h.mood + 2, -100, 100)), (hero.arousal = clamp(hero.arousal + 10, 0, 100));
      say(vary(ctx, "hypno.sug_lick.1"));
      return;
    }
    // the word: she who locked him lets him go when she pleases
    if (S.flags.wordBy === HEROINES.indexOf(her) + 1 && dryLocked(S) && ctx.rng.chance(0.25)) {
      delete S.flags.wordBy; delete S.effects.dry_lock; seen("word_free"); S.flags.anchorAt = S.now;
      say(vary(ctx, "hypno.word.free.1"));
      if (hero.arousal >= 70 && spillOk(S, her)) S.missed.push(...orgasm(ctx, "handsfree")), setMoment(S, [her], "hypno_snap_hard", 15), say(vary(ctx, "hypno.word.free.cum.1"));
      return;
    }

    // the anchors: not more often than once in five hours
    if (depth < 1 || (S.flags.anchorAt ?? -99999) > S.now - 300 || !ctx.rng.chance(0.3)) return;
    const opts: [string, boolean, string][] = [
      ["snap_hard", !cage && !limp, "hypno_snap_hard"],
      ["sleep_snap", depth >= 2 && !busy && hour >= 12 && hour <= 18, "hypno_sleep_snap"],
      ["phantom", depth >= 3 && !busy && !cage && !limp, "hypno_phantom"],
      ["sug_tiny", depth >= 3 && !busy && hero.size > 0 && !((S.effects.sug_tiny ?? 0) > S.now), "hypno_pendulum"],
      ["sug_lick", depth >= 3 && !busy && has(S, her, "oral_her") && !((S.effects.sug_lick ?? 0) > S.now), "hypno_pendulum"],
      ["trance_lick", depth >= 4 && !busy && has(S, her, "oral_her"), "hypno_trance_lick"],
      ["trance_stroke", depth >= 4 && !busy && !cage && !limp, "hypno_trance_stroke"],
      ["trance_ride", depth >= 4 && !busy && !cage && !limp && has(S, her, "vaginal"), "hypno_trance_ride"],
      ["word", depth >= 4 && !busy && !cage && !dryLocked(S), "hypno_pendulum"],
      ["snap_cum", depth >= 5 && spillOk(S, her) && hero.arousal >= 40 && !ruleHolder(S, "ask_to_cum"), "hypno_snap_hard"],
    ];
    const can = opts.filter(([, ok, pic]) => ok && hasPic(her, pic));
    if (!can.length) return;
    // the deeper anchors come up as often as the first one
    const deep = can.filter(([k]) => k !== "snap_hard"), [k, , pic] = deep.length && ctx.rng.chance(0.7) ? ctx.rng.pick(deep) : ctx.rng.pick(can);
    S.flags.anchorAt = S.now; seen(k);
    setMoment(S, [her], pic, k === "sleep_snap" ? 30 : 15);
    say(vary(ctx, k === "snap_hard" && busy && openLevel(S) >= 2 ? "hypno.snap_hard.council.1" : `hypno.${k}.1`));
    if (k === "snap_hard") (hero.arousal = Math.max(hero.arousal, 70)), busy && openLevel(S) >= 2 && (S.flags.seen = (S.flags.seen ?? 0) + 1); // castle-142: standing up before the council counts as seen
    else if (k === "sleep_snap") (hero.arousal = clamp(hero.arousal + 15, 0, 100)), (h.desire = clamp(h.desire - 20, 0, 100)), say(vary(ctx, "hypno.sleep_snap.after.1"));
    else if (k === "phantom") { hero.arousal = clamp(hero.arousal + 35, 0, 100); if (hero.arousal >= 100 && spillOk(S, her)) S.missed.push(...orgasm(ctx, "handsfree")), say(vary(ctx, "hypno.phantom.cum.1")); else if (hero.arousal >= 100) hero.arousal = 97; }
    else if (k === "sug_tiny") S.effects.sug_tiny = S.now + 12 * 60;
    else if (k === "sug_lick") S.effects.sug_lick = S.now + 12 * 60;
    else if (k === "trance_lick") (h.desire = 0), (h.mood = clamp(h.mood + 2, -100, 100)), (hero.arousal = clamp(hero.arousal + 10, 0, 100));
    else if (k === "trance_stroke") hero.arousal = Math.max(hero.arousal, 95);
    else if (k === "trance_ride") (h.desire = 0), (hero.arousal = clamp(hero.arousal + 25, 0, 97));
    else if (k === "word") (S.effects.dry_lock = S.now + 24 * 60), (S.flags.wordBy = HEROINES.indexOf(her) + 1), (hero.arousal = Math.max(hero.arousal, 60));
    else if (k === "snap_cum") S.missed.push(...orgasm(ctx, "handsfree"));
  });
}
