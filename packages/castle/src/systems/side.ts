// What happens beside the main scene: heroines alone and with each other (B-27, X-2), him left tied up and whoever walks in on that (H-02, H-03, K-17),
// and the scene of his own choice he earns by keeping a term (K-22).
import type { Action, Ctx, GameState, ModApi } from "@tc/core";
import { advance, cancel, schedule } from "../clock";
import { HEROINE_DEFS } from "../content/heroines";
import { PUBLIC_ROOMS } from "../content/rooms";
import { clamp, cs, HERO, HEROINES, type CastleState, type HeroineId } from "../state";
import { fx } from "./alchemy";
import { has, nextWish } from "./contract";
import { voice } from "./voice";
import type { Line } from "../state";
import { orgasm } from "./hero";
import { report } from "./heroines";
import { groupOpener, startScene, startWager } from "./scene";
import { pickEvent } from "./events";
import { did } from "./requests";

export const sideOf = (S: CastleState, who: HeroineId) => S.side.find((x) => x.who.includes(who));
const busy = (S: CastleState, h: HeroineId) => S.her[h].doing === "sleep" || S.her[h].intent !== "none" || S.her[h].awayUntil > S.now || !!sideOf(S, h) || S.scene?.who === h || !!S.scene?.others.includes(h);

function pairKind(S: CastleState, a: HeroineId, b: HeroineId, room: string): string {
  const set = [a, b], odd = Math.floor(S.now / 60) % 2 === 1;
  const both = (x: HeroineId, y: HeroineId) => set.includes(x) && set.includes(y);
  if (set.includes("veda") && room === "infirmary") return odd ? "spill" : "exam"; // a dropped potion, or "you need an examination too"
  if (set.includes("veda") && set.includes("ingrid")) return S.eco.chambers.includes("bath") ? "bath" : "exam";
  if (set.includes("veda")) return "exam";
  if (set.includes("ingrid") && (room === "armory" || room === "yard")) return "spar";
  if (both("isolde", "lissa")) return odd ? "dress" : "echo"; // dressing the lady, or Lissa's "echo" spell gone the wrong way
  if (both("marta", "ingrid")) return odd ? "wager" : "toy_test"; // the loser of a wager pays, or they try an enchanted toy on themselves
  if (set.includes("lissa")) return "spank";
  return "waiting";
}

