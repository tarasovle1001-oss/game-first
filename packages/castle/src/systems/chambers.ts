// R-3, P-2: what each built chamber lets him do. The bath and the library live elsewhere (side.ts, the "read" task); here are the salon, the quiet room, the laboratory and the armory.
import type { Action, GameState, ModApi } from "@tc/core";
import { advance } from "../clock";
import { clamp, cs, HERO, HEROINES, type CastleState, type HeroineId, type Line } from "../state";
import { drink, fx } from "./alchemy";
import { has } from "./contract";
import { blocked } from "./meta";
import { report } from "./heroines";
import { startScene } from "./scene";
import { sideOf } from "./side";
import { actDef, clauseOf } from "../content/acts";

const A = (payload: Record<string, string | number>): Action => ({ type: "castle/chamber", payload });
const free = (state: GameState) => !cs(state).prompt && !cs(state).scene && !cs(state).hero.task && !cs(state).hero.bound;
const awake = (S: CastleState, h: HeroineId) => S.her[h].doing !== "sleep" && S.her[h].intent === "none" && S.her[h].awayUntil <= S.now && !sideOf(S, h) && S.scene?.who !== h;
const built = (S: CastleState, id: string) => S.eco.chambers.includes(id);
const hour = (S: CastleState) => Math.floor((S.now % 1440) / 60);
const bump = (S: CastleState, h: HeroineId, favor: number, mood: number) => ((S.her[h].favor = clamp(S.her[h].favor + favor, -100, 100)), (S.her[h].mood = clamp(S.her[h].mood + mood, -100, 100)));
/** The first of these acts that is written in for her and can be done now; undefined lets her choose herself. */
const firstOk = (S: CastleState, who: HeroineId, ids: string[]) => ids.find((id) => !blocked(S, clauseOf(actDef(id))) && (actDef(id).free || has(S, who, clauseOf(actDef(id)))));

export function registerChambers(api: ModApi): void {
  api.actions.register({
    id: "castle/chamber",
    labelKey: "act.chamber",
    describe: (a) => ({ key: `chamber.do.${a.payload!.do}`, params: { name: `name.${a.payload!.her ?? "isolde"}` } }),
    enumerate(state) {
      const S = cs(state), at = state.where[HERO];
      if (!free(state)) return [];
      const out: Action[] = [];
      // the salon of Isolde: an evening of music and talk in her company - she keeps him at her chair
      if (at === "salon" && built(S, "salon") && hour(S) >= 16 && hour(S) < 22) out.push(A({ do: "salon" }));
      // the quiet room: give himself to whoever holds the rope - or sit in the silence alone and cool down
      if (at === "quiet" && built(S, "quiet")) {
        out.push(A({ do: "calm" }));
        for (const h of HEROINES) if (awake(S, h) && has(S, h, "bind") && !blocked(S, "bind")) out.push(A({ do: "offer", her: h }));
      }
      // the laboratory: help Veda with her trials - she tries a new brew on him
      if (at === "laboratory" && built(S, "laboratory") && awake(S, "veda") && hour(S) >= 8 && hour(S) < 20) out.push(A({ do: "trial" }));
      // the armory: train with Ingrid; a wrestling match can end anywhere
      if (at === "armory" && built(S, "armory") && awake(S, "ingrid") && hour(S) >= 7 && hour(S) < 21) out.push(A({ do: "spar" }));
      return out;
    },
    apply(ctx, a) {
      const S = cs(ctx.state), hero = S.hero, what = a.payload!.do as string, lines: Line[] = [];
      if (what === "calm") {
        advance(ctx, 30);
        hero.arousal = Math.max(0, hero.arousal - 20);
        return report(ctx, [{ key: "chamber.calm" }]);
      }
      if (what === "salon") {
        advance(ctx, 60);
        hero.name = clamp(hero.name + 1, 0, 100);
        const h = S.her.isolde;
        if (!awake(S, "isolde")) return report(ctx, [{ key: "chamber.salon.alone" }]);
        ctx.state.where.isolde = "salon";
        bump(S, "isolde", 2, 4);
        hero.arousal += 8;
        lines.push({ key: "chamber.salon" });
        // the guests leave; she does not let him go
        if (h.desire >= 45 || ctx.rng.chance(0.3)) return startScene(ctx, "isolde", true, firstOk(S, "isolde", ["serve_table", "kneel_serve", "worship", "oral_her"]), [...lines, { key: "chamber.salon.after" }]);
        return report(ctx, lines);
      }
      if (what === "offer") {
        const her = a.payload!.her as HeroineId;
        ctx.state.where[her] = "quiet";
        startScene(ctx, her, true, undefined, [{ key: "chamber.offer", params: { name: `name.${her}` } }]);
        const sc = S.scene!;
        sc.bound = true;
        sc.plan += 3; // given up of his own will, he is kept longer
        bump(S, her, 3, 6);
        return;
      }
      if (what === "trial") {
        advance(ctx, 45);
        ctx.state.where.veda = "laboratory";
        bump(S, "veda", 2, 3);
        S.eco.herbs += 1;
        // V-1: "the trial of a potion" - she gives him a new brew and writes down what it does
        const id = ctx.rng.pick(["heat", "keen_front", "keen_back", "full_cup", "pliant", "second_wave"].filter((p) => !fx(S, p)));
        if (id) drink(ctx, id), lines.push({ key: "chamber.trial", params: { potion: `potion.${id}` } });
        if (S.her.veda.desire >= 40 || ctx.rng.chance(0.35)) return startScene(ctx, "veda", true, firstOk(S, "veda", ["precum_collect", "milking_couch", "prostate_stroke", "hands"]), [...lines, { key: "chamber.trial.after" }]);
        lines.push({ key: "chamber.trial.notes" });
        return report(ctx, lines);
      }
      if (what === "spar") {
        advance(ctx, 60);
        ctx.state.where.ingrid = "armory";
        bump(S, "ingrid", 2, 4);
        S.her.ingrid.grip = Math.min(2, S.her.ingrid.grip + 0.02);
        // H-04: wrestling; she wins far more often - unless he has been taking the lead from her lately (her hidden side)
        const won = ctx.rng.chance(S.firsts.ingrid_switch !== undefined ? 0.45 : 0.2);
        if (won) {
          lines.push({ key: "chamber.spar.won" });
          if (S.her.ingrid.desire >= 35 || ctx.rng.chance(0.4)) {
            startScene(ctx, "ingrid", true, firstOk(S, "ingrid", ["sex", "fingering", "oral_her", "kiss"]), [...lines]);
            S.scene!.lead = "him";
            return;
          }
          return report(ctx, lines);
        }
        lines.push({ key: "chamber.spar.lost" });
        hero.arousal += 10;
        if (S.her.ingrid.desire >= 30 || ctx.rng.chance(0.5)) return startScene(ctx, "ingrid", true, firstOk(S, "ingrid", ["facesit", "thigh_ride", "grinding", "oral_him"]), lines);
        return report(ctx, lines);
      }
    },
  });
}
