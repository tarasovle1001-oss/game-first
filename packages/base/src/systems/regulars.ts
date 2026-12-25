// [24.12 Alexey: the quiet layer, items 3 and 7] The quiet people of the place, and the cat.
// A handful of regulars have a small story each - the old man with the chess set, the student in the corner, the long-haul driver -
// told one step at a time on evenings when he is in the cafe; at one step of each he answers. A finished story leaves something behind.
// They are their own people, not guests of the other kind: none of them is in `patrons`, none ever makes a pass at her.
// The cat turns up at the back door; a bowl put out brings him in. Tuning: content/regulars.yaml.
import type { Ctx, GameState, ModApi } from "@tc/core";
import { content } from "../content";
import { bs, HUSBAND, WIFE } from "../state";
import { addMoney, addReputation } from "./economy";
import { changeHeroine } from "./heroine";
import { changeHim } from "./rhythm";
import { hasLine } from "./voice";
import { inTown } from "./places";

const R = content.regulars;
const K = R.cat;
export const REGULAR = "base/regular";
export const CAT = "base/cat";

const inCafe = (state: GameState) => !!state.where[HUSBAND]?.startsWith("cafe.") && !bs(state).encounter && !bs(state).caught && !bs(state).husband.tied;
export const catName = (state: GameState) => (bs(state).cat?.name ? `cat.name.${bs(state).cat!.name}` : "cat.name.none");

/** What a finished story leaves behind. */
const reward = (ctx: Ctx, id: string) => {
  const b = bs(ctx.state);
  const w = R.stories.find((s) => s.id === id)!.reward;
  if (w.reputation) addReputation(ctx, w.reputation);
  if (w.money) addMoney(ctx, w.money, "regular");
  if (w.mood) {
    changeHeroine(ctx, "mood", w.mood, "regular");
    changeHim(ctx, "mood", w.mood, "regular");
  }
  if (w.bottles && b.cellar) {
    const key = `${w.bottles.base}+${w.bottles.add}`;
    b.cellar.stock[key] = { n: (b.cellar.stock[key]?.n ?? 0) + w.bottles.n, stars: w.bottles.stars };
    if (w.hint && !b.cellar.book[key]?.stars) b.cellar.book[key] = { hint: content.cellar.recipes.find((r) => r.base === w.bottles!.base && r.add === w.bottles!.add)?.days ?? 7 };
  }
  if (w.dish && b.dishes) {
    // a recipe of his own, and a few of his tricks for the one on the board
    const next = content.dishes.dishes.find((d) => d.price && b.dishes!.known[d.id] === undefined);
    if (next) b.dishes.known[next.id] = 0;
    if (b.dishes.today && w.times) b.dishes.known[b.dishes.today] = (b.dishes.known[b.dishes.today] ?? 0) + w.times;
  }
};

