// The cafe (13.12, plan section F: "under the table, serving with a toy, the apron"). Numbers: play.yaml cafe. Switches: kinks.yaml femdom
// under_table and plug_shift; the apron after closing is a game of hers in play.yaml (apron_kitchen).
//   under the table - during the shift she sits down with a guest who wants her and sends her husband under the tablecloth. Open marriage:
//                     the guest knows and may put his hand on her thigh next to her husband's head. Hidden: the guest does not know who is
//                     under there; his hand may come anyway.
//   a toy in him     - before opening she puts a toy in him, keeps the remote in her apron pocket and presses it while he carries the trays.
import type { Ctx, GameState, ModApi } from "@tc/core";
import { content } from "../content";
import { bs, clamp, HUSBAND, WIFE } from "../state";
import { glance } from "./glance";
import { changeHeroine } from "./heroine";
import { actOff, flagOff, playOff } from "./kinks";
import { HALL, inTown, TICKS_PER_SHIFT } from "./places";
import { changeHim } from "./rhythm";
import { hallVisits, interrupt } from "./shift";
import { changeConfidence } from "./nerve";

export const UNDER = "base/under";
const C = content.play.cafe;
const THOUGHT = ["unseen", "thought"];
const IN_CAFE = new Set([HALL, "cafe.bar", "cafe.kitchen"]);
/** While he is under the table these are all he can do: wait, or crawl out. */
const ALLOWED = new Set(["base/wait", "base/shift-wait", UNDER, "core/advance"]);
const nameOf = (state: GameState, id: string) => `@name:${bs(state).patrons[id]?.name ?? 0}`;
/** One of n lines, not the one said last time. */
const fresh = (ctx: Ctx, n: number, last?: number) => {
  const i = ctx.rng.int(1, last ? n - 1 : n);
  return last && i >= last ? i + 1 : i;
};

/** The guest she would sit down with: one who wants her, in the hall, not busy with anything. */
const guestFor = (state: GameState) => {
  const b = bs(state);
  return hallVisits(b.shift?.visits ?? [])
    .filter((v) => !v.away && !v.at && v.out === undefined && v.stay >= C.under.minutes[0] + 10 && !Object.values(b.lodgers).some((l) => l.patron === v.patron)) // staying long enough, and not a lodger who may step out
    .map((v) => b.patrons[v.patron])
    .filter((p): p is NonNullable<typeof p> => !!p && !p.lender && p.memory.interest >= C.under.interest)
    .sort((x, y) => y.memory.interest - x.memory.interest || x.id.localeCompare(y.id))[0];
};

