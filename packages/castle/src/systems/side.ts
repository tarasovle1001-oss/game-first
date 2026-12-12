import { hasPic } from "../view";
import { REQUESTS, requestOpen } from "./requests";
// What happens beside the main scene: heroines alone and with each other (B-27, X-2), him left tied up and whoever walks in on that (H-02, H-03, K-17),
// and the scene of his own choice he earns by keeping a term (K-22).
import type { Action, Ctx, GameState, ModApi } from "@tc/core";
import { advance, cancel, schedule } from "../clock";
import { HEROINE_DEFS } from "../content/heroines";
import { PUBLIC_ROOMS } from "../content/rooms";
import { clamp, cs, DAY, HERO, HEROINES, hourOf, setMoment, type CastleState, type HeroineId } from "../state";
import { fx } from "./alchemy";
import { has, nextWish } from "./contract";
import { vary, voice } from "./voice";
import { ru as castleRu } from "../locale/ru";
import type { Line } from "../state";
import { orgasm } from "./hero";
import { report } from "./heroines";
import { askScript, groupOpener, startScene, startWager } from "./scene";
import { inHours, SCRIPTS } from "./scripts";
import { actDef, clauseOf } from "../content/acts";
import { pickEvent } from "./events";
import { ecoView } from "./economy";
import { did } from "./requests";

