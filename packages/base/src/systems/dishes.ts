// [24.12 Alexey: the quiet layer, item 2] The dish of the day. Before opening he chalks one dish on the board by the door and cooks a
// pot of it: a dish that suits the weather brings a few more people in, and one he has made many times is simply better. New recipes
// are bought at the market. Nothing depends on it. Tuning: content/dishes.yaml.
import type { GameState, ModApi } from "@tc/core";
import { content } from "../content";
import { bs, HUSBAND, WIFE } from "../state";
import { addMoney } from "./economy";
import { changeHeroine } from "./heroine";
import { inTown, isDayOff } from "./places";

const D = content.dishes;
export const DISH = "base/dish";
export const DISH_BUY = "base/dish-buy";

/** 1..5 by how many times he has cooked it. */
export const dishLevel = (times: number) => D.levels.filter((n) => times >= n).length;

const canCook = (state: GameState) => {
  const b = bs(state);
  return !!b.dishes && state.time.phase === "prep" && !isDayOff(state) && b.dishes.day !== state.time.day && !!state.where[HUSBAND]?.startsWith("cafe.") && !b.day?.busy && !b.night?.sex && !b.husband.tied && !b.caught && !b.encounter && b.money >= D.cost;
};

export function registerDishes(api: ModApi) {
  api.events.on(
    "phase:enter",
    (ctx, e) => {
      const b = bs(ctx.state);
      if (e.payload!.phase !== "prep") return;
      if (!b.dishes && ctx.state.time.day >= D.fromDay) {
        b.dishes = { known: Object.fromEntries(D.dishes.filter((d) => !d.price).map((d) => [d.id, 0])) };
        ctx.log("log.dish.found");
      }
      if (b.dishes) b.dishes.today = undefined;
    },
    -61,
  );

  api.actions.register({
    id: DISH,
    labelKey: "action.dish",
    describe: (a) => ({ key: a.payload!.fine ? "action.dish.cook.fine" : "action.dish.cook", params: { dish: `dish.${a.payload!.id}`, lvl: a.payload!.lvl as number, cost: a.payload!.fine ? D.fine.cost : D.cost } }),
    enumerate(state) {
      const k = bs(state).dishes?.known;
      if (!k || !canCook(state)) return [];
      const known = D.dishes.filter((d) => k[d.id] !== undefined);
      return [
        ...known.map((d) => ({ type: DISH, payload: { id: d.id, lvl: dishLevel(k[d.id]!) } })),
        // the dear version: for a dish he already cooks well, when the till can stand it
        ...known.filter((d) => dishLevel(k[d.id]!) >= D.fine.fromLevel && bs(state).money >= D.fine.cost).map((d) => ({ type: DISH, payload: { id: d.id, lvl: dishLevel(k[d.id]!), fine: true } })),
      ];
    },
    accepts: (state, a) => canCook(state) && bs(state).dishes!.known[a.payload?.id as string] !== undefined && (!a.payload?.fine || (bs(state).money >= D.fine.cost && dishLevel(bs(state).dishes!.known[a.payload.id as string]!) >= D.fine.fromLevel)),
    apply(ctx, a) {
      const b = bs(ctx.state);
      const ds = b.dishes!;
      const dish = D.dishes.find((d) => d.id === a.payload!.id)!;
      const fine = !!a.payload!.fine;
      addMoney(ctx, -(fine ? D.fine.cost : D.cost), "dish");
      const before = dishLevel(ds.known[dish.id]!);
      ds.known[dish.id] = ds.known[dish.id]! + (fine ? D.fine.cooks : 1);
      const lvl = dishLevel(ds.known[dish.id]!);
      ds.day = ctx.state.time.day;
      ds.today = dish.id;
      const fit = dish.fits.includes(b.weather ?? "clear");
      const pair = Object.values(b.cellar?.stock ?? {}).some((x) => x.n > 0 && x.stars >= 3);
      if (b.day) b.day.arrivals += (D.arrivals.base + (fit ? D.arrivals.fit : 0) + lvl * D.arrivals.perLevel + (pair ? D.arrivals.pair : 0)) * (fine ? D.fine.arrivals : 1);
      if (fine) ctx.log("log.dish.fine", { dish: `dish.${dish.id}` });
      ctx.log(fit ? "log.dish.cook.fit" : "log.dish.cook", { dish: `dish.${dish.id}`, weather: `dish.weather.${b.weather ?? "clear"}` });
      // something of his own to pour with it brings a few more in: said the first time, so that he knows
      if (pair && !ds.pairSaid) {
        ds.pairSaid = true;
        ctx.log("log.dish.pair");
      }
      if (lvl > before) {
        ctx.log(`log.dish.level.${lvl}`, { dish: `dish.${dish.id}` });
        // she notices when he gets good at something
        const word = lvl >= 5 ? "great" : "good";
        if (lvl >= 3 && !inTown(ctx.state.where[WIFE]) && !(ds.herSaid ?? []).includes(word)) {
          ds.herSaid = [...(ds.herSaid ?? []), word]; // (said once each: not the same surprise for every dish he gets good at)
          ctx.log(`log.dish.her.${word}`, { dish: `dish.${dish.id}` });
          changeHeroine(ctx, "mood", 1, "dish");
        }
      }
      ctx.emit("dish:cooked", { id: dish.id, fit });
    },
  });

  // a new recipe: the woman at the market sells them on cards, one at a time
  api.actions.register({
    id: DISH_BUY,
    labelKey: "action.dish.buy",
    describe: (a) => ({ key: "action.dish.buy.card", params: { dish: `dish.${a.payload!.id}`, cost: a.payload!.cost as number } }),
    enumerate(state) {
      const b = bs(state);
      if (!b.dishes || state.where[HUSBAND] !== "town.market" || b.day?.busy || (state.time.phase !== "prep" && state.time.phase !== "shift")) return [];
      const next = D.dishes.find((d) => d.price && b.dishes!.known[d.id] === undefined);
      return next && b.money >= next.price! ? [{ type: DISH_BUY, payload: { id: next.id, cost: next.price! } }] : [];
    },
    apply(ctx, a) {
      const b = bs(ctx.state);
      addMoney(ctx, -(a.payload!.cost as number), "dish");
      b.dishes!.known[a.payload!.id as string] = 0;
      ctx.log("log.dish.buy", { dish: `dish.${a.payload!.id}` });
    },
  });

  // the evening: somebody says something about what is on the board
  api.events.on("phase:enter", (ctx, e) => {
    const ds = bs(ctx.state).dishes;
    if (e.payload!.phase === "shift" && ds) ds.sayAt = ds.today && ctx.rng.chance(D.guestChance) ? ctx.rng.int(4, 36) : undefined;
  });
  api.events.on("shift:tick", (ctx, e) => {
    const b = bs(ctx.state);
    const ds = b.dishes;
    if (!ds?.today || ds.sayAt === undefined || (e.payload!.tick as number) < ds.sayAt) return;
    if (!ctx.state.where[HUSBAND]?.startsWith("cafe.") || b.encounter || b.caught) return;
    const guests = (b.shift?.visits ?? []).filter((v) => !v.away && !v.busy && b.patrons[v.patron]);
    if (guests.length === 0) return;
    ds.sayAt = undefined;
    const lvl = dishLevel(ds.known[ds.today] ?? 0);
    ctx.log(`log.dish.guest.${lvl >= 3 ? "good" : "plain"}.${ctx.rng.int(1, 3)}`, { name: `@name:${b.patrons[ctx.rng.pick(guests).patron]!.name}`, dish: `dish.${ds.today}` });
  });
}
