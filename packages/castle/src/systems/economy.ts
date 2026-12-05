// The household (E-1..E-14, P-1..P-8): income by game hours with storage caps, villagers by jobs, a build queue, the heroines' own holdings,
// chambers of the castle that stay forever, and a reset of the household alone for prestige. There is no way to lose (E-11).
import type { Action, GameState, ModApi } from "@tc/core";
import { cancel, schedule } from "../clock";
import { BUILDINGS, CHAMBERS, HOLDINGS, JOBS, prestigeFor, START, TITLES, UPGRADES, type Job } from "../content/economy";
import { clamp, cs, HEROINES, hourOf, type CastleState, type HeroineId } from "../state";
import { report } from "./heroines";

const lvl = (S: CastleState, id: string) => S.eco.b[id] ?? 0;
const up = (S: CastleState, id: string) => S.eco.ups[id] ?? 0;
/** What her holding gives: its level times how well she runs it (S-13). */
const hold = (S: CastleState, her: HeroineId) => S.eco.hold[her] * 0.1 * S.her[her].grip;
export const caps = (S: CastleState) => {
  const k = (1 + up(S, "barns") * 0.5) * (1 + hold(S, "marta"));
  return { grain: Math.round((120 + lvl(S, "granary") * 150 + lvl(S, "field") * 30) * k), goods: Math.round((40 + lvl(S, "workshop") * 40) * k), pop: 8 + lvl(S, "huts") * 4 + S.eco.hold.lissa, levels: 8 + S.eco.title * 5 };
};
/** Per game hour, before caps. */
export const rates = (S: CastleState) => {
  const e = S.eco, k = 1 + up(S, "hands") * 0.25;
  const craft = Math.min(e.jobs.craft * 0.3 * (1 + lvl(S, "workshop") * 0.25) * k, e.grain / 0.5 + 1e-9);
  const trade = Math.min(e.jobs.trade * 0.3 * (1 + lvl(S, "market") * 0.25) * k, e.goods + craft);
  return {
    grain: e.jobs.farm * (1 + lvl(S, "field") * 0.2 + lvl(S, "mill") * 0.15) * k - e.pop * 0.4 - craft * 0.5,
    goods: craft - trade,
    coin: e.jobs.tax * (0.6 + S.hero.name / 250) // balance 05.12: was 1.2 * (0.5 + name / 100), the bot had ~4000 coin in a month
       * (1 + up(S, "fame") * 0.25) * (1 + hold(S, "ingrid")) + trade * 4 * (1 + hold(S, "isolde")),
    herbs: S.eco.hold.veda * 0.1 * S.her.veda.grip,
  };
};
/** All coin comes in through here: the run remembers what it earned (E-10). */
export function earn(S: CastleState, coin: number): void {
  S.hero.coin += coin;
  if (coin > 0) S.eco.earned += coin;
}
const idle = (S: CastleState) => S.eco.pop - JOBS.reduce((a, j) => a + S.eco.jobs[j.id], 0);
export const ecoView = (S: CastleState) => ({ caps: caps(S), rates: rates(S), idle: idle(S), levels: BUILDINGS.reduce((a, b) => a + lvl(S, b.id), 0), gain: prestigeFor(S.eco.earned) });

