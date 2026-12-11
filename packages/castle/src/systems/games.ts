// Games (05.12, Claude's own filling): chess with Isolde, cards "for a wish" with Lissa, dice in the tavern.
// He chooses how to play: carefully, boldly, or (with them) to give in. The stakes are hers to pay or to collect.
import type { Action, ModApi } from "@tc/core";
import { advance } from "../clock";
import { clamp, cs, HERO, type HeroineId, type Line } from "../state";
import { report } from "./heroines";
import { startScene } from "./scene";
import { did } from "./requests";
import { earn } from "./economy";
import { stat } from "./life";

const free = (S: ReturnType<typeof cs>) => !S.prompt && !S.scene && !S.hero.task && !S.hero.bound;
const awake = (S: ReturnType<typeof cs>, h: HeroineId) => S.her[h].doing !== "sleep" && S.her[h].intent === "none" && S.her[h].awayUntil <= S.now && !S.side.some((x) => x.who.includes(h)) && S.scene?.who !== h;
const hour = (now: number) => Math.floor((now % 1440) / 60);

export function registerGames(api: ModApi): void {
  api.actions.register({
    id: "castle/game",
    labelKey: "act.game",
    describe: (a) => ({ key: `game.do.${a.payload!.id}${a.payload!.how ? `.${a.payload!.how}` : ""}` }),
    enumerate(state) {
      const S = cs(state), at = state.where[HERO], p = S.prompt;
      if (p?.kind === "game") return (p.id === "dice" ? ["careful", "bold"] : ["careful", "bold", "yield"]).map((how): Action => ({ type: "castle/game", payload: { id: p.id, how } }));
      if (!free(S)) return [];
      const out: Action[] = [];
      if ((at === "salon" || at === "isolde_rooms") && awake(S, "isolde") && state.where.isolde === at && hour(S.now) >= 10 && hour(S.now) < 22) out.push({ type: "castle/game", payload: { id: "chess" } });
      if (state.where.lissa === at && awake(S, "lissa") && ["rest", "meal"].includes(S.her.lissa.doing)) out.push({ type: "castle/game", payload: { id: "cards" } });
      if (at === "village" && hour(S.now) >= 12 && S.hero.coin >= 10) out.push({ type: "castle/game", payload: { id: "dice" } });
      return out;
    },
    apply(ctx, a) {
      const S = cs(ctx.state), id = a.payload!.id as "chess" | "cards" | "dice", how = a.payload!.how as string | undefined;
      if (!how) {
        S.prompt = { kind: "game", id, ...(id === "chess" ? { who: "isolde" as HeroineId } : id === "cards" ? { who: "lissa" as HeroineId } : {}) };
        return;
      }
      S.prompt = null;
      // castle-140 (#37 "events went in reverse order, a muddle"): the game begins with its own line at its own hour; she sits with him to the end; chess takes the hour its line speaks of
      if (id !== "dice") { const w = id === "chess" ? "isolde" : "lissa"; S.flags[`pin_${w}`] = S.now + 61; if (id === "chess") S.missed.push({ key: "game.chess.start", params: { name: `name.${w}` }, at: S.now }); }
      S.flags.activity = 1;
      advance(ctx, id === "chess" ? 60 : 30);
      S.flags.activity = 0;
      const lines: Line[] = [];
      if (id === "dice") {
        // carefully: often wins a little; boldly: rarely wins a lot
        const win = ctx.rng.chance(how === "careful" ? 0.45 : 0.3), stake = 10, gain = how === "careful" ? 15 : 30;
        stat(ctx, "dice");
        if (win) earn(S, gain - stake);
        else S.hero.coin = Math.max(0, S.hero.coin - stake); // the half hour at the table may have cost him something already
        S.hero.name = clamp(S.hero.name + (win ? 0.3 : -0.2), 0, 100);
        return report(ctx, [{ key: `game.dice.${how}.${win ? "win" : "lose"}`, params: { coin: win ? gain - stake : stake } }]);
      }
      const who: HeroineId = id === "chess" ? "isolde" : "lissa", h = S.her[who];
      did(ctx, id === "chess" ? "tea_any" : "cards");
      // she is good at it: Isolde at chess, Lissa at cheating at cards
      const r = ctx.rng.float();
      const res = how === "yield" ? "lose" : how === "careful" ? (r < 0.3 ? "win" : r < 0.65 ? "draw" : "lose") : r < 0.45 ? "win" : "lose";
      lines.push({ key: `game.${id}.${how}.${res}` });
      if (res === "win") stat(ctx, id);
      if (res === "win") {
        // she owes him a wish - a scene of his choice, the same reward a kept term gives
        S.contract.rewards += 1;
        S.flags[`rw_${who}`] = (S.flags[`rw_${who}`] ?? 0) + 1; // castle-125 (#77): she owes it, not anyone in the room
        h.mood = clamp(h.mood - 2, -100, 100);
        lines.push({ key: `game.${id}.owes` });
        return report(ctx, lines);
      }
      if (res === "draw") return (h.favor = clamp(h.favor + 1, -100, 100)), report(ctx, lines);
      // she won - she collects at once, in her own way
      h.mood = clamp(h.mood + (how === "yield" ? 8 : 4), -100, 100);
      if (how === "yield") h.favor = clamp(h.favor + 2, -100, 100);
      h.desire = clamp(h.desire + 25, 0, 100);
      // 06.12 night: something came up during the game (a visitor at the gate) - she collects later, the scene does not start under a question
      if (h.desire >= 50 && !S.prompt) return startScene(ctx, who, true, undefined, [...lines, { key: `game.${id}.collects` }]);
      return report(ctx, [...lines, { key: `game.${id}.later` }]);
    },
  });
}
