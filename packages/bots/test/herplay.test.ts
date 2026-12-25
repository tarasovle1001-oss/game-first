import { describe, expect, it } from "vitest";
import { baseMod, bs, content, isDayOff, isPlayKind, SET_KINKS, TOGETHER, USE_ITEM } from "@tc/base";
import { CORE_ADVANCE, CORE_MOVE, createEngine } from "@tc/core";
import type { Action, GameState } from "@tc/core";

// [12.12] The new week (earlier hours, the long evening, Sunday off), her games with him and the things from the shops (play.yaml).
const engine = createEngine([baseMod]);
const P = content.play;
const has = (s: GameState, type: string, where?: (p: Record<string, unknown>) => boolean) => engine.listActions(s).some((a) => a.type === type && (!where || where(a.payload ?? {})));
const pick = (s: GameState, type: string, where?: (p: Record<string, unknown>) => boolean): Action => engine.listActions(s).find((a) => a.type === type && (!where || where(a.payload ?? {})))!;
/** Straight to the first night: "next" through the afternoon, the evening an hour at a time, the doors locked at closing. */
const toNight = (seed: number, setup?: Parameters<typeof engine.init>[1]) => {
  let s = engine.init(seed, setup);
  for (let i = 0; i < 400 && s.time.phase !== "night"; i++) {
    const acts = engine.listActions(s);
    s = engine.dispatch(s, acts.find((a) => a.type === CORE_ADVANCE) ?? acts.find((a) => a.type === "base/wait" && a.payload?.minutes === 60) ?? acts[0]!);
  }
  return s;
};
const wait = (s: GameState, minutes: number) => engine.dispatch(s, { type: "base/night-wait", payload: { minutes } });
/** A night with nothing in the way of her games: she has the say, nothing else is on her mind. */
const hers = (seed: number, power: number, more?: (b: ReturnType<typeof bs>) => void) => {
  const s = structuredClone(toNight(seed, { base: { preset: "curious", mode: "open" } }));
  const b = bs(s);
  b.power = power;
  b.night = { scene: "night_awake", asked: false, sex: null, play: { at: 1 } };
  b.approach = null;
  b.complaint = undefined as never;
  more?.(b);
  return s;
};

describe("the week (12.12)", () => {
  it("opens at three, closes at eleven, and the evening after it is long", () => {
    expect(content.balance.shift.opensAt).toBe(15);
    expect(content.balance.shift.opensAt + content.balance.shift.hours).toBe(23);
    const s = toNight(3);
    expect(s.time.minute).toBeGreaterThanOrEqual(23 * 60);
    expect(content.day.rhythm.herBedtime).toBeGreaterThanOrEqual(150);
  });
  it("Sunday is the day off: no shift, the day runs to the evening at home", () => {
    let s = engine.init(3);
    for (let i = 0; i < 4000 && s.time.day < 7; i++) {
      const acts = engine.listActions(s);
      s = engine.dispatch(s, acts.find((a) => a.type === CORE_ADVANCE) ?? acts.find((a) => a.type === "base/wait" && a.payload?.minutes === 60) ?? acts[0]!);
    }
    expect(s.time.day).toBe(7);
    expect(isDayOff(s)).toBe(true);
    expect(s.time.phase).toBe("prep");
    expect(bs(s).day!.left).toBe((content.day.world.dayOff.until - content.day.rhythm.wake[0]!) * 60);
    expect(has(s, "base/open-early")).toBe(false);
    // the whole day by the hour: it ends in the night, never in a shift
    const phases = new Set<string>();
    for (let i = 0; i < 40 && s.time.phase === "prep"; i++) {
      s = engine.dispatch(s, pick(s, "base/prep-wait", (p) => p.minutes === 60) ?? pick(s, "base/prep-wait"));
      phases.add(s.time.phase);
    }
    expect([...phases].sort()).toEqual(["night", "prep"]);
    expect(s.time.minute).toBe(content.day.world.dayOff.until * 60);
    expect(bs(s).shift).toBeNull();
    expect(s.log.some((e) => e.key === "log.dayoff.evening")).toBe(true);
    expect(engine.checkInvariants(s)).toEqual([]);
    // and "next" from the morning does the same
    let t = engine.init(3);
    for (let i = 0; i < 4000 && t.time.day < 7; i++) {
      const acts = engine.listActions(t);
      t = engine.dispatch(t, acts.find((a) => a.type === CORE_ADVANCE) ?? acts.find((a) => a.type === "base/wait" && a.payload?.minutes === 60) ?? acts[0]!);
    }
    t = engine.dispatch(t, { type: CORE_ADVANCE });
    expect(t.time.phase).toBe("night");
    expect(t.time.minute).toBe(content.day.world.dayOff.until * 60);
    // the next morning is an ordinary Monday
    t = engine.dispatch(t, pick(t, "base/sleep", (p) => p.until === content.day.rhythm.wake[1]));
    expect(t.time.day).toBe(8);
    expect(isDayOff(t)).toBe(false);
    expect(engine.checkInvariants(t)).toEqual([]);
  });
});

