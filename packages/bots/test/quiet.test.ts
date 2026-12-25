// [24.12] The quiet layer: the cellar, the dish of the day, the regulars, the cat. None of it is needed to play; all of it must work.
import { describe, expect, it } from "vitest";
import { baseMod, bs, CAT, CELLAR_ADD, CELLAR_JAR, CELLAR_OPEN, content, DISH, jarNow, recipeOf } from "@tc/base";
import { CORE_ADVANCE, createEngine } from "@tc/core";
import type { GameState } from "@tc/core";
import { lovingStrategy } from "@tc/bots";

const engine = createEngine([baseMod]);
const toDay = (s: GameState, day: number, seed = 3): GameState => {
  let st = s;
  let x = seed;
  const roll = () => ((x = (x * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  for (let i = 0; i < 6000 && !(st.time.day >= day && st.time.phase === "prep"); i++) st = engine.dispatch(st, lovingStrategy(engine.listActions(st), st, roll) ?? { type: CORE_ADVANCE });
  return st;
};
const of = (s: GameState, type: string) => engine.listActions(s).filter((a) => a.type === type);

describe("the cellar", () => {
  it("a jar is at its best on its day, poorer early or late, and vinegar when forgotten", () => {
    const r = recipeOf("vodka", "cherry");
    expect(r.stars).toBe(4);
    const at = (age: number) => jarNow({ base: "vodka", add: "cherry", day: 10 }, 10 + age);
    expect(at(r.days)).toMatchObject({ stars: 4, note: "right" });
    expect(at(r.days - 1).stars).toBe(4);
    expect(at(1).note).toBe("young");
    expect(at(1).stars).toBeLessThan(4);
    expect(at(r.days + 4).note).toBe("old");
    expect(at(r.days + content.cellar.spoilAfter + 1)).toMatchObject({ stars: 1, note: "spoiled" });
    // oak: a star more, twice as long
    expect(jarNow({ base: "vodka", add: "cherry", day: 0, barrel: true }, r.days * content.cellar.barrel.slow).stars).toBe(5);
    // a pairing nobody praised is the same poor thing every time
    expect(recipeOf("wine", "horseradish")).toEqual(recipeOf("wine", "horseradish"));
    expect(recipeOf("wine", "horseradish").stars).toBeLessThanOrEqual(2);
  });
  it("found on the third morning; a jar is filled, waits, is opened, and its bottles are sold over the bar", () => {
    let s = toDay(engine.init(5, { base: { preset: "curious" } as never }), content.cellar.fromDay);
    expect(bs(s).cellar).toBeDefined();
    s = structuredClone(s);
    bs(s).money = 500;
    s.where.husband = "cafe.hall";
    bs(s).day!.busy = undefined;
    s = engine.dispatch(s, of(s, CELLAR_JAR).find((a) => a.payload!.base === "vodka")!);
    expect(of(s, CELLAR_JAR)).toEqual([]); // the base is in his hands: now what goes into it
    s = engine.dispatch(s, of(s, CELLAR_ADD).find((a) => a.payload!.add === "horseradish")!);
    expect(bs(s).cellar!.jars).toHaveLength(1);
    expect(bs(s).money).toBe(500 - 35);
    s = toDay(s, s.time.day + 5);
    s = structuredClone(s);
    s.where.husband = "cafe.hall";
    bs(s).day!.busy = undefined;
    s = engine.dispatch(s, of(s, CELLAR_OPEN)[0]!);
    expect(bs(s).cellar!.stock["vodka+horseradish"]).toEqual({ n: content.cellar.bottles, stars: 4 });
    expect(bs(s).cellar!.book["vodka+horseradish"]!.stars).toBe(4);
    const before = bs(s).cellar!.stock["vodka+horseradish"]!.n;
    s = toDay(s, s.time.day + 1);
    expect(bs(s).cellar!.stock["vodka+horseradish"]?.n ?? 0).toBeLessThan(before);
    expect(engine.checkInvariants(s)).toEqual([]);
  });
});

describe("the dish of the day and the cat", () => {
  it("a dish is chalked up once a day, counts towards its level, and brings a few more people in", () => {
    let s = toDay(engine.init(7, { base: { preset: "ordinary" } as never }), 3);
    s = structuredClone(s);
    bs(s).money = 300;
    s.where.husband = "cafe.hall";
    bs(s).day!.busy = undefined;
    const flow = bs(s).day!.arrivals;
    const cook = of(s, DISH)[0]!;
    s = engine.dispatch(s, cook);
    expect(bs(s).day!.arrivals).toBeGreaterThan(flow);
    expect(bs(s).dishes!.known[cook.payload!.id as string]).toBe(1);
    expect(of(s, DISH)).toEqual([]);
  });
  it("a bowl by the back door brings the cat in; then he can be given a name", () => {
    let s = toDay(engine.init(9, { base: { preset: "ordinary" } as never }), content.regulars.cat.fromDay);
    expect(bs(s).cat).toBeDefined();
    s = structuredClone(s);
    bs(s).money = 100;
    s.where.husband = "cafe.hall";
    bs(s).day!.busy = undefined;
    s = engine.dispatch(s, of(s, CAT)[0]!);
    s = toDay(s, s.time.day + content.regulars.cat.comesAfter);
    expect(bs(s).cat!.came).toBeDefined();
    s = structuredClone(s);
    s.where.husband = "cafe.hall";
    bs(s).day!.busy = undefined;
    const names = of(s, CAT);
    expect(names).toHaveLength(content.regulars.cat.names.length);
    s = engine.dispatch(s, names[0]!);
    expect(bs(s).cat!.name).toBe(names[0]!.payload!.name);
  });
  it("the regulars' stories are told a step at a time and every line of every story exists", () => {
    const ru = content.locales.ru!;
    for (const st of content.regulars.stories) {
      for (let i = 1; i <= st.steps; i++) expect(ru[`log.regular.${st.id}.${i}`], `${st.id}.${i}`).toBeDefined();
      if (st.ask) for (const say of ["a", "b"]) {
        expect(ru[`action.regular.${st.id}.${say}`]).toBeDefined();
        expect(ru[`log.regular.${st.id}.answer.${say}`]).toBeDefined();
      }
      expect(ru[`regular.${st.id}.name`]).toBeDefined();
    }
    const s = toDay(engine.init(4, { base: { preset: "curious" } as never }), 16);
    expect(Object.values(bs(s).regulars?.stories ?? {}).reduce((n, x) => n + x.step, 0)).toBeGreaterThan(1);
  });
});

describe("more to spend on (25.12)", () => {
  it("a dish he cooks well can be made from market produce: dearer, two pots toward the next level", () => {
    let s = toDay(engine.init(63, { base: { preset: "ordinary", mode: "hidden" } as never }), 3);
    s = structuredClone(s);
    const b0 = bs(s);
    b0.money = 500;
    b0.dishes!.known.soup = content.dishes.levels[1]!; // level 2
    const fine = of(s, DISH).find((a) => a.payload?.fine && a.payload.id === "soup");
    expect(fine).toBeTruthy();
    expect(of(s, DISH).some((a) => a.payload?.fine && a.payload.id === "salad")).toBe(false); // not for a dish he hardly knows
    s = engine.dispatch(s, fine!);
    expect(bs(s).money).toBe(500 - content.dishes.fine.cost);
    expect(bs(s).dishes!.known.soup).toBe(content.dishes.levels[1]! + content.dishes.fine.cooks);
    expect(s.log.some((e) => e.key.startsWith("log.dish.fine"))).toBe(true);
    expect(engine.checkInvariants(s)).toEqual([]);
  });
  it("the cat gets a basket once he lives in the kitchen", () => {
    let s = toDay(engine.init(63, { base: { preset: "ordinary", mode: "hidden" } as never }), 6);
    s = structuredClone(s);
    const b = bs(s);
    b.money = 500;
    b.cat = { seen: 5, bowl: 5, came: 6, name: content.regulars.cat.names[0]! };
    const basket = of(s, CAT).find((a) => a.payload?.do === "basket");
    expect(basket).toBeTruthy();
    s = engine.dispatch(s, basket!);
    expect(bs(s).money).toBe(500 - content.regulars.cat.basket);
    expect(of(s, CAT).some((a) => a.payload?.do === "basket")).toBe(false);
  });
});
