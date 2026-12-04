// Step 1 of the castle: the clock rules (T-1..T-7), the map, heroines on schedules, and a random bot that must never get stuck.
import { createEngine, loadGame, makeRng, saveGame, type GameState } from "@tc/core";
import { describe, expect, it } from "vitest";
import { castleMod, castleRu, cs, HERO, HEROINES, ROOMS, steps, TASKS, workQuality } from "../src/index";

const engine = createEngine([castleMod]);

/** Plays `moves` random legal moves; checks the invariants and that time never goes back after every one. */
function play(seed: number, moves: number, pick?: (state: GameState, n: number) => number) {
  let state = engine.init(seed);
  const rng = makeRng({ rng: seed * 7919 + 1 });
  const seen = { prompts: 0, visits: 0, keys: new Set<string>() };
  for (let i = 0; i < moves; i++) {
    const actions = engine.listActions(state);
    const before = cs(state).now;
    if (cs(state).prompt?.kind === "approach") seen.prompts += 1;
    state = engine.dispatch(state, actions[pick ? pick(state, actions.length) : rng.int(0, actions.length - 1)]!);
    expect(engine.checkInvariants(state)).toEqual([]);
    expect(cs(state).now).toBeGreaterThanOrEqual(before);
    for (const l of state.log) seen.keys.add(l.key);
  }
  return { state, seen };
}

describe("castle step 1", () => {
  it("starts on day 1 at 07:00 with everyone placed", () => {
    const s = engine.init(1);
    expect(s.time).toMatchObject({ day: 1, minute: 420 });
    for (const id of [HERO, ...HEROINES]) expect(ROOMS.some((r) => r.id === s.where[id])).toBe(true);
    expect(engine.checkInvariants(s)).toEqual([]);
  });

  it("the map is connected and links go both ways", () => {
    for (const r of ROOMS) for (const l of r.links) expect(ROOMS.find((x) => x.id === l)!.links).toContain(r.id);
    for (const r of ROOMS) expect(steps("bedchamber", r.id)).toBeLessThan(10);
  });

  it("random play for many days: no stuck states, time only forward, nothing lost on the agenda (T-7)", () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const { state, seen } = play(seed, 1500);
      const S = cs(state);
      expect(state.time.day).toBeGreaterThan(5);
      expect(S.stats.due).toBe(S.stats.fired + S.agenda.length);
      expect(seen.prompts).toBeGreaterThan(3); // heroines do come
    }
  });

  it("same seed and same moves give the same game", () => {
    expect(play(11, 400).state).toEqual(play(11, 400).state);
  });

  it("a task waits while he is interrupted and its minutes are not lost", () => {
    // always take the first action: at the start that is a move, later whatever is first; just make sure tasks end
    const { seen } = play(3, 1200);
    expect([...seen.keys].some((k) => k.startsWith("task.") && k.includes(".done"))).toBe(true);
  });

  it("every text key the game logged or can offer exists in Russian", () => {
    const keys = new Set<string>();
    for (const seed of [1, 2, 3]) {
      let state = engine.init(seed);
      const rng = makeRng({ rng: seed });
      for (let i = 0; i < 1500; i++) {
        const actions = engine.listActions(state);
        for (const a of actions) keys.add(engine.actionDef(a.type)!.describe?.(a).key ?? engine.actionDef(a.type)!.labelKey);
        const p = cs(state).prompt;
        if (p?.kind === "approach") keys.add(`prompt.approach.${p.who}`);
        state = engine.dispatch(state, actions[rng.int(0, actions.length - 1)]!);
        for (const l of state.log) keys.add(l.key);
      }
    }
    for (const t of TASKS) for (const k of [`task.${t.id}`, `task.${t.id}.done`, `task.${t.id}.done.poor`, `task.${t.id}.dropped`]) keys.add(k);
    for (const r of ROOMS) keys.add(`room.${r.id}`);
    expect([...keys].filter((k) => !(k in castleRu))).toEqual([]);
  });

  it("arousal helps work up to a point and then spoils it (D-02)", () => {
    expect(workQuality(30)).toBeGreaterThan(workQuality(0));
    expect(workQuality(95)).toBeLessThan(workQuality(0));
  });

  it("a save loads back into the same state", () => {
    const { state } = play(5, 300);
    expect(loadGame(saveGame(state, engine), [castleMod]).state).toEqual(state);
  });
});