describe("her games with him (12.12)", () => {
  it("with power over him she starts a game some evenings: four beats, then what it comes to", () => {
    let started = 0;
    for (let seed = 1; seed <= 12 && started < 2; seed++) {
      let s = hers(seed, 70);
      const power = bs(s).power;
      s = wait(s, 5);
      const kind = bs(s).night?.her?.kind;
      if (!kind) continue;
      started++;
      expect(isPlayKind(kind)).toBe(true);
      expect(P.kinds.find((k) => k.id === kind)!.when).not.toBe("sleep");
      expect(bs(s).night!.scene).toBe(kind);
      expect(has(s, "base/sleep")).toBe(false); // not in the middle of it
      for (let i = 0; i < 6 && bs(s).night?.her; i++) s = wait(s, 5);
      expect(bs(s).night!.her).toBeUndefined();
      for (const beat of ["start", "b1", "b2", "end"]) expect(s.log.some((e) => e.key === `log.lead.${kind}.${beat}`)).toBe(true);
      expect(bs(s).power).toBeGreaterThan(power);
      expect(engine.checkInvariants(s)).toEqual([]);
    }
    expect(started).toBeGreaterThan(0);
  });
  it("without the say for it, or with the switches off, she does not", () => {
    for (let seed = 1; seed <= 12; seed++) { // (5: below the first rung of the ladder - oil_her at 8, play.yaml 24.12)
      expect(bs(wait(hers(seed, 5), 5)).night?.her).toBeUndefined();
      let s = engine.dispatch(hers(seed, 70), { type: SET_KINKS, payload: { off: ["sph", "one_stroke", "own_cum", "bondage", "phone_ignore", "house_serve", "oil_bath", "rewards", "cafe_play", "hypno"] } });
      s = wait(s, 5);
      expect(bs(s).night?.her).toBeUndefined();
      s = wait(engine.dispatch(hers(seed, 70), { type: SET_KINKS, payload: { off: ["her_lead"] } }), 5);
      expect(bs(s).night?.her).toBeUndefined();
    }
  });
  it("[13.12] on her phone while he is under her or in her: a line for what is on the screen; before any guest it is only a thought", () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 16; seed++) {
      let s = engine.dispatch(hers(seed, 70), { type: SET_KINKS, payload: { off: ["sph", "one_stroke", "own_cum", "bondage", "house_serve", "oil_bath", "rewards", "cafe_play", "hypno"] } });
      const came = bs(s).heroine.orgasms;
      s = wait(s, 5);
      const kind = bs(s).night?.her?.kind;
      if (!kind) continue;
      seen.add(kind);
      expect(["phone_ride", "phone_under"]).toContain(kind);
      const line = s.log.filter((e) => /^(thought\.phone\.|log\.phone\.aloud\.)/.test(e.key));
      expect(line.length).toBe(1);
      if (!Object.values(bs(s).patrons).some((p) => p.memory.tier >= P.phone.tier)) expect(line[0]!.key.startsWith("thought.phone.plain.")).toBe(true);
      for (let i = 0; i < 6 && bs(s).night?.her; i++) s = wait(s, 5);
      if (kind === "phone_under") expect(bs(s).heroine.orgasms).toBe(came + 1);
      else expect(bs(s).husband.spentDay).toBe(s.time.day);
      expect(engine.checkInvariants(s)).toEqual([]);
    }
    expect(seen.size).toBeGreaterThan(0);
  });
  it("[13.12] every game is behind a switch: with all of its directions off none is left", () => {
    const listed = new Set(content.kinks.directions.flatMap((d) => d.items.flatMap((i) => i.play ?? [])));
    // (a kind with an act goes with that act's switch; the gentle things of the night are not a kink)
    for (const k of P.kinds) if (!k.act && !k.needs.includes("loving") && k.id !== "night_sleep_grind") expect(listed.has(k.id), k.id).toBe(true);
  });
  it("[13.12] a reward: what he earned is paid on the evening she promised - he is allowed to come; what he owes her comes first", () => {
    let paid = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const earned = (owes: number) =>
        hers(seed, 70, (b) => {
          b.merit = { why: "served", day: 1 };
          b.rewardDue = 1;
          b.owes = owes;
        });
      let s = earned(0);
      expect(s.time.day).toBe(1);
      s = wait(s, 5);
      const kind = bs(s).night?.her?.kind;
      expect(kind?.startsWith("reward_")).toBe(true);
      expect(s.log.some((e) => e.key === "log.reward.why.served")).toBe(true);
      expect(bs(s).merit).toBeUndefined();
      for (let i = 0; i < 6 && bs(s).night?.her; i++) s = wait(s, 5);
      expect(bs(s).husband.spentDay).toBe(1);
      expect(bs(s).night?.scene).toBe(`${kind}_cum`); // [13.12] his finish is a frame of its own
      expect(engine.currentScene(s)?.type).toBe(`${kind}_cum`);
      expect(engine.checkInvariants(s)).toEqual([]);
      paid++;
      const owing = wait(earned(2), 5);
      expect(bs(owing).night?.her?.kind?.startsWith("reward_") ?? false).toBe(false);
      expect(bs(owing).merit).toBeDefined(); // kept until she pays
    }
    expect(paid).toBe(6);
  });
  it("[13.12] her dilator course: five evenings with the set she bought, each a size up; then it is over", () => {
    const only = { type: SET_KINKS, payload: { off: ["sph", "one_stroke", "own_cum", "bondage", "phone_ignore", "house_serve", "oil_bath", "rewards", "cafe_play", "hypno"] } };
    let done = 0;
    for (let seed = 1; seed <= 20 && done < 2; seed++) {
      let s = engine.dispatch(hers(seed, 70, (b) => void (b.items = { dilator_set: 1 })), only);
      const stretch = bs(s).husband.stretch;
      s = wait(s, 5);
      if (!bs(s).night?.her) continue;
      done++;
      expect(bs(s).night!.her!.kind).toBe("dilator_course");
      expect(s.log.find((e) => e.key === "log.lead.dilator_course.start")!.params).toEqual({ n: 1, of: P.dilators.steps });
      for (let i = 0; i < 6 && bs(s).night?.her; i++) s = wait(s, 5);
      expect(bs(s).husband.dilator).toBe(1);
      expect(bs(s).husband.stretch).toBe(Math.min(100, stretch + P.dilators.stretch));
      expect(s.log.some((e) => e.key === "log.dilator.step.1")).toBe(true);
      expect(engine.checkInvariants(s)).toEqual([]);
    }
    expect(done).toBeGreaterThan(0);
    for (let seed = 1; seed <= 12; seed++) {
      const s = wait(engine.dispatch(hers(seed, 70, (b) => { b.items = { dilator_set: 1 }; b.husband.dilator = P.dilators.steps; }), only), 5);
      expect(bs(s).night?.her).toBeUndefined();
    }
  });
  it("next to a guest she compares him aloud only when nothing is hidden", () => {
    const k = P.kinds.find((x) => x.id === "sph_compare_guest")!;
    expect(k.needs).toContain("told");
    expect(k.needs).toContain("guest");
  });
  it("while he sleeps she may use him; with her pill in his tea he never wakes, and the morning only hints", () => {
    let used = 0;
    for (let seed = 1; seed <= 20 && used < 2; seed++) {
      let s = hers(seed, 70, (b) => {
        b.night!.play = { at: 9999, rolled: true, drugged: true };
        b.heroine.frustration = 60;
      });
      s = engine.dispatch(s, pick(s, "base/sleep", (p) => p.until === content.day.rhythm.wake[0]! || p.until === content.day.rhythm.wake[1]));
      if (!s.log.some((e) => e.key.startsWith("log.sleepuse."))) continue;
      used++;
      expect(s.log.filter((e) => e.key.startsWith("log.sleepuse.")).every((e) => e.tags?.includes("unseen"))).toBe(true);
      expect(s.log.some((e) => e.key.startsWith("log.morning.hint.used.") || e.key.startsWith("log.morning.found."))).toBe(true); // (a cage, a mark or being left hard is found, not hinted at: herplay.ts OWN_HINT)
      expect(engine.checkInvariants(s)).toEqual([]);
    }
    expect(used).toBeGreaterThan(0);
  });
});

