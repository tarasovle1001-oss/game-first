// The hole in the wall (13.12 Alexey: "a classic for a tavern"): the last cabin of the cafe toilet. She is in the cabin, guests come to the
// other side one at a time; a man who has been may nod the next one toward the door. Numbers: play.yaml hole. Switch: kinks.yaml play "hole".
//   open marriage   - she does not hide where she is going and may call her husband in to watch from her side of the wall
//   hidden marriage - guests only, behind his back; or she tells him it is a game for him alone and takes him through the hole too,
//                     while a guest was there five minutes before him or comes right after (only her thought says so)
// It is played away from the encounter machinery: each man is ten minutes, settled at once (body, memory, tips), told in a line.
import type { Ctx, GameState, ModApi } from "@tc/core";
import { actById, content } from "../content";
import { bs, clamp, HUSBAND, WIFE } from "../state";
import { addHerTips } from "./economy";
import { onScreen } from "./encounters";
import { changeHeroine } from "./heroine";
import { actOff, playOff } from "./kinks";
import { HALL, inTown } from "./places";
import { changeHim } from "./rhythm";
import { hallVisits, interrupt } from "./shift";
import { resolveSized } from "./taking";
import { sawSize } from "./body";

export const HOLE = "base/hole";
const TOILET = "cafe.toilet";
const C = content.play.hole;
const THOUGHT = ["unseen", "thought"];
type How = "hj" | "bj" | "sex";
const ACT: Record<How, string> = { hj: "handjob", bj: "blowjob", sex: "sex" };

/** She is up for it tonight: bold enough, has had a guest in her mouth before, and (while things are hidden) not too faithful. */
const willing = (state: GameState) => {
  const b = bs(state);
  const h = b.heroine;
  if (playOff(state, "hole") || h.traits.openness < C.openness || (h.spent ?? 0) >= content.intimacy.fatigue.enoughAt) return false;
  if (b.mode !== "open" && h.traits.fidelity >= C.fidelityBelow) return false;
  return Object.values(b.patrons).some((p) => p.memory.tier >= C.fromTier);
};
/** The men in the hall who would get up and go when she looks at them, keenest first. */
const takers = (state: GameState) => {
  const b = bs(state);
  return hallVisits(b.shift?.visits ?? [])
    .filter((v) => !v.away && !v.at && !v.blocked) // [24.12] (not the man she asked her husband to get off her an hour ago)
    .map((v) => b.patrons[v.patron])
    .filter((p): p is NonNullable<typeof p> => !!p && !p.lender && p.memory.interest >= C.interest)
    .sort((x, y) => y.memory.interest - x.memory.interest || x.id.localeCompare(y.id));
};