export function registerSide(api: ModApi): void {
  api.events.on("castle:hour", (ctx) => {
    const S = cs(ctx.state);
    const room = (h: HeroineId) => ctx.state.where[h]!;
    // X-2: two of them in one room, both wanting - sometimes they do not wait for him
    if (S.settings.yuri && !S.side.some((x) => x.who.length > 1))
      for (const a of HEROINES) for (const b of HEROINES) {
        if (a >= b || busy(S, a) || busy(S, b) || room(a) !== room(b) || room(a) === room(HERO as never) || PUBLIC_ROOMS.has(room(a))) continue; // 05.12: not where people are
        if (S.her[a].desire < 55 || S.her[b].desire < 55 || !ctx.rng.chance(0.25)) continue; // only in quiet rooms now (05.12), so a little likelier there
        const until = S.now + ctx.rng.int(25, 45);
        const kind = pairKind(S, a, b, room(a));
        S.side.push({ kind, who: [a, b], room: room(a), until, v: ctx.rng.int(1, 3) });
        for (const h of [a, b]) S.her[h].doing = "together";
        schedule(ctx, until, "side:end", a);
      }
    // B-27, H-19: her own hand - simple, no variations; it is shown like any scene
    for (const h of HEROINES) {
      if (busy(S, h) || S.her[h].desire < 85 || room(h) === ctx.state.where[HERO] || PUBLIC_ROOMS.has(room(h)) || !ctx.rng.chance(S.hero.asleep || S.hero.task?.away ? 0.5 : 0.15)) continue;
      const until = S.now + ctx.rng.int(15, 30);
      const ev = pickEvent(ctx, "solo", h, { room: room(h) });
      S.side.push({ kind: "solo", who: [h], room: room(h), until, ...(ev ? { ev: ev.n } : { v: ctx.rng.int(1, 3) }) });
      S.her[h].doing = "self";
      schedule(ctx, until, "side:end", h);
    }
    // H-03: he is tied up and alone - someone finds him
    const b = S.hero.bound;
    if (b && !b.visited) {
      const guest = HEROINES.filter((h) => h !== b.by && !busy(S, h)).sort((x, y) => S.her[y].desire - S.her[x].desire)[0];
      if (guest && ctx.rng.chance(0.6)) {
        b.visited = true;
        const ends = HEROINE_DEFS[guest].ends;
        const helps = ctx.rng.chance(ends.full / (ends.full + ends.tease + ends.ruined + 0.01));
        ctx.state.where[guest] = ctx.state.where[HERO]!;
        S.her[guest].desire = clamp(S.her[guest].desire - 40, 0, 100);
        if (helps) {
          // she lets him finish and so spoils the task of the one who tied him
          S.her[b.by].mood = clamp(S.her[b.by].mood - 8, -100, 100);
          S.missed.push({ key: "bound.guest.helps", params: { name: `name.${guest}`, by: `name.${b.by}` } }, ...orgasm(ctx, "her"));
        } else (S.hero.arousal += 25), S.missed.push({ key: "bound.guest.teases", params: { name: `name.${guest}` } });
        if (S.eco.chambers.includes("quiet") && !S.seenEv[91]) (S.seenEv[91] = 1), S.missed.push({ key: "ev.91" });
        S.flags.notice = 1;
      }
    }
  }, -20, "side");

  api.events.on("castle:due:side:end", (ctx, e) => {
    const S = cs(ctx.state), first = e.payload!.who as HeroineId;
    const sd = S.side.find((x) => x.who[0] === first);
    if (!sd) return;
    S.side = S.side.filter((x) => x !== sd);
    for (const h of sd.who) (S.her[h].desire = clamp(S.her[h].desire - (sd.who.length > 1 ? 40 : 45), 0, 100)), (S.her[h].mood = clamp(S.her[h].mood + (sd.who.length > 1 ? 5 : 0), -100, 100)), (S.her[h].doing = "rest");
  });

  api.events.on("castle:due:unbind", (ctx) => {
    const S = cs(ctx.state), b = S.hero.bound;
    if (!b) return;
    S.hero.bound = null;
    ctx.state.where[b.by] = ctx.state.where[HERO]!;
    S.her[b.by].mood = clamp(S.her[b.by].mood + 6, -100, 100);
    S.missed.push({ key: "bound.back", params: { name: `name.${b.by}` } });
    S.flags.notice = 1;
  });

  const A = (type: string, payload: Record<string, string | number>): Action => ({ type, payload });
  const free = (state: GameState) => !cs(state).prompt && !cs(state).scene && !cs(state).hero.task && !cs(state).hero.bound;
  // tied up, he can only wait (or struggle, which changes nothing)
  api.actions.register({
    id: "castle/bound",
    labelKey: "act.bound",
    enumerate: (state) => (cs(state).hero.bound && !cs(state).prompt ? [{ type: "castle/bound" }] : []),
    apply(ctx) {
      const toy = !!cs(ctx.state).hero.bound?.toy;
      advance(ctx, 20);
      if (toy && cs(ctx.state).hero.bound) cs(ctx.state).hero.arousal = Math.min(97, cs(ctx.state).hero.arousal + 8); // the toy does not stop; it never quite lets him over
      report(ctx, cs(ctx.state).hero.bound ? [{ key: toy ? "bound.wait.toy" : "bound.wait" }] : []);
    },
  });
  // he walked in on them: join, watch or go away quietly (M-8: under the veil they do not notice him at all)
  api.actions.register({
    id: "castle/walkin",
    labelKey: "act.walkin",
    describe: (a) => ({ key: `walkin.do.${a.payload!.how}` }),
    enumerate: (state) => (cs(state).prompt?.kind === "walkin" ? ["join", "watch", "leave"].map((how) => A("castle/walkin", { how })) : []),
    apply(ctx, a) {
      const S = cs(ctx.state), p = S.prompt as { kind: "walkin"; who: HeroineId[] }, how = a.payload!.how as string;
      S.prompt = null;
      const sd = S.side.find((x) => x.who[0] === p.who[0]);
      if (how === "leave" || !sd) return;
      if (how === "watch") {
        S.hero.arousal += 20;
        advance(ctx, 10);
        return report(ctx, [{ key: fx(S, "veil") ? "walkin.watch.veil" : "walkin.watch", params: { name: `name.${p.who[0]}` } }]);
      }
      S.side = S.side.filter((x) => x !== sd);
      cancel(ctx, (type, who) => type === "side:end" && who === sd.who[0]);
      startScene(ctx, sd.who[0]!, true, undefined, [{ key: "walkin.join", params: { name: `name.${sd.who[0]}` } }]);
      if (sd.who[1]) (S.scene!.others.push(sd.who[1]), (S.her[sd.who[1]].doing = "withHim"), groupOpener(ctx), startWager(ctx));
    },
  });
  // K-22: the scene of his choice - he leads from the first moment
  api.actions.register({
    id: "castle/reward",
    labelKey: "act.reward",
    describe: (a) => ({ key: "act.reward", params: { name: `name.${a.payload!.her}` } }),
    enumerate: (state) => (free(state) && cs(state).contract.rewards > 0 ? HEROINES.filter((h) => state.where[h] === state.where[HERO] && !busy(cs(state), h)).map((her) => A("castle/reward", { her })) : []),
    apply(ctx, a) {
      const S = cs(ctx.state), her = a.payload!.her as HeroineId;
      S.contract.rewards -= 1;
      startScene(ctx, her, true, has(S, her, "kiss") ? "kiss" : undefined, [{ key: "reward.start", params: { name: `name.${her}` } }]);
      S.scene!.lead = "him";
    },
  });

  // sheet rows 5-6: his own rights - to come to her when she is off duty, or (a clause he has to win) to take her wherever he finds her
  api.actions.register({
    id: "castle/visit",
    labelKey: "act.visit",
    describe: (a) => ({ key: `act.visit.${a.payload!.how}`, params: { name: `name.${a.payload!.her}` } }),
    enumerate(state) {
      const S = cs(state);
      if (!free(state)) return [];
      // 06.12 (Alexey: "why can't I just come up to her in the middle of the day?"): he may come on to her wherever she is; at work she agrees only when she wants him herself
      return HEROINES.filter((h) => state.where[h] === state.where[HERO] && !busy(S, h)).flatMap((her) => [...(has(S, her, "take_her") ? [A("castle/visit", { her, how: "take" })] : []), ...(has(S, her, "visit_her") ? [A("castle/visit", { her, how: "come" })] : [])]);
    },
    apply(ctx, a) {
      const S = cs(ctx.state), her = a.payload!.her as HeroineId, h = S.her[her], take = a.payload!.how === "take";
      const offDuty = ["rest", "evening", "walk", "toilette", "meal", "letters"].includes(h.doing);
      if (!take && h.desire < 30 && h.mood <= 0) return report(ctx, [{ key: "visit.declined", params: { name: `name.${her}` } }]);
      // 06.12 night (Claude played: four scenes with Isolde in four hours - he came on to her the minute she had dressed): right after her, she laughs him off
      if (!take && S.now - (S.flags[`last_${her}`] ?? -1e9) < 90) return advance(ctx, 2), report(ctx, [{ key: `visit.again.${her}` }]);
      if (!take && !offDuty && h.desire < 50 && !(h.favor >= 10 && h.mood >= 0)) {
        // busy and not that keen: she puts him off, but the thought stays with her
        h.desire = clamp(h.desire + 8, 0, 100);
        advance(ctx, 2);
        return report(ctx, [{ key: `visit.busy.${her}` }]);
      }
      did(ctx, `visit_${her}`);
      startScene(ctx, her, true, undefined, [{ key: take ? "visit.take" : "visit.come", params: { name: `name.${her}` } }]);
      if (take) S.scene!.lead = "him";
    },
  });

  // 06.12 (Alexey: "they feel empty - why can't I just talk to her?"): a few words with whoever is in the room. She answers by her mood, lets slip what she wants
  // written next or reminds him of today's request; her mood warms a little (once in three hours).
  api.actions.register({
    id: "castle/talk",
    labelKey: "act.talk",
    describe: (a) => ({ key: "act.talk", params: { name: `name.${a.payload!.her}` } }),
    enumerate: (state) => (free(state) ? HEROINES.filter((h) => state.where[h] === state.where[HERO] && !busy(cs(state), h)).map((her) => A("castle/talk", { her })) : []),
    apply(ctx, a) {
      const S = cs(ctx.state), her = a.payload!.her as HeroineId, h = S.her[her];
      advance(ctx, 10);
      const lines: Line[] = [];
      const v = voice(ctx, her, h.mood < -8 ? "talk_cross" : h.desire >= 60 ? "talk_hot" : "talk");
      if (v) lines.push(v);
      const fresh = (S.flags[`talk_${her}`] ?? -999) + 180 <= S.now; // the warmth and the hint come once in three hours; the words - every time
      if (fresh) (S.flags[`talk_${her}`] = S.now), (h.mood = clamp(h.mood + 2, -100, 100)), (h.desire = clamp(h.desire + 3, 0, 100));
      const wish = fresh ? nextWish(S, her) : null;
      const last = S.flags[`last_${her}`];
      if (fresh && last !== undefined && S.now - last < 1440 && S.now - last >= 120 && ctx.rng.chance(0.6)) lines.push({ key: `talk.after.${her}.${ctx.rng.int(1, 2)}` });
      else if (fresh && S.request && S.request.who === her && !S.request.done && S.request.until > S.now) lines.push({ key: "talk.request", params: { name: `name.${her}` } }, { key: `request.ask.${her}.${S.request.id}` });
      else if (wish && h.mood >= 0) lines.push({ key: "talk.wish", params: { name: `name.${her}`, clause: `clause.${wish}` } });
      report(ctx, lines);
    },
  });

  // R-3, P-2: the bath - he calls one of them over to wash together, and it goes where it goes
  api.actions.register({
    id: "castle/bathe",
    labelKey: "act.bathe",
    describe: (a) => ({ key: "act.bathe", params: { name: `name.${a.payload!.her}` } }),
    enumerate(state) {
      const S = cs(state);
      if (!free(state) || state.where[HERO] !== "bath" || !S.eco.chambers.includes("bath")) return [];
      return HEROINES.filter((h) => !busy(S, h) && S.her[h].doing !== "sleep" && S.her[h].awayUntil <= S.now).map((her) => A("castle/bathe", { her }));
    },
    apply(ctx, a) {
      const S = cs(ctx.state), her = a.payload!.her as HeroineId, h = S.her[her];
      if (h.mood < -10 || (h.desire < 20 && h.favor < 10)) return report(ctx, [{ key: "bathe.no", params: { name: `name.${her}` } }]);
      startScene(ctx, her, true, has(S, her, "kiss") ? (her === "veda" ? "herbal_bath" : "bath_together") : undefined, [{ key: "bathe.yes", params: { name: `name.${her}` } }]);
    },
  });

  api.invariants.add("side", (s) => {
    const S = cs(s);
    for (const sd of S.side) {
      if (!S.agenda.some((a) => a.type === "side:end" && a.who === sd.who[0])) return "a side scene has no end on the agenda";
      for (const h of sd.who) if (S.scene?.who === h) return `${h} is in two scenes at once`;
    }
    if (S.hero.bound && !S.agenda.some((a) => a.type === "unbind")) return "he is tied up and nobody will come back";
    return null;
  });
}

/** Called when he enters a room: did he walk in on something? */
export function walkedIn(ctx: Ctx): boolean {
  const S = cs(ctx.state);
  const sd = S.side.find((x) => x.room === ctx.state.where[HERO]);
  if (!sd || S.prompt) return false;
  S.prompt = { kind: "walkin", who: sd.who };
  return true;
}