describe("the long evening and the things from the shops (12.12)", () => {
  it("tea, a series, a talk: each once an evening, each takes its time", () => {
    let s = hers(4, 0, (b) => void (b.night!.play = { at: 9999, rolled: true }));
    expect(engine.listActions(s).filter((a) => a.type === TOGETHER).map((a) => a.payload!.do)).toEqual(P.together.map((t) => t.id));
    const at = bs(s).night!.minute ?? 0;
    const mood = bs(s).heroine.mood;
    s = engine.dispatch(s, pick(s, TOGETHER, (p) => p.do === "tea"));
    expect(bs(s).night!.minute).toBe(at + P.together.find((t) => t.id === "tea")!.minutes);
    expect(bs(s).heroine.mood).toBeGreaterThan(mood);
    expect(has(s, TOGETHER, (p) => p.do === "tea")).toBe(false);
    expect(has(s, TOGETHER, (p) => p.do === "series")).toBe(true);
  });
  it("he buys the spray in town and uses it at home: that day he starts further from the end", () => {
    let s = structuredClone(engine.init(6));
    bs(s).money = 500;
    for (const to of ["town.square", "town.shops"]) s = engine.dispatch(s, { type: CORE_MOVE, actor: "husband", payload: { to } });
    const buy = pick(s, "base/buy", (p) => p.kind === "item" && p.id === "delay_spray");
    expect(buy).toBeDefined();
    expect(has(s, "base/buy", (p) => p.kind === "item" && p.id === "sleeping_pills")).toBe(false); // hers to buy, not his
    s = engine.dispatch(s, buy);
    expect(bs(s).items!.delay_spray).toBe(P.goods.find((g) => g.id === "delay_spray")!.doses);
    expect(has(s, USE_ITEM)).toBe(false); // not in the street
    for (const to of ["town.square", "cafe.hall"]) s = engine.dispatch(s, { type: CORE_MOVE, actor: "husband", payload: { to } });
    s = engine.dispatch(s, pick(s, USE_ITEM, (p) => p.id === "delay_spray"));
    expect(bs(s).husband.sprayDay).toBe(s.time.day);
    expect(bs(s).items!.delay_spray).toBe(P.goods.find((g) => g.id === "delay_spray")!.doses - 1);
    expect(has(s, USE_ITEM, (p) => p.id === "delay_spray")).toBe(false);
    expect(engine.checkInvariants(s)).toEqual([]);
  });
  it("the pump adds a little until the morning", () => {
    let s = structuredClone(engine.init(6));
    bs(s).items = { pump: 1 };
    const size = bs(s).husband.size;
    s = engine.dispatch(s, pick(s, USE_ITEM, (p) => p.id === "pump"));
    expect(bs(s).husband.size).toBe(size + P.use.pump.cm);
    for (let i = 0; i < 400 && s.time.day < 2; i++) {
      const acts = engine.listActions(s);
      s = engine.dispatch(s, acts.find((a) => a.type === CORE_ADVANCE) ?? acts.find((a) => a.type === "base/wait" && a.payload?.minutes === 60) ?? acts[0]!);
    }
    expect(bs(s).husband.size).toBe(size);
    expect(bs(s).husband.pumped).toBeUndefined();
  });
});