export function registerCafePlay(api: ModApi) {
  api.actions.gate((state, a) => !bs(state).under?.until || ALLOWED.has(a.type));

  /** He comes out from under the table: it is over. */
  const end = (ctx: Ctx, early: boolean) => {
    const b = bs(ctx.state);
    const u = b.under;
    if (!u) return;
    b.under = undefined;
    const sh = b.shift;
    if (sh) {
      sh.awayUntil = Math.min(sh.awayUntil ?? 0, sh.tick);
      sh.wifeFreeAt = Math.min(sh.wifeFreeAt ?? 0, sh.tick);
    }
    if (!u.until) return; // he never went
    const name = { name: nameOf(ctx.state, u.patron) };
    if (early) return void ctx.log("log.under.out.early", name);
    // she comes, keeping her face, if he was there long enough
    const came = u.ticks >= C.under.comesAfter;
    if (came) {
      b.heroine.orgasms += 1;
      b.heroine.satisfied = clamp((b.heroine.satisfied ?? 0) + 40);
      changeHeroine(ctx, "arousal", -60, "under");
    }
    if (came) glance(ctx, "under_table_her", HALL, [{ id: WIFE, role: "wife" }, { id: HUSBAND, role: "husband" }, { id: u.patron, role: "patron" }], undefined, 2, true);
    ctx.log(`log.under.out.${came ? "came" : "plain"}.${b.mode === "open" ? "open" : "hidden"}`, name);
    ctx.log(`thought.under.after.${b.mode === "open" ? "open" : "hidden"}.${ctx.rng.int(1, 2)}`, name, THOUGHT);
    b.power = clamp(b.power + C.under.gain);
    changeConfidence(ctx, -1, "under");
    ctx.emit("under:ended", { patron: u.patron, came });
  };

  api.events.on("shift:tick", (ctx) => {
    const b = bs(ctx.state);
    const sh = b.shift;
    if (!sh) return;
    const u = b.under;
    if (u) {
      // asked and not answered by the next ten minutes: she does not wait
      if (!u.until) return void (b.under = undefined);
      const p = b.patrons[u.patron];
      if (!p || !sh.visits.some((v) => v.patron === u.patron) || sh.tick >= u.until) return void end(ctx, false);
      u.ticks += 1;
      changeHeroine(ctx, "arousal", C.under.herArousal, "under");
      changeHim(ctx, "arousal", C.under.hisArousal, "under");
      p.memory.interest = clamp(p.memory.interest + 2);
      // his hand comes under the tablecloth too: on her thigh, next to her husband's head
      const canTouch = !actOff(ctx.state, "touch") && (b.mode === "open" || b.heroine.traits.fidelity < C.under.handFidelity);
      if (!u.hand && canTouch && ctx.rng.chance(C.under.handChance)) {
        u.hand = true;
        u.scene = "under_table_hand";
        p.memory.tier = Math.max(p.memory.tier, 2);
        ctx.log(`log.under.hand.${b.mode === "open" ? "open" : "hidden"}`, { name: nameOf(ctx.state, p.id) });
        glance(ctx, "under_table_hand", HALL, [{ id: WIFE, role: "wife" }, { id: HUSBAND, role: "husband" }, { id: p.id, role: "patron" }], undefined, 2, true);
      } else {
        u.last = fresh(ctx, 4, u.last);
        ctx.log(`log.under.tick.${u.last}`, { name: nameOf(ctx.state, p.id) });
      }
      sh.awayUntil = Math.max(sh.awayUntil ?? 0, sh.tick + 10);
      sh.wifeFreeAt = Math.max(sh.wifeFreeAt ?? 0, sh.tick + 10);
      return;
    }
    // --- the toy in him: she presses the remote now and then ---
    const pl = b.plug;
    if (pl?.day === ctx.state.time.day && IN_CAFE.has(ctx.state.where[HUSBAND]!) && ctx.rng.chance(C.plug.buzzChance)) {
      pl.buzz += 1;
      changeHim(ctx, "arousal", C.plug.arousal, "plug");
      const atTable = hallVisits(sh.visits).length > 0;
      if (!pl.came && !b.husband.caged && b.husband.spentDay !== ctx.state.time.day && (b.husband.arousal ?? 0) >= C.plug.comesAt && ctx.rng.chance(C.plug.comesChance)) {
        // in his trousers, at a table
        pl.came = true;
        b.husband.spentDay = ctx.state.time.day;
        b.denied = -1;
        b.power = clamp(b.power + 1);
        changeConfidence(ctx, -3, "plug");
        ctx.log(`log.plug.came.${b.mode === "open" ? "open" : "hidden"}`);
        ctx.log("thought.plug.came", undefined, THOUGHT);
        ctx.emit("husband:came_touch", { from: "plug" });
      } else {
        const i = atTable ? fresh(ctx, 4, pl.last) : 5;
        if (i === 5 && pl.last === 5) return; // an empty hall: once is enough
        pl.last = i;
        ctx.log(`log.plug.buzz.${i}`);
        if (atTable && ctx.rng.chance(0.4)) {
          // [24.12] not the same thought twice running ("pressed it when he leaned over to the prettiest guest", ten minutes apart)
          let th = ctx.rng.int(1, 3);
          if (th === pl.thought) th = (th % 3) + 1;
          pl.thought = th;
          ctx.log(`thought.plug.buzz.${th}`, undefined, THOUGHT);
        } // (her thought is about the guests watching him: not in an empty hall)
      }
      glance(ctx, "serve_toy", ctx.state.where[HUSBAND]!, [{ id: HUSBAND, role: "husband" }, { id: WIFE, role: "wife" }], undefined, 2, true);
      return;
    }
    // --- [13.12] hypnosis: a snap across the hall and he is hard in front of everybody (once an evening) ---
    const Hy = content.play.hypno;
    if ((b.husband.trance ?? 0) >= 3 && b.hypnoHall !== ctx.state.time.day && !playOff(ctx.state, "hypno_snap_hall") && !flagOff(ctx.state, "her_lead") && IN_CAFE.has(ctx.state.where[HUSBAND]!) && IN_CAFE.has(ctx.state.where[WIFE]!) && !b.encounter && !b.husband.caged && hallVisits(sh.visits).length >= 2 && ctx.rng.chance(Hy.hallChance)) {
      b.hypnoHall = ctx.state.time.day;
      ctx.state.where[HUSBAND] = HALL; // [24.12] it finds him with a tray between the tables, wherever in the cafe he stood (was: only a husband already in the hall - never for one who works from the kitchen)
      changeHim(ctx, "arousal", Hy.hallArousal, "hypno");
      changeConfidence(ctx, -2, "hypno");
      b.power = clamp(b.power + 1);
      ctx.log(`log.hypno.hall.${b.mode === "open" ? "open" : "hidden"}`);
      ctx.log("thought.hypno.hall", undefined, THOUGHT);
      glance(ctx, "hypno_snap_hall", HALL, [{ id: HUSBAND, role: "husband" }, { id: WIFE, role: "wife" }], undefined, 2, true);
      return;
    }
    // --- she sends him under the table ---
    const U = C.under;
    if (flagOff(ctx.state, "her_lead") || playOff(ctx.state, "under_table") || actOff(ctx.state, "cunnilingus")) return;
    if (b.encounter || b.caught || b.night || b.hole || b.approach || b.ask || b.deal || b.reaction || sh.attend || sh.asleepHim || sh.collapse || (sh.awayUntil ?? 0) > sh.tick) return;
    if (b.power < U.power || b.underToday === ctx.state.time.day || b.husband.tied || sh.tick > TICKS_PER_SHIFT - U.minutes[1] - 10) return;
    // [24.12] he may be at the bar or in the kitchen: she calls him out (was: only from the hall itself, where a husband who works hardly stands)
    if (!IN_CAFE.has(ctx.state.where[WIFE]!) || !IN_CAFE.has(ctx.state.where[HUSBAND]!) || sh.awaySince) return;
    if (b.heroine.traits.openness < U.openness || !ctx.rng.chance(U.chance)) return;
    const p = guestFor(ctx.state);
    if (!p) return;
    b.underToday = ctx.state.time.day;
    b.under = { patron: p.id, asked: true, ticks: 0, scene: "under_table" };
    // [24.12] she has sat down at his table and waits for an answer: nothing else of hers starts in these ten minutes (was: a walk through the hall naked the same minute)
    sh.awayUntil = Math.max(sh.awayUntil ?? 0, sh.tick + 10);
    sh.wifeFreeAt = Math.max(sh.wifeFreeAt ?? 0, sh.tick + 10);
    ctx.log(`log.under.ask.${b.mode === "open" ? "open" : "hidden"}`, { name: nameOf(ctx.state, p.id) });
    ctx.log(`thought.under.ask.${ctx.rng.int(1, 2)}`, { name: nameOf(ctx.state, p.id) }, THOUGHT);
    interrupt(ctx);
  });

  api.actions.register({
    id: UNDER,
    labelKey: "action.under",
    describe: (a) => ({ key: `action.under.${a.payload!.do}` }),
    enumerate(state) {
      const u = bs(state).under;
      if (state.time.phase !== "shift" || !u) return [];
      if (u.asked) return [{ type: UNDER, payload: { do: "go" } }, { type: UNDER, payload: { do: "no" } }];
      return [{ type: UNDER, payload: { do: "out" } }];
    },
    apply(ctx, a) {
      const b = bs(ctx.state);
      const u = b.under!;
      const sh = b.shift!;
      const what = a.payload!.do as string;
      const name = { name: nameOf(ctx.state, u.patron) };
      if (what === "no") {
        b.under = undefined;
        changeHeroine(ctx, "mood", -C.under.refuseMood, "under");
        b.power = clamp(b.power - 0.5);
        return void ctx.log("log.under.no", name);
      }
      if (what === "out") return void end(ctx, true);
      u.asked = false;
      u.until = sh.tick + ctx.rng.int(C.under.minutes[0], C.under.minutes[1]);
      ctx.state.where[WIFE] = HALL;
      ctx.state.where[HUSBAND] = HALL;
      sh.awayUntil = Math.max(sh.awayUntil ?? 0, sh.tick + 10);
      sh.wifeFreeAt = Math.max(sh.wifeFreeAt ?? 0, sh.tick + 10);
      ctx.log(`log.under.go.${b.mode === "open" ? "open" : "hidden"}`, name);
      changeHim(ctx, "arousal", C.under.hisArousal, "under");
      glance(ctx, "under_table", HALL, [{ id: WIFE, role: "wife" }, { id: HUSBAND, role: "husband" }, { id: u.patron, role: "patron" }], undefined, 2, true);
    },
  });

  // the toy: in the afternoon, before the doors open
  api.events.on("shift:start", (ctx) => {
    const b = bs(ctx.state);
    const P = C.plug;
    if (flagOff(ctx.state, "her_lead") || playOff(ctx.state, "plug_shift") || actOff(ctx.state, "dildo_him") || b.husband.tied || inTown(ctx.state.where[HUSBAND])) return;
    if (b.power < P.power || b.toys.length === 0 && !b.items?.dilator_set || !ctx.rng.chance(P.chance)) return;
    b.plug = { day: ctx.state.time.day, buzz: 0 };
    ctx.log(`log.plug.in.${ctx.rng.int(1, 2)}`);
    ctx.log("thought.plug.in", undefined, THOUGHT);
    b.power = clamp(b.power + 0.5);
  });
  api.events.on("phase:exit", (ctx, e) => {
    const b = bs(ctx.state);
    if (e.payload!.phase !== "shift") return;
    if (b.under) end(ctx, false);
    if (b.plug?.day === ctx.state.time.day) {
      ctx.log(b.plug.buzz > 0 ? "log.plug.out.buzzed" : "log.plug.out.quiet", { n: b.plug.buzz });
      b.plug = undefined;
    }
  }, 21);

  api.scenes.register({
    id: "base.under",
    priority: 73,
    match(state) {
      const b = bs(state);
      const u = b.under;
      if (!u?.until || b.encounter || b.caught || !b.patrons[u.patron]) return null;
      return { type: u.scene, location: HALL, participants: [{ id: WIFE, role: "wife" }, { id: HUSBAND, role: "husband" }, { id: u.patron, role: "patron" }] };
    },
  });

  api.invariants.add("cafe", (s) => {
    const b = bs(s);
    if (b.under && s.time.phase !== "shift") return "under the table outside the evening";
    if (b.under?.until && s.where[HUSBAND] !== HALL) return "under the table and somewhere else";
    if (b.plug && b.plug.day !== s.time.day && s.time.phase === "shift") return "yesterday's toy is still in him";
    return null;
  });
}