export const sideOf = (S: CastleState, who: HeroineId) => S.side.find((x) => x.who.includes(who));
const busy = (S: CastleState, h: HeroineId) => S.her[h].doing === "sleep" || (S.her[h].intent !== "none" && S.her[h].intent !== "evening") || S.her[h].awayUntil > S.now || !!sideOf(S, h) || S.scene?.who === h || !!S.scene?.others.includes(h);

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
        // 09.12 night (pack_new "зал": he is tied, they come one by one): the visit drawn - by the post or on the bench, her hand or mouth, or only to the edge
        setMoment(S, [guest], ctx.rng.pick(helps ? ["hall_pillar_hj", "hall_bench_hj", "hall_pillar_bj", "hall_bench_bj", "hall_bench_ride", "hall_pillar_ride", "hall_line"] : ["hall_pillar_ruined", "hall_bench_ruined", "hall_bench_prostate"]), 40);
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
      report(ctx, cs(ctx.state).hero.bound ? [{ key: vary(ctx, toy ? "bound.wait.toy" : "bound.wait") }] : []);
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
    enumerate: (state) => {
      const S = cs(state);
      if (!free(state) || S.contract.rewards <= 0) return [];
      // castle-125 (#77): a wish she owes (won at chess, at cards) is spent on her; the contract's own rewards on anyone
      const owed = HEROINES.reduce((n, h) => n + (S.flags[`rw_${h}`] ?? 0), 0), free_ = S.contract.rewards - owed;
      return HEROINES.filter((h) => state.where[h] === state.where[HERO] && !busy(S, h) && (free_ > 0 || (S.flags[`rw_${h}`] ?? 0) > 0)).map((her) => A("castle/reward", { her }));
    },
    apply(ctx, a) {
      const S = cs(ctx.state), her = a.payload!.her as HeroineId;
      S.contract.rewards -= 1;
      if ((S.flags[`rw_${her}`] ?? 0) > 0) S.flags[`rw_${her}`] = S.flags[`rw_${her}`]! - 1;
      startScene(ctx, her, true, undefined, [{ key: "reward.start", params: { name: `name.${her}` } }], "reward"); // 07.12 (A1): he leads to the end, she does not take it back
    },
  });

  // castle-140 (#45 "could I ask Isolde to lift the seals for a wish?"): a wish she owes him (or one of the contract's rewards) may be spent on that
  api.actions.register({
    id: "castle/unseal",
    labelKey: "act.unseal",
    enumerate: (state) => {
      const S = cs(state);
      if (!free(state) || S.contract.rewards <= 0 || !(fx(S, "seal") || fx(S, "seal_zone")) || state.where.isolde !== state.where[HERO] || busy(S, "isolde")) return [];
      return [A("castle/unseal", {})];
    },
    apply(ctx) {
      const S = cs(ctx.state);
      S.contract.rewards -= 1;
      if ((S.flags.rw_isolde ?? 0) > 0) S.flags.rw_isolde = S.flags.rw_isolde! - 1;
      delete S.effects.seal; delete S.effects.seal_zone;
      S.her.isolde.mood = clamp(S.her.isolde.mood - 2, -100, 100);
      advance(ctx, 3);
      report(ctx, [{ key: vary(ctx, "wish.unseal.1"), params: { name: "name.isolde" } }]);
    },
  });

  // sheet rows 5-6: his own rights - to come to her when she is off duty, or (a clause he has to win) to take her wherever he finds her
  api.actions.register({
    id: "castle/visit",
    labelKey: "act.visit",
    describe: (a) => ({ key: a.payload!.how === "ask" ? `act.visit.ask.${a.payload!.script}` : `act.visit.${a.payload!.how}`, params: { name: `name.${a.payload!.her}` } }),
    enumerate(state) {
      const S = cs(state);
      if (!free(state)) return [];
      // 06.12 (Alexey: "why can't I just come up to her in the middle of the day?"): he may come on to her wherever she is; at work she agrees only when she wants him herself
      // 08.12 evening (Alexey: "scenarios on his side too"): he asks for one of hers - a bath from Veda, her toilette with Isolde, lunch to Ingrid, the weekly report to Marta, cards with Lissa
      const hr = Math.floor((S.now % 1440) / 60), day = Math.floor(S.now / 1440);
      const asks = (her: HeroineId) => SCRIPTS.filter((x) => x.ask && x.who === her && inHours(hr, x.hours) && day - (S.flags[`script_${x.id}`] ?? -99) >= 3 && x.steps.every((id) => { const d = actDef(id); return d.free || has(S, her, clauseOf(d)); })).map((x) => A("castle/visit", { her, how: "ask", script: x.id }));
      return HEROINES.filter((h) => state.where[h] === state.where[HERO] && !busy(S, h)).flatMap((her) => [...asks(her), ...(has(S, her, "take_her") ? [A("castle/visit", { her, how: "take" })] : []), ...(has(S, her, "visit_her") ? [A("castle/visit", { her, how: "come" })] : [])]);
    },
    apply(ctx, a) {
      const S = cs(ctx.state), her = a.payload!.her as HeroineId, h = S.her[her], take = a.payload!.how === "take";
      if (a.payload!.how === "ask") {
        const id = a.payload!.script as string;
        if (h.desire < 20 && h.mood < 0) return advance(ctx, 2), report(ctx, [{ key: vary(ctx, `ask.no.${her}.1`) }]);
        did(ctx, `visit_${her}`);
        askScript(id);
        const room0 = SCRIPTS.find((x) => x.id === id)?.room, room = room0 === "armory" && !S.eco.chambers.includes("armory") ? undefined : room0; // castle-161: no armory yet - she takes him somewhere quiet herself
        if (room) (ctx.state.where[HERO] = room), (ctx.state.where[her] = room), (S.flags.stayHere = 1), advance(ctx, 5);
        return startScene(ctx, her, true, undefined, [{ key: vary(ctx, `ask.${id}.1`), params: { name: `name.${her}` } }]);
      }
      const offDuty = ["rest", "evening", "walk", "toilette", "meal", "letters"].includes(h.doing);
      if (!take && h.desire < 30 && h.mood <= 0) {
        // castle-133 (Alexey 10.12: "her refusal with a picture"): she stops him - sternly in a bad mood, laughing him off otherwise; a frame only if hers exists
        const rk = h.mood <= -2 ? "refuse_stern" : "refuse_laugh", rf = hasPic(her, rk) ? rk : hasPic(her, "refuse_stern") ? "refuse_stern" : hasPic(her, "refuse_laugh") ? "refuse_laugh" : null;
        if (rf) { setMoment(S, [her], rf, 5); return report(ctx, [{ key: vary(ctx, `visit.${rf}.1`), params: { name: `name.${her}` } }]); }
        return report(ctx, [{ key: "visit.declined", params: { name: `name.${her}` } }]);
      }
      // 06.12 night (Claude played: four scenes with Isolde in four hours - he came on to her the minute she had dressed): right after her, she laughs him off
      if (!take && S.now - (S.flags[`last_${her}`] ?? -1e9) < 90) return advance(ctx, 2), report(ctx, [{ key: vary(ctx, `visit.again.${her}`) }]);
      if (!take && !offDuty && h.desire < 50 && !(h.favor >= 10 && h.mood >= 0)) {
        // busy and not that keen: she puts him off, but the thought stays with her
        h.desire = clamp(h.desire + 8, 0, 100);
        // 06.12 night: "not now - in the evening" is a promise: she comes in the evening (and keeps trying while he is with another)
        if (hourOf(S.now) < 19 && h.intent === "none") (h.intent = "evening"), schedule(ctx, Math.floor(S.now / DAY) * DAY + 20 * 60 + ctx.rng.int(0, 60), "approach", her);
        advance(ctx, 2);
        return report(ctx, [{ key: vary(ctx, `visit.busy.${her}`) }]);
      }
      did(ctx, `visit_${her}`);
      // 06.12 night: "you came, I will remember it" is said at the door, not after she has gone
      const thanks = S.missed.filter((l) => l.key.startsWith("request.done.")); S.missed = S.missed.filter((l) => !thanks.includes(l));
      // 07.12 (#54): taken out of thin air - she never saw him coming; the spell breaks with the touch
      const veiled = take && (S.effects.veil ?? 0) > S.now;
      if (veiled) delete S.effects.veil;
      // castle-131 (Alexey 10.12: "he gropes her - that is 'Пристать к ней'"): his move is its own moment with its picture - his hands on her, her answer; the act begins on the next click
      const grope = !take && hasPic(her, "grope_her");
      if (grope) S.flags.foreAt = S.now; // no second foreplay inside the scene
      startScene(ctx, her, true, undefined, [...(grope ? [{ key: vary(ctx, "visit.grope.1"), params: { name: `name.${her}` } }] : []), ...(veiled ? [{ key: vary(ctx, `visit.veiled.${her}.1`), params: { name: `name.${her}` } }] : []), ...(grope && !take ? [] : [{ key: take ? vary(ctx, "visit.take") : `visit.come.${her}.2` in castleRu ? vary(ctx, `visit.come.${her}.1`) : "visit.come", params: { name: `name.${her}` } }]), ...thanks] /* castle-145 (night read): his hands on her already said how he came to her - no second "you come to her yourself" */, take ? "taken" : undefined); // 06.12 night: each meets him her own way; 07.12 (A4): taken - he leads
      const sc = S.scene;
      if (grope && sc && sc.who === her && !sc.openPic) {
        sc.openPic = "grope_her";
        const i = Math.max(...sc.lines.map((l, n) => (l.key.startsWith("visit.come") || l.key.startsWith("sc.moved") || l.key.startsWith("visit.grope") ? n : -1)));
        if (i >= 0 && i < sc.lines.length - 1) (sc.held = sc.lines.slice(i + 1)), (sc.lines = sc.lines.slice(0, i + 1));
      }
    },
  });

  // 09.12 night (pack_new flash_him_shy / _smirk / _hungry / _cold): the reverse flash - he shows himself to her for a moment.
  // Her answer is by her state: cold when she is cross, hungry when she wants him (and she takes him), a smirk when her power is high, shy otherwise.
  // Not in public rooms; once a day for each.
  api.actions.register({
    id: "castle/show",
    labelKey: "act.show",
    describe: (a) => ({ key: "act.show", params: { name: `name.${a.payload!.her}` } }),
    enumerate: (state) => {
      const S = cs(state), day = Math.floor(S.now / DAY);
      if (!free(state) || PUBLIC_ROOMS.has(state.where[HERO]!)) return [];
      return HEROINES.filter((h) => state.where[h] === state.where[HERO] && !busy(S, h) && S.flags[`show_${h}`] !== day && !HEROINES.some((o) => o !== h && state.where[o] === state.where[HERO])).map((her) => A("castle/show", { her }));
    },
    apply(ctx, a) {
      const S = cs(ctx.state), her = a.payload!.her as HeroineId, h = S.her[her];
      S.flags[`show_${her}`] = Math.floor(S.now / DAY);
      advance(ctx, 2);
      const how = h.mood <= -8 ? "cold" : h.mood >= 0 && (h.desire >= 75 || (h.desire >= 55 && ctx.rng.chance(0.35))) ? "hungry" /* castle-129 (#1 "it always starts the scene"): only when she really wants him */ : h.power >= 50 ? "smirk" : her === "isolde" ? "cold" : "shy";
      setMoment(S, [her], `flash_him_${how}`, 6);
      const line = { key: vary(ctx, `show.${how}.${her}.1` in castleRu ? `show.${how}.${her}.1` : `show.${how}.1`), params: { name: `name.${her}` } };
      if (how === "cold") (h.mood = clamp(h.mood - 3, -100, 100)), report(ctx, [line]);
      else if (how === "shy") (h.desire = clamp(h.desire + 12, 0, 100)), report(ctx, [line]);
      else if (how === "smirk") (h.desire = clamp(h.desire + 8, 0, 100)), (S.hero.arousal += 5), report(ctx, [line]);
      else { h.desire = 100; S.hero.arousal += 8; S.flags.showScene = HEROINES.indexOf(her) + 1; report(ctx, [line]); } // castle-121 (#20): her look first, with its picture; the scene on the next click
    },
  });
  // 06.12 (Alexey: "they feel empty - why can't I just talk to her?"): a few words with whoever is in the room. She answers by her mood, lets slip what she wants
  // written next or reminds him of today's request; her mood warms a little (once in three hours).
  api.actions.register({
    id: "castle/talk",
    labelKey: "act.talk",
    describe: (a) => (a.payload!.topic ? { key: `act.talk.topic.${a.payload!.topic}` } : { key: "act.talk", params: { name: `name.${a.payload!.her}` } }),
    enumerate: (state) => {
      const S = cs(state), p = S.prompt;
      // 06.12 night (Alexey: "the dialogues are often crap"): a talk is a conversation - topics, his line, her answer by who she is and how she is
      if (p?.kind === "talk") return [...["her", "work", "flirt"].filter((t) => !p.done.includes(t)).map((topic) => A("castle/talk", { her: p.who, topic })), A("castle/talk", { her: p.who, topic: "bye" })];
      return free(state) ? HEROINES.filter((h) => state.where[h] === state.where[HERO] && !busy(S, h)).map((her) => A("castle/talk", { her })) : [];
    },
    apply(ctx, a) {
      const S = cs(ctx.state), her = a.payload!.her as HeroineId, h = S.her[her], topic = a.payload!.topic as string | undefined;
      if (!topic) {
        advance(ctx, 5);
        if (S.prompt) return;
        const lines: Line[] = [];
        const v = voice(ctx, her, h.mood < -8 ? "talk_cross" : h.desire >= 60 ? "talk_hot" : "talk");
        if (v) lines.push(v);
        const fresh = (S.flags[`talk_${her}`] ?? -999) + 180 <= S.now; // the warmth and the hint come once in three hours; the words - every time
        if (fresh) (S.flags[`talk_${her}`] = S.now), (h.mood = clamp(h.mood + 2, -100, 100)), (h.desire = clamp(h.desire + 3, 0, 100));
        const wish = fresh ? nextWish(S, her) : null;
        const last = S.flags[`last_${her}`];
        if (fresh && last !== undefined && S.now - last < 1440 && S.now - last >= 120 && ctx.rng.chance(0.6)) lines.push({ key: `talk.after.${her}.${ctx.rng.int(1, 2)}` });
        else if (fresh && S.request && S.request.who === her && !S.request.done && S.request.until > S.now) lines.push({ key: "talk.request", params: { name: `name.${her}` } }, { key: `request.ask.${her}.${S.request.id}` });
        else if (wish && h.mood >= 0 && S.flags[`wishSaid_${her}_${wish}`] !== Math.floor(S.now / 1440)) (S.flags[`wishSaid_${her}_${wish}`] = Math.floor(S.now / 1440)), lines.push(`talk.hint.${wish}.1` in castleRu ? { key: vary(ctx, `talk.hint.${wish}.1`), params: { name: `name.${her}` } } : { key: vary(ctx, "talk.wish"), params: { name: `name.${her}`, clause: `clause.${wish}` } }); // castle-140 (#26 "too plainly - as if the rules of the game were read out"): her own way of hinting // 08.12 night: the same wish - once a day
        // 06.12 night: what he did in front of people today - the castle talks, and so does she
        if (S.now - (S.flags.shameAt ?? -1e9) < 720 && S.flags[`shameSaid_${her}`] !== S.flags.shameAt) (S.flags[`shameSaid_${her}`] = S.flags.shameAt!), lines.push({ key: `talk.shame.${her}` });
        for (const l of lines) ctx.log(l.key, l.params);
        S.prompt = { kind: "talk", who: her, lines, done: [] };
        return;
      }
      const p = S.prompt as Extract<NonNullable<typeof S.prompt>, { kind: "talk" }>;
      if (topic === "bye") return void (S.prompt = null);
      advance(ctx, 5, false); // the talk stays up while the minutes pass: whoever comes meanwhile waits for it to end (an approach waits on a prompt)
      // his question fits her answer: "how are you" - answers 1 and 4, "tell me about you" - 2 and 3; "how is your part" - 1 and 2, "your advice" - 3
      const ask = (n: number) => ({ key: topic === "her" ? (n === 2 || n === 3 ? vary(ctx, "talk.ask.tell.1") : `talk.ask.her.${ctx.rng.int(1, 2)}`) /* 07.12 night: the comment said "how are you" for 1 and 4, the code asked "tell me" for 2, 3 and 4 - and always in the same words */ : topic === "work" ? (n === 3 ? "talk.ask.work.3" : `talk.ask.work.${ctx.rng.int(1, 2)}`) : vary(ctx, "talk.ask.flirt.1"), params: { name: `name.${her}` } });
      const lines: Line[] = [];
      if (h.mood < -8) lines.push(ask(1), { key: `talk.cross.${her}.${ctx.rng.int(1, 2)}` });
      else if (topic === "her") {
        const arc = S.flags[`arc_${her}`] ?? 0; // while her own story goes on, that is what is on her mind
        if ((arc === 1 || arc === 2) && ctx.rng.chance(0.7)) lines.push(ask(1), { key: `talk.arc.${her}.${arc}` });
        else {
          const n = ((S.flags[`talkHer_${her}`] ?? ctx.rng.int(0, 3)) % 4) + 1; // her stories in turn, so they do not repeat
          S.flags[`talkHer_${her}`] = n;
          lines.push(ask(n), { key: `talk.her.${her}.${n}` });
        }
        if ((S.flags[`talkHerDay_${her}`] ?? -1) !== Math.floor(S.now / 1440)) (S.flags[`talkHerDay_${her}`] = Math.floor(S.now / 1440)), (h.mood = clamp(h.mood + 4, -100, 100)), (h.favor = clamp(h.favor + 1, -100, 100));
      } else if (topic === "work") {
        const w = vary(ctx, `talk.work.${her}.1`);
        lines.push(ask(Number(w.slice(-1))), { key: w });
        // 06.12 night: and one thing that is true right now in her part of the house - a hint the player can act on
        const v = ecoView(S), news =
          her === "marta" ? (S.hero.coin < 30 ? "coin" : S.eco.grain >= v.caps.grain * 0.9 ? "grain" : "fine") :
          her === "lissa" ? (v.idle > 0 ? "idle" : S.eco.pop >= v.caps.pop ? "full" : "fine") :
          her === "veda" ? (S.eco.herbs < 6 ? "herbs" : "fine") :
          her === "ingrid" ? (S.hero.name < 35 ? "name" : "fine") :
          (S.eco.chambers.length === 0 && S.hero.coin >= 250 ? "build" : S.hero.name >= 60 ? "name" : "fine");
        lines.push({ key: `talk.news.${her}.${news}`, params: { idle: v.idle } });
        // castle-129 (playtest 128 #5 "I don't see any help or work with Marta"): asked about her part of the house, she names something he can do for her today
        if (!requestOpen(S) && (S.flags[`talkReq_${her}`] ?? -1) !== Math.floor(S.now / 1440) && hourOf(S.now) < 20) {
          const id = ctx.rng.pick(Object.keys(REQUESTS[her])), day = Math.floor(S.now / 1440);
          S.flags[`talkReq_${her}`] = day;
          S.request = { who: her, id, day, until: day * 1440 + 21 * 60, done: false };
          lines.push({ key: `request.ask.${her}.${id}` });
        }
        if ((S.flags[`talkWorkDay_${her}`] ?? -1) !== Math.floor(S.now / 1440)) (S.flags[`talkWorkDay_${her}`] = Math.floor(S.now / 1440)), (h.grip = clamp((h.grip ?? 0) + 1, 0, 100)), (S.hero.name = clamp(S.hero.name + 0.3, 0, 100));
      } else {
        const hot = h.desire >= 55;
        lines.push(ask(1), { key: `talk.flirt.${her}.${hot ? "hot" : "low"}.${ctx.rng.int(1, 2)}` });
        h.desire = clamp(h.desire + 10, 0, 100);
        S.hero.arousal += 5;
        if (hot && h.desire >= 70 && !S.scene) {
          lines.push({ key: vary(ctx, "talk.flirt.go") });
          S.prompt = null;
          return startScene(ctx, her, true, undefined, lines);
        }
      }
      S.prompt = { kind: "talk", who: her, lines, done: [...p.done, topic] };
      for (const l of lines) ctx.log(l.key, l.params);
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