export function registerEconomy(api: ModApi): void {
  // sheet rows 38: "a good hour" gives one more tick of income at once
  api.events.on("castle:eco:tick", (ctx) => {
    const S = cs(ctx.state), e = S.eco, r = rates(S), c = caps(S);
    e.grain = clamp(e.grain + Math.max(0, r.grain), 0, c.grain);
    e.goods = clamp(e.goods + Math.max(0, r.goods), 0, c.goods);
    earn(S, Math.round(r.coin));
  });
  api.events.on("castle:hour", (ctx) => {
    const S = cs(ctx.state), e = S.eco, r = rates(S), c = caps(S), k = S.settings.ecoSpeed;
    e.grain = clamp(e.grain + r.grain * (r.grain > 0 ? k : 1), 0, c.grain);
    e.goods = clamp(e.goods + r.goods * (r.goods > 0 ? k : 1), 0, c.goods);
    e.herbs = clamp(e.herbs + r.herbs, 0, 30);
    e.coinFrac = (e.coinFrac ?? 0) + r.coin * k;
    const whole = Math.floor(e.coinFrac);
    e.coinFrac -= whole;
    earn(S, whole);
    for (const her of HEROINES) if (S.her[her].doing !== "sleep") S.her[her].grip = Math.min(2, S.her[her].grip + 0.004); // S-13
    if (hourOf(S.now) !== 6) return;
    // once a day people come or go; hunger never kills the household, it only thins it (E-11)
    if (e.grain <= 0 && e.pop > 3) {
      e.pop -= 1;
      const from = (["trade", "craft", "tax", "farm"] as Job[]).find((j) => e.jobs[j] > 0 && idle(S) < 0);
      if (from) e.jobs[from] -= 1;
      S.missed.push({ key: "eco.left" });
    } else if (e.grain > e.pop * 4 && e.pop < c.pop) {
      e.pop += 1;
      e.jobs.farm += 1; // a newcomer starts in the field until the lord says otherwise
    }
  }, 0, "eco");

  api.events.on("castle:due:built", (ctx, e) => {
    const S = cs(ctx.state), id = e.payload!.building as string;
    S.eco.b[id] = lvl(S, id) + 1;
    S.eco.queue = null;
    S.missed.push({ key: "eco.built", params: { what: `eco.b.${id}`, level: S.eco.b[id]! } });
  });

  const free = (state: GameState) => !cs(state).prompt && !cs(state).scene;
  const A = (payload: Record<string, string | number>): Action => ({ type: "castle/eco", payload });
  api.actions.register({
    id: "castle/eco",
    labelKey: "act.eco",
    describe: (a) => ({ key: `eco.do.${a.payload!.do}`, params: a.payload as Record<string, string | number> }),
    enumerate(state) {
      const S = cs(state), e = S.eco;
      if (!free(state)) return [];
      const out: Action[] = [];
      const v = ecoView(S);
      for (const j of JOBS) if (j.layer <= e.title) (v.idle > 0 && out.push(A({ do: "job", job: j.id, d: 1 })), e.jobs[j.id] > 0 && out.push(A({ do: "job", job: j.id, d: -1 })));
      if (!e.queue && v.levels < v.caps.levels) for (const b of BUILDINGS) if (b.layer <= e.title && lvl(S, b.id) < b.max && S.hero.coin >= b.cost) out.push(A({ do: "build", id: b.id, cost: b.cost }));
      for (const her of HEROINES) if (e.hold[her] < 5 && S.hero.coin >= 40 * (e.hold[her] + 1)) out.push(A({ do: "invest", her, cost: 40 * (e.hold[her] + 1) }));
      for (const c of CHAMBERS) if (!e.chambers.includes(c.id) && S.hero.coin >= c.coin && e.goods >= c.goods) out.push(A({ do: "chamber", id: c.id }));
      const next = TITLES[e.title];
      if (next && e.prestige >= next.prestige) out.push(A({ do: "title", id: next.id }));
      for (const u of UPGRADES) if (up(S, u.id) < u.max && e.prestige >= u.cost) out.push(A({ do: "upgrade", id: u.id }));
      if (v.gain >= 1) out.push(A({ do: "reset", gain: v.gain }));
      // 05.12 (Alexey: "how do I sell grain?"): grain above what the people eat in four days, and goods, sell at the market price
      if (e.grain >= e.pop * 4 + 30) out.push(A({ do: "sell", what: "grain", n: 30, coin: 6 }));
      if (e.goods >= 10) out.push(A({ do: "sell", what: "goods", n: 10, coin: 8 }));
      return out;
    },
    apply(ctx, action) {
      const S = cs(ctx.state), e = S.eco, p = action.payload as Record<string, string | number>;
      if (p.do === "job") return void (e.jobs[p.job as Job] += p.d as number);
      if (p.do === "sell") {
        if (p.what === "grain") e.grain -= p.n as number; else e.goods -= p.n as number;
        S.hero.coin += p.coin as number;
        e.earned += p.coin as number;
        return;
      }
      if (p.do === "build") {
        const b = BUILDINGS.find((x) => x.id === p.id)!;
        S.hero.coin -= b.cost;
        e.queue = { id: b.id, until: S.now + b.hours * 60 };
        return void schedule(ctx, e.queue.until, "built", undefined, { building: b.id });
      }
      if (p.do === "invest") {
        // P-7: coin put into her own part of the household is how the household earns her favor
        const her = p.her as HeroineId;
        S.hero.coin -= p.cost as number;
        e.hold[her] += 1;
        S.her[her].favor = clamp(S.her[her].favor + 4 + e.hold[her] * 2, -100, 100);
        S.her[her].mood = clamp(S.her[her].mood + 6, -100, 100);
        // L-5: her own wish - her part of the household brought to its best - is a goal of its own with a large reward
        const wish = e.hold[her] >= 5 && !S.firsts[`wish_${her}`];
        if (wish) (S.firsts[`wish_${her}`] = S.now), (S.her[her].favor = clamp(S.her[her].favor + 25, -100, 100)), (S.her[her].mood = clamp(S.her[her].mood + 30, -100, 100)), (S.contract.rewards += 1);
        return report(ctx, [{ key: `eco.invest.${her}`, params: { level: e.hold[her] } }, ...(wish ? [{ key: `wish.${her}` }] : [])]);
      }
      if (p.do === "chamber") {
        const c = CHAMBERS.find((x) => x.id === p.id)!;
        S.hero.coin -= c.coin;
        e.goods -= c.goods;
        e.chambers.push(c.id);
        return report(ctx, [{ key: `eco.chamber.${c.id}.done` }]);
      }
      if (p.do === "title") {
        e.prestige -= TITLES[e.title]!.prestige;
        e.title += 1;
        S.hero.name = clamp(S.hero.name + 10, 0, 100);
        return report(ctx, [{ key: `eco.title.${p.id}.taken` }]);
      }
      if (p.do === "upgrade") {
        e.prestige -= UPGRADES.find((u) => u.id === p.id)!.cost;
        return void (e.ups[p.id as string] = up(S, p.id as string) + 1);
      }
      // P-1: the reset touches the household alone - heroines, the contract, scales and the calendar go on
      e.prestige += prestigeFor(e.earned);
      e.runs += 1;
      e.earned = 0;
      e.grain = START.grain;
      e.goods = 0;
      e.pop = START.pop;
      e.jobs = { ...START.jobs };
      e.b = {};
      cancel(ctx, (type) => type === "built");
      e.queue = null;
      for (const her of HEROINES) e.hold[her] = 0;
      S.hero.coin = Math.round(S.hero.coin * 0.1);
      report(ctx, [{ key: "eco.reset.done", params: { gain: p.gain as number, prestige: e.prestige } }]);
    },
  });

  api.invariants.add("economy", (s) => {
    const S = cs(s), e = S.eco;
    if (idle(S) < 0) return `more workers (${e.pop - idle(S)}) than people (${e.pop})`;
    if (e.grain < 0 || e.goods < 0 || S.hero.coin < 0 || e.prestige < 0) return "a resource went below zero";
    if (e.title > TITLES.length) return "unknown title";
    return null;
  });
}
export { HOLDINGS };