export function registerHole(api: ModApi) {
  /** One man at the hole: what she does, what it does to her and to him, what he leaves. */
  const serve = (ctx: Ctx, patronId: string) => {
    const b = bs(ctx.state);
    const h = b.heroine;
    const hole = b.hole!;
    const p = b.patrons[patronId];
    if (!p) return;
    const sexOk = h.traits.openness >= C.sexOpenness && !actOff(ctx.state, "sex") && ctx.rng.chance(C.sexChance);
    const how: How = sexOk ? "sex" : h.traits.openness < C.handBelow || actOff(ctx.state, "blowjob") ? (ctx.rng.chance(0.7) ? "hj" : "bj") : "bj";
    const act = actById(ACT[how]);
    sawSize(ctx, p.size);
    p.memory.sizeKnown = true;
    const logFrom = ctx.state.log.length;
    const out = resolveSized(ctx, act, { size: p.size, minutes: C.minutes }, p.name);
    const early = ctx.state.log.splice(logFrom); // [25.12] her thought about how it went comes after the line that says what happened
    // too big to take that way: it ends with her mouth
    const done: How = how === "sex" && out.act.id !== "sex" ? "bj" : how;
    p.memory.tier = Math.max(p.memory.tier, actById(ACT[done]).tier);
    p.memory.acts[ACT[done]] = (p.memory.acts[ACT[done]] ?? 0) + 1;
    p.memory.interest = clamp(p.memory.interest + 5);
    p.memory.affinity = clamp(p.memory.affinity + 3, -100, 100);
    if (out.came) p.memory.orgasms += 1;
    changeHeroine(ctx, "arousal", 8, "hole");
    addHerTips(ctx, ctx.rng.int(C.tip[0], C.tip[1]));
    if (done !== "hj") b.guestCum = { day: ctx.state.time.day, patron: p.id, ...(done === "bj" || b.guestCum?.mouth ? { mouth: true } : {}), ...(done === "sex" || (b.guestCum?.day === ctx.state.time.day && b.guestCum.inside) ? { inside: true } : {}) };
    if (b.mode !== "open") b.secretActsToday += 1;
    hole.scene = `hole_${done}`;
    hole.with = p.id;
    hole.done.push(p.id);
    if (done === "bj") hole.mouth = true;
    // he reads it if he stands in her cabin; otherwise it is for the eyes that see everything
    ctx.log(`log.hole.${done}.${ctx.rng.int(1, done === "bj" ? 3 : 2)}`, { name: `@name:${p.name}` }, hole.watching ? undefined : ["unseen"]);
    ctx.state.log.push(...early);
    if (hole.watching) changeHim(ctx, "arousal", C.watch.arousal, "hole");
    ctx.emit("hole:served", { patron: p.id, how: done, came: out.came });
  };
  const leave = (ctx: Ctx) => {
    const b = bs(ctx.state);
    const sh = b.shift;
    const hole = b.hole;
    if (!hole) return;
    b.hole = undefined;
    if (sh) {
      sh.awayUntil = Math.min(sh.awayUntil ?? 0, sh.tick);
      sh.wifeFreeAt = Math.min(sh.wifeFreeAt ?? 0, sh.tick);
    }
    if (ctx.state.where[WIFE] === TOILET) ctx.state.where[WIFE] = hallVisits(sh?.visits ?? []).length > 0 ? HALL : "cafe.bar";
    if (hole.watching && ctx.state.where[HUSBAND] === TOILET) ctx.state.where[HUSBAND] = HALL;
    if (hole.done.length > 0 || hole.his === "done") {
      // [24.12] he stood in the cabin with her: she does not "come back and show him" what he watched, and her thought is not "my husband
      // was ten steps away pouring beer". Lips and jaw are for when it was her mouth
      const n = hole.done.length;
      if (hole.watching) {
        ctx.log("log.hole.back.watched", { n });
        ctx.log("thought.hole.after.watched", { n }, THOUGHT);
      } else {
        ctx.log(b.mode === "open" ? `log.hole.back.open.${hole.mouth ? ctx.rng.int(1, 2) : 1}` : `log.hole.back.${hole.mouth ? ctx.rng.int(1, 2) : 2}`, { n });
        ctx.log(`thought.hole.after.${hole.mouth ? ctx.rng.int(1, 3) : ctx.rng.pick([1, 3])}`, { n }, THOUGHT);
      }
    }
    ctx.emit("hole:ended", { men: hole.done.length, his: hole.his === "done" });
  };

  api.events.on("shift:tick", (ctx) => {
    const b = bs(ctx.state);
    const sh = b.shift;
    if (!sh) return;
    const hole = b.hole;
    if (hole) {
      // her husband was told it is for him and has not come: she does not wait
      if (hole.his === "asked") hole.his = undefined;
      if (hole.invited) hole.invited = false;
      const next = hole.queue.shift();
      if (next && sh.visits.some((v) => v.patron === next)) {
        // a man who has just been nods the next one toward the door
        if (hole.done.length > 0) ctx.log(`log.hole.next.${ctx.rng.int(1, 2)}`, { name: `@name:${b.patrons[hole.done.at(-1)!]?.name ?? 0}`, next: `@name:${b.patrons[next]?.name ?? 0}` }, b.mode === "open" ? undefined : ["unseen"]);
        serve(ctx, next);
        sh.awayUntil = Math.max(sh.awayUntil ?? 0, sh.tick + C.minutes);
        sh.wifeFreeAt = Math.max(sh.wifeFreeAt ?? 0, sh.tick + C.minutes);
        return;
      }
      return void leave(ctx);
    }
    // --- she goes ---
    if (b.encounter || b.caught || b.night || b.approach || b.ask || b.deal || b.reaction || sh.attend || sh.asleepHim || sh.collapse || (sh.awayUntil ?? 0) > sh.tick) return;
    if (ctx.state.where[WIFE] !== HALL && ctx.state.where[WIFE] !== "cafe.bar") return;
    if ((b.holeToday?.day === ctx.state.time.day ? b.holeToday.n : 0) >= C.perDay || !willing(ctx.state)) return;
    const men = takers(ctx.state);
    if (men.length === 0 || !ctx.rng.chance(C.chancePerTick)) return;
    const n = Math.min(men.length, ctx.rng.int(C.queue[0], C.queue[1]));
    // the first goes for sure; each further one only if the man before him passes the word
    const queue = [men[0]!.id];
    for (let i = 1; i < n && ctx.rng.chance(C.nextChance); i++) queue.push(men[i]!.id);
    const home = !inTown(ctx.state.where[HUSBAND]) && !sh.awaySince;
    const open = b.mode === "open";
    const invite = home && ctx.rng.chance(C.inviteHim) && !b.husband.caged;
    b.holeToday = { day: ctx.state.time.day, n: (b.holeToday?.day === ctx.state.time.day ? b.holeToday.n : 0) + 1 };
    b.hole = { queue, done: [], scene: "hole_wait", ...(invite ? (open ? { invited: true } : { his: "asked" as const, hisFirst: ctx.rng.chance(0.5) }) : {}) };
    ctx.state.where[WIFE] = TOILET;
    sh.awayUntil = Math.max(sh.awayUntil ?? 0, sh.tick + C.minutes);
    sh.wifeFreeAt = Math.max(sh.wifeFreeAt ?? 0, sh.tick + C.minutes);
    if (open) ctx.log(invite ? "log.hole.goes.open.invite" : `log.hole.goes.open.${ctx.rng.int(1, 2)}`, { name: `@name:${men[0]!.name}` });
    else {
      // what he sees: she steps out for ten minutes. What it is, only the eyes that see everything read
      if (home) ctx.log(invite ? "log.hole.goes.his" : `log.hole.goes.${ctx.rng.int(1, 2)}`);
      ctx.log("log.hole.goes.truth", { name: `@name:${men[0]!.name}` }, ["unseen"]);
      if (home && !invite) b.suspicion = clamp(b.suspicion + C.suspicion * content.secrecy.styleFactor[b.husband.style]);
    }
    ctx.log(`thought.hole.goes.${ctx.rng.int(1, 3)}`, undefined, THOUGHT);
    // in a hidden marriage with her husband asked in: a guest may be first, five minutes before him
    if (b.hole.his === "asked" && !b.hole.hisFirst) {
      const first = b.hole.queue.shift();
      if (first) serve(ctx, first);
    }
    if (invite || open) interrupt(ctx); // he is asked, or told where she is going: the wait stops here
    ctx.emit("hole:started", { men: queue.length, invite });
  });

  // He was asked: to the next cabin (hidden: "this is for you") or into hers, to watch (open).
  api.actions.register({
    id: HOLE,
    labelKey: "action.hole",
    describe: (a) => ({ key: `action.hole.${a.payload!.do}` }),
    enumerate(state) {
      const hole = bs(state).hole;
      if (state.time.phase !== "shift" || !hole || inTown(state.where[HUSBAND])) return [];
      if (hole.his === "asked") return [{ type: HOLE, payload: { do: "go" } }, { type: HOLE, payload: { do: "no" } }];
      if (hole.invited) return [{ type: HOLE, payload: { do: "watch" } }, { type: HOLE, payload: { do: "no" } }];
      return [];
    },
    apply(ctx, a) {
      const b = bs(ctx.state);
      const hole = b.hole!;
      const what = a.payload!.do as string;
      if (what === "no") {
        hole.his = undefined;
        hole.invited = false;
        return void ctx.log("log.hole.no");
      }
      ctx.state.where[HUSBAND] = TOILET;
      if (what === "watch") {
        hole.invited = false;
        hole.watching = true;
        b.power = clamp(b.power + C.watch.power);
        return void ctx.log("log.hole.watch");
      }
      // hidden: her mouth through the hole, "only for you". He comes; who was there before him or comes after is her thought
      hole.his = "done";
      hole.scene = "hole_his";
      hole.with = undefined;
      ctx.log(`log.hole.his.${ctx.rng.int(1, 2)}`);
      ctx.log(hole.done.length > 0 ? "thought.hole.his.after" : hole.queue.length > 0 ? "thought.hole.his.before" : "thought.hole.his.alone", hole.done.length > 0 ? { name: `@name:${b.patrons[hole.done.at(-1)!]?.name ?? 0}` } : hole.queue.length > 0 ? { name: `@name:${b.patrons[hole.queue[0]!]?.name ?? 0}` } : undefined, THOUGHT);
      b.husband.spentDay = ctx.state.time.day;
      b.denied = -1;
      b.power = clamp(b.power + C.his.power);
      changeHim(ctx, "mood", 4, "hole");
      ctx.emit("husband:came_touch", { from: "hole" });
      ctx.state.where[HUSBAND] = HALL; // he walks out pleased with himself
    },
  });
  // whatever ends the evening ends this too
  api.events.on("phase:exit", (ctx, e) => void (e.payload!.phase === "shift" && bs(ctx.state).hole && leave(ctx)), 20);

  api.scenes.register({
    id: "base.hole",
    priority: 74,
    match(state) {
      const b = bs(state);
      const hole = b.hole;
      if (!hole || hole.scene === "hole_wait" || b.encounter || b.caught || !(hole.watching || hole.scene === "hole_his" || onScreen(state, TOILET))) return null;
      const other = hole.scene === "hole_his" ? { id: HUSBAND, role: "husband" } : { id: hole.with ?? "", role: "patron" };
      return { type: hole.scene, location: TOILET, participants: [{ id: WIFE, role: "wife" }, other] };
    },
  });

  api.invariants.add("hole", (s) => {
    const b = bs(s);
    if (b.hole && s.time.phase !== "shift") return "the hole is in use outside the evening";
    if (b.hole && b.hole.scene !== "hole_wait" && b.hole.scene !== "hole_his" && !b.patrons[b.hole.with ?? ""]) return "the hole: nobody on the other side";
    return null;
  });
}