describe("the hole in the wall (13.12)", () => {
  it("a bold wife goes to the last cabin some evenings; with the switch off she never does", () => {
    // (13.12: one seed was too fragile - every new roll elsewhere moved the dice; now three seeds together)
    const play = (off: string[], seed = 12) => {
      let s: GameState = engine.init(seed, { base: { preset: "hungry", mode: "open", traits: { openness: 90, fidelity: 10 }, kinks: off } });
      let went = 0;
      for (let turn = 0; s.time.day <= 8 && turn < 4000; turn++) {
        const acts = engine.listActions(s);
        const hole = acts.filter((a) => a.type === "base/hole");
        s = engine.dispatch(s, hole[0] ?? acts.find((a) => a.type === "base/wait" && a.payload?.minutes === 15) ?? acts.find((a) => a.type === CORE_ADVANCE) ?? acts[0]!);
        if (bs(s).hole && s.log.at(-1)?.turn === s.turn && s.log.some((e) => e.turn === s.turn && e.key.startsWith("log.hole.goes"))) went++;
        expect(engine.checkInvariants(s)).toEqual([]);
      }
      return { s, went };
    };
    const runs = [12, 5, 8].map((seed) => play([], seed));
    expect(runs.reduce((n, r) => n + r.went, 0)).toBeGreaterThan(0);
    expect(runs.some((r) => r.s.log.some((e) => /^log\.hole\.(bj|hj|sex)\./.test(e.key)))).toBe(true);
    expect(play(["glory_hole"]).went).toBe(0);
  });
});