export function registerRegulars(api: ModApi) {
  // --- the stories ---
  api.events.on("phase:enter", (ctx, e) => {
    const b = bs(ctx.state);
    if (e.payload!.phase !== "shift") return;
    if (!b.regulars && ctx.state.time.day >= R.fromDay) b.regulars = { stories: {} };
    const rg = b.regulars;
    if (!rg) return;
    rg.ask = undefined;
    const due = ctx.state.time.day - (rg.lastDay ?? -9) >= R.gap && R.stories.some((s) => (rg.stories[s.id]?.step ?? 0) < s.steps);
    rg.sayAt = due && ctx.rng.chance(R.chance) ? ctx.rng.int(5, 34) : undefined;
  });
  api.events.on("shift:tick", (ctx, e) => {
    const b = bs(ctx.state);
    const rg = b.regulars;
    if (!rg || rg.sayAt === undefined || (e.payload!.tick as number) < rg.sayAt || !inCafe(ctx.state) || b.approach || b.reaction) return;
    const open = R.stories.filter((s) => (rg.stories[s.id]?.step ?? 0) < s.steps && !(s.needs === "dish" && !b.dishes?.today));
    rg.sayAt = undefined;
    if (open.length === 0) return;
    // the one already begun goes on before a new one starts
    const begun = open.filter((s) => (rg.stories[s.id]?.step ?? 0) > 0);
    const s = begun.length > 0 && ctx.rng.chance(0.7) ? ctx.rng.pick(begun) : ctx.rng.pick(open);
    const st = (rg.stories[s.id] = rg.stories[s.id] ?? { step: 0 });
    st.step += 1;
    rg.lastDay = ctx.state.time.day;
    const dish = b.dishes?.today ? `dish.${b.dishes.today}` : "dish.soup";
    // (after his answer a step may have a telling of its own for it)
    const key = `log.regular.${s.id}.${st.step}`;
    ctx.log(st.said && hasLine(`${key}.${st.said}`) ? `${key}.${st.said}` : key, { dish });
    if (s.ask === st.step) {
      rg.ask = s.id;
      if (b.shift) b.shift.interrupt = true;
    } else if (st.step >= s.steps) reward(ctx, s.id);
    // the driver's jar of cedar nuts comes with a word of advice: it goes into the book as hearsay
    if (s.id === "trucker" && st.step === 2 && b.cellar && !b.cellar.book["moonshine+cedar"]) b.cellar.book["moonshine+cedar"] = { hint: content.cellar.recipes.find((r) => r.base === "moonshine" && r.add === "cedar")?.days ?? 9 };
    ctx.emit("regular:step", { id: s.id, step: st.step });
  });
  api.actions.register({
    id: REGULAR,
    labelKey: "action.regular",
    describe: (a) => ({ key: `action.regular.${a.payload!.id}.${a.payload!.say}` }),
    enumerate(state) {
      const rg = bs(state).regulars;
      return rg?.ask && state.time.phase === "shift" && inCafe(state) ? ["a", "b"].map((say) => ({ type: REGULAR, payload: { id: rg.ask!, say } })) : [];
    },
    apply(ctx, a) {
      const rg = bs(ctx.state).regulars!;
      const { id, say } = a.payload as { id: string; say: string };
      rg.ask = undefined;
      rg.stories[id]!.said = say;
      ctx.log(`log.regular.${id}.answer.${say}`);
    },
  });
  // nobody waits for an answer past closing: the quiet one is taken
  api.events.on("phase:exit", (ctx, e) => {
    const rg = bs(ctx.state).regulars;
    if (e.payload!.phase !== "shift" || !rg?.ask) return;
    rg.stories[rg.ask]!.said = "b";
    rg.ask = undefined;
  });

  // --- the cat ---
  api.events.on(
    "phase:enter",
    (ctx, e) => {
      const b = bs(ctx.state);
      const day = ctx.state.time.day;
      if (e.payload!.phase === "prep") {
        if (!b.cat) {
          if (day >= K.fromDay) {
            b.cat = { seen: day };
            ctx.log("log.cat.seen");
          }
          return;
        }
        const c = b.cat;
        if (c.bowl !== undefined && c.came === undefined && day - c.bowl >= K.comesAfter) {
          c.came = day;
          c.her = 0;
          c.giftAt = day + ctx.rng.int(K.giftEvery[0], K.giftEvery[1]);
          ctx.log("log.cat.came");
          if (!inTown(ctx.state.where[WIFE])) ctx.log("log.cat.her.0");
          return;
        }
        if (c.came === undefined) return;
        // she comes round to him, a stage at a time
        const stage = K.herStages.filter((d) => day - c.came! >= d).length - 1;
        if (stage > (c.her ?? 0)) {
          c.her = stage;
          ctx.log(`log.cat.her.${stage}`, { cat: catName(ctx.state) });
          changeHeroine(ctx, "mood", 1, "cat");
        } else if (c.giftAt !== undefined && day >= c.giftAt) {
          c.giftAt = day + ctx.rng.int(K.giftEvery[0], K.giftEvery[1]);
          if (ctx.rng.chance(K.giftMoney)) {
            const money = ctx.rng.int(K.money[0], K.money[1]);
            addMoney(ctx, money, "cat");
            ctx.log("log.cat.gift.money", { cat: catName(ctx.state), money });
          } else ctx.log(`log.cat.gift.${ctx.rng.int(1, 5)}`, { cat: catName(ctx.state) });
        }
      } else if (e.payload!.phase === "shift" && b.cat?.came !== undefined) {
        // [24.12] some time in the evening, with people in the room (his lines have guests in them: not at the minute the doors open)
        b.cat.sayAt = ctx.rng.chance(K.shiftChance) ? ctx.rng.int(3, 40) : undefined;
      }
    },
    -62,
  );
  api.events.on("shift:tick", (ctx, e) => {
    const b = bs(ctx.state);
    const c = b.cat;
    if (!c || c.sayAt === undefined || (e.payload!.tick as number) < c.sayAt || !inCafe(ctx.state) || (b.shift?.visits.length ?? 0) === 0) return;
    c.sayAt = undefined;
    // (the same place twice running is no news)
    let n = ctx.rng.int(1, 6);
    if (n === c.place) n = (n % 6) + 1;
    c.place = n;
    ctx.log(`log.cat.shift.${n}`, { cat: catName(ctx.state) });
  });
  api.actions.register({
    id: CAT,
    labelKey: "action.cat",
    describe: (a): { key: string; params: Record<string, string | number> } => (a.payload!.do === "bowl" ? { key: "action.cat.bowl", params: { cost: K.bowl } } : a.payload!.do === "basket" ? { key: "action.cat.basket", params: { cost: K.basket } } : { key: "action.cat.name", params: { cat: `cat.name.${a.payload!.name}` } }),
    enumerate(state) {
      const b = bs(state);
      const c = b.cat;
      if (!c || state.time.phase !== "prep" || !state.where[HUSBAND]?.startsWith("cafe.") || b.day?.busy || b.husband.tied) return [];
      if (c.bowl === undefined) return b.money >= K.bowl ? [{ type: CAT, payload: { do: "bowl" } }] : [];
      if (c.came !== undefined && !c.name) return K.names.map((name) => ({ type: CAT, payload: { do: "name", name } }));
      if (c.came !== undefined && !c.basket && b.money >= K.basket) return [{ type: CAT, payload: { do: "basket" } }];
      return [];
    },
    apply(ctx, a) {
      const c = bs(ctx.state).cat!;
      if (a.payload!.do === "bowl") {
        addMoney(ctx, -K.bowl, "cat");
        c.bowl = ctx.state.time.day;
        return void ctx.log("log.cat.bowl");
      }
      if (a.payload!.do === "basket") {
        addMoney(ctx, -K.basket, "cat");
        c.basket = true;
        ctx.log("log.cat.basket", { cat: catName(ctx.state) });
        if (!inTown(ctx.state.where[WIFE])) {
          ctx.log("log.cat.basket.her", { cat: catName(ctx.state) });
          changeHeroine(ctx, "mood", 2, "cat");
        }
        return;
      }
      c.name = a.payload!.name as string;
      ctx.log("log.cat.named", { cat: catName(ctx.state) });
    },
  });
}
