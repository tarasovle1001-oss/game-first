// [24.12 Alexey: "something in the game that is not 18+: incremental, a hobby, a craft - fun, and never something one has to do"]
// The cellar under the kitchen. He fills a jar - a base and something to steep in it - and it ripens by itself; opened at the right
// age it is as good as that pairing can be, and the bottles go to the bar. What it gives is small on purpose (a few coins an
// evening, a line from a guest, her opinion): the game plays the same without it. Tuning: content/cellar.yaml.
import type { GameState, ModApi } from "@tc/core";
import { content } from "../content";
import { bs, clamp, HUSBAND, WIFE } from "../state";
import { addMoney, addReputation } from "./economy";
import { changeHeroine } from "./heroine";
import { inTown } from "./places";

const C = content.cellar;
export const CELLAR_JAR = "base/cellar-jar";
export const CELLAR_ADD = "base/cellar-add";
export const CELLAR_OPEN = "base/cellar-open";
export const CELLAR_BUY = "base/cellar-buy";
export const CELLAR_SIGN = "base/cellar-sign";

type Jar = { base: string; add: string; day: number; barrel?: boolean };
const keyOf = (base: string, add: string) => `${base}+${add}`;
const names = (base: string, add: string) => ({ base: `cellar.base.${base}`, on: `cellar.on.${add}` });

/** What a pairing can be at its best, and on which day: the ones in the list, or - for a pairing nobody praised - a poor mark that is always the same for it. */
export const recipeOf = (base: string, add: string): { stars: number; days: number } => {
  const known = C.recipes.find((r) => r.base === base && r.add === add);
  if (known) return known;
  let h = 7;
  for (const ch of keyOf(base, add)) h = (h * 31 + ch.charCodeAt(0)) % 9973;
  const [s0, s1] = C.plain.stars;
  const [d0, d1] = C.plain.days;
  return { stars: s0 + (h % (s1 - s0 + 1)), days: d0 + ((h >> 3) % (d1 - d0 + 1)) };
};

/** A jar opened today: its mark, and whether it was too early, right, or too late. */
export const jarNow = (jar: Jar, today: number): { stars: number; note: "young" | "right" | "old" | "spoiled"; age: number } => {
  const r = recipeOf(jar.base, jar.add);
  const age = today - jar.day;
  const ripe = jar.barrel ? age / C.barrel.slow : age; // oak takes its time
  const off = ripe - r.days;
  if (off > C.spoilAfter) return { stars: 1, note: "spoiled", age };
  const lost = Math.max(0, Math.ceil((Math.abs(off) - C.window) / C.perMiss));
  const stars = clamp(r.stars - lost + (jar.barrel && lost === 0 ? C.barrel.stars : 0), 1, 5);
  return { stars, note: off < -C.window ? "young" : off > C.window ? "old" : "right", age };
};

const room = (state: GameState) => {
  const c = bs(state).cellar!;
  return c.shelves + (c.barrel ? 1 : 0) - c.jars.length;
};
/** He can go down there now: before opening, in the house, with his hands free. */
const canGo = (state: GameState) => {
  const b = bs(state);
  return !!b.cellar && state.time.phase === "prep" && !!state.where[HUSBAND]?.startsWith("cafe.") && !b.day?.busy && !b.night?.sex && !b.husband.tied && !b.caught && !b.encounter;
};
const bottlesLeft = (state: GameState) => Object.values(bs(state).cellar?.stock ?? {}).reduce((s, x) => s + x.n, 0);

export function registerCellar(api: ModApi) {
  // the morning he finds the shelves
  api.events.on(
    "phase:enter",
    (ctx, e) => {
      const b = bs(ctx.state);
      if (e.payload!.phase !== "prep" || b.cellar || ctx.state.time.day < C.fromDay) return;
      b.cellar = { shelves: C.shelves.start, bases: C.bases.filter((x) => !x.unlock).map((x) => x.id), jars: [], stock: {}, book: {} };
      ctx.log("log.cellar.found");
    },
    -60,
  );

  // --- a jar: the base first, then what goes into it ---
  api.actions.register({
    id: CELLAR_JAR,
    labelKey: "action.cellar.jar",
    describe: (a) => ({ key: "action.cellar.jar.base", params: { base: `cellar.base.${a.payload!.base}`, cost: a.payload!.cost as number } }),
    enumerate(state) {
      const c = bs(state).cellar;
      if (!canGo(state) || !c || c.pick || room(state) <= 0) return [];
      return C.bases.filter((x) => c.bases.includes(x.id) && bs(state).money >= x.cost).map((x) => ({ type: CELLAR_JAR, payload: { base: x.id, cost: x.cost } }));
    },
    apply(ctx, a) {
      bs(ctx.state).cellar!.pick = a.payload!.base as string;
    },
  });
  api.actions.register({
    id: CELLAR_ADD,
    labelKey: "action.cellar.add",
    describe: (a) => (a.payload!.cancel ? { key: "action.cellar.add.cancel" } : { key: "action.cellar.add.item", params: { on: `cellar.on.${a.payload!.add}`, cost: a.payload!.cost as number } }),
    enumerate(state) {
      const b = bs(state);
      const c = b.cellar;
      if (!c?.pick || !canGo(state)) return [];
      const base = C.bases.find((x) => x.id === c.pick)!;
      return [...C.adds.filter((x) => b.money >= base.cost + x.cost).map((x) => ({ type: CELLAR_ADD, payload: { add: x.id, cost: base.cost + x.cost } as Record<string, string | number> })), { type: CELLAR_ADD, payload: { cancel: 1 } }];
    },
    apply(ctx, a) {
      const b = bs(ctx.state);
      const c = b.cellar!;
      const base = c.pick!;
      c.pick = undefined;
      if (a.payload!.cancel) return;
      const add = a.payload!.add as string;
      addMoney(ctx, -(a.payload!.cost as number), "cellar");
      // the oak first, when it stands empty
      const barrel = !!c.barrel && !c.jars.some((j) => j.barrel);
      c.jars.push({ base, add, day: ctx.state.time.day, ...(barrel ? { barrel: true } : {}) });
      ctx.log(barrel ? "log.cellar.jar.barrel" : "log.cellar.jar", names(base, add));
    },
  });
  // a pick does not outlive the afternoon
  api.events.on("phase:exit", (ctx) => void (bs(ctx.state).cellar && (bs(ctx.state).cellar!.pick = undefined)));

  // --- opening one: what it turned out to be ---
  api.actions.register({
    id: CELLAR_OPEN,
    labelKey: "action.cellar.open",
    describe: (a) => ({ key: "action.cellar.open.jar", params: { ...names(a.payload!.base as string, a.payload!.add as string), age: a.payload!.age as number } }),
    enumerate(state) {
      const c = bs(state).cellar;
      if (!canGo(state) || !c || c.pick) return [];
      return c.jars.map((j, i) => ({ i, j, age: state.time.day - j.day })).filter((x) => x.age >= 1).map(({ i, j, age }) => ({ type: CELLAR_OPEN, payload: { i, base: j.base, add: j.add, age } }));
    },
    accepts: (state, a) => canGo(state) && !!bs(state).cellar?.jars[a.payload?.i as number],
    apply(ctx, a) {
      const b = bs(ctx.state);
      const c = b.cellar!;
      const jar = c.jars[a.payload!.i as number]!;
      c.jars.splice(a.payload!.i as number, 1);
      const { stars, note, age } = jarNow(jar, ctx.state.time.day);
      const key = keyOf(jar.base, jar.add);
      const had = c.stock[key];
      // the same thing from two jars stands on the shelf as one; the mark is that of the larger part
      c.stock[key] = { n: (had?.n ?? 0) + C.bottles, stars: had && had.n > C.bottles ? had.stars : stars };
      const best = c.book[key];
      if (!best || !best.stars || stars > best.stars) c.book[key] = { ...(best?.hint ? { hint: best.hint } : {}), stars, days: age, note };
      ctx.log(`log.cellar.open.${note}`, { ...names(jar.base, jar.add), stars, n: C.bottles, age });
      // she has an opinion, if she is in the house
      // (about something new to her - a pairing she has not tasted, or one that came out better than ever; otherwise only now and then)
      const news = !best?.stars || stars > best.stars;
      if (c.herDay !== ctx.state.time.day && (news || ctx.rng.chance(0.2)) && !inTown(ctx.state.where[WIFE]) && b.day?.her?.task !== "wash" && b.day?.her?.task !== "solo") {
        c.herDay = ctx.state.time.day; // (one glass a morning: three jars opened in a row are not three verdicts)
        ctx.log(`log.cellar.her.${stars <= 2 ? "low" : stars === 3 ? "mid" : stars === 4 ? "good" : "great"}`);
        if (stars >= 4) changeHeroine(ctx, "mood", C.herMood, "cellar");
      }
      ctx.emit("cellar:opened", { base: jar.base, add: jar.add, stars });
    },
  });

  // --- shelves, the oak, a new base ---
  api.actions.register({
    id: CELLAR_BUY,
    labelKey: "action.cellar.buy",
    describe: (a) => ({ key: `action.cellar.buy.${a.payload!.what}`, params: { cost: a.payload!.cost as number, n: (a.payload!.n as number) ?? 0, base: `cellar.base.${a.payload!.id ?? "vodka"}` } }),
    enumerate(state) {
      const b = bs(state);
      const c = b.cellar;
      if (!canGo(state) || !c || c.pick) return [];
      const out: { type: string; payload: Record<string, string | number> }[] = [];
      const step = C.shelves.steps.find((s) => s.n > c.shelves);
      if (step && b.money >= step.cost) out.push({ type: CELLAR_BUY, payload: { what: "shelf", n: step.n, cost: step.cost } });
      if (!c.barrel && b.money >= C.barrel.cost) out.push({ type: CELLAR_BUY, payload: { what: "barrel", cost: C.barrel.cost } });
      const next = C.bases.find((x) => !c.bases.includes(x.id));
      if (next && b.money >= (next.unlock ?? 0)) out.push({ type: CELLAR_BUY, payload: { what: "base", id: next.id, cost: next.unlock ?? 0 } });
      return out;
    },
    apply(ctx, a) {
      const c = bs(ctx.state).cellar!;
      const { what, cost } = a.payload as { what: string; cost: number };
      addMoney(ctx, -cost, "cellar");
      if (what === "shelf") c.shelves = a.payload!.n as number;
      else if (what === "barrel") c.barrel = true;
      else c.bases.push(a.payload!.id as string);
      ctx.log(`log.cellar.buy.${what}`, { n: (a.payload!.n as number) ?? 0, base: `cellar.base.${a.payload!.id ?? "vodka"}` });
    },
  });

  // --- the house infusion ---
  api.actions.register({
    id: CELLAR_SIGN,
    labelKey: "action.cellar.sign",
    describe: (a) => ({ key: "action.cellar.sign.pick", params: names(a.payload!.base as string, a.payload!.add as string) }),
    enumerate(state) {
      const c = bs(state).cellar;
      if (!canGo(state) || !c || c.pick) return [];
      return Object.entries(c.stock)
        .filter(([k, x]) => x.n > 0 && x.stars >= C.signature.stars && k !== c.signature)
        .map(([k]) => ({ type: CELLAR_SIGN, payload: { base: k.split("+")[0]!, add: k.split("+")[1]! } }));
    },
    apply(ctx, a) {
      const { base, add } = a.payload as { base: string; add: string };
      bs(ctx.state).cellar!.signature = keyOf(base, add);
      ctx.log("log.cellar.sign", names(base, add));
    },
  });

  // --- the evening: one remark from a guest, and what went over the bar ---
  api.events.on("phase:enter", (ctx, e) => {
    const c = bs(ctx.state).cellar;
    if (e.payload!.phase === "shift" && c) c.sayAt = ctx.rng.int(6, 40);
  });
  api.events.on("shift:tick", (ctx, e) => {
    const b = bs(ctx.state);
    const c = b.cellar;
    if (!c || c.sayAt === undefined || (e.payload!.tick as number) < c.sayAt) return;
    if (!ctx.state.where[HUSBAND]?.startsWith("cafe.") || b.encounter || b.caught) return; // (a quieter minute will come)
    const guests = (b.shift?.visits ?? []).filter((v) => !v.away && !v.busy && b.patrons[v.patron]);
    if (guests.length === 0) return;
    c.sayAt = undefined;
    const p = b.patrons[ctx.rng.pick(guests).patron]!;
    const name = `@name:${p.name}`;
    const poured = Object.entries(c.stock).filter(([, x]) => x.n > 0 && x.stars >= 3);
    if (poured.length > 0 && ctx.rng.chance(C.guestChance)) {
      const [k] = ctx.rng.pick(poured);
      return void ctx.log(`log.cellar.guest.${ctx.rng.int(1, 4)}`, { name, ...names(k.split("+")[0]!, k.split("+")[1]!) });
    }
    // somebody remembers how it was made at home: a pairing worth trying that is not in the book yet
    const unknown = C.recipes.filter((r) => r.stars >= 4 && !c.book[keyOf(r.base, r.add)]);
    if (unknown.length > 0 && ctx.rng.chance(C.hintChance)) {
      const r = ctx.rng.pick(unknown);
      c.book[keyOf(r.base, r.add)] = { hint: r.days };
      ctx.log(`log.cellar.hint.${ctx.rng.int(1, 2)}`, { name, ...names(r.base, r.add), days: r.days });
    }
  });
  api.events.on("shift:end", (ctx, e) => {
    const b = bs(ctx.state);
    const c = b.cellar;
    if (!c) return;
    c.sayAt = undefined;
    let want = Math.floor(((e.payload!.served as number) ?? 0) * C.demand);
    let sold = 0;
    let money = 0;
    for (const [k, x] of Object.entries(c.stock).sort((p, q) => q[1].stars - p[1].stars || p[0].localeCompare(q[0]))) {
      const n = Math.min(want, x.n);
      if (n <= 0) continue;
      x.n -= n;
      want -= n;
      sold += n;
      money += n * C.price[x.stars]!;
      if (x.n === 0) delete c.stock[k];
    }
    if (c.signature && c.stock[c.signature]) addReputation(ctx, C.signature.reputation);
    if (sold === 0) return;
    b.today.income += money;
    addMoney(ctx, money, "cellar");
    ctx.log(bottlesLeft(ctx.state) === 0 ? "log.cellar.sold.out" : "log.cellar.sold", { n: sold, money });
  });
}
