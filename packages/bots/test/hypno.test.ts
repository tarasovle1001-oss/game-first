import { describe, expect, it } from "vitest";
import { baseMod, bs, content, SET_KINKS } from "@tc/base";
import { CORE_ADVANCE, createEngine } from "@tc/core";
import type { GameState } from "@tc/core";

// [13.12] build 92: hypnosis - the book, the pendulum (one deeper each time), what a word or a snap does (play.yaml hypno)
const engine = createEngine([baseMod]);
const P = content.play;
const toNight = (seed: number) => {
  let s = engine.init(seed, { base: { preset: "curious", mode: "open" } });
  for (let i = 0; i < 400 && s.time.phase !== "night"; i++) {
    const acts = engine.listActions(s);
    s = engine.dispatch(s, acts.find((a) => a.type === CORE_ADVANCE) ?? acts.find((a) => a.type === "base/wait" && a.payload?.minutes === 60) ?? acts[0]!);
  }
  return s;
};
const wait = (s: GameState, minutes: number) => engine.dispatch(s, { type: "base/night-wait", payload: { minutes } });
/** A night with only the hypnosis games on, she with the book and the say for them, he `trance` deep. */
const night = (seed: number, trance: number) => {
  const s = structuredClone(toNight(seed));
  const b = bs(s);
  b.power = 70;
  b.items = { hypno_book: 1 };
  b.husband.trance = trance;
  b.night = { scene: "night_awake", asked: false, sex: null, play: { at: 1 } };
  b.approach = null;
  b.complaint = undefined as never;
  // every other game off, but not "her lead" itself (it is in the femdom direction and every game of hers needs it)
  const others = content.kinks.directions.filter((d) => d.id !== "hypno").flatMap((d) => d.items.map((i) => i.id)).filter((id) => id !== "her_lead");
  return engine.dispatch(s, { type: SET_KINKS, payload: { off: others } });
};

describe("hypnosis (13.12)", () => {
  it("the first sessions are the pendulum, each one deeper; the rest waits for a depth", () => {
    let played = 0;
    for (let seed = 1; seed <= 8; seed++) {
      let s = wait(night(seed, 0), 5);
      const kind = bs(s).night?.her?.kind;
      if (!kind) continue;
      expect(kind).toBe("hypno_pendulum");
      for (let i = 0; i < 6 && bs(s).night?.her; i++) s = wait(s, 5);
      expect(bs(s).husband.trance).toBe(1);
      expect(s.log.some((e) => e.key === "log.hypno.depth.1")).toBe(true);
      expect(engine.checkInvariants(s)).toEqual([]);
      played++;
    }
    expect(played).toBeGreaterThan(0);
  });
  it("deep enough: a word, a snap, the trance; never deeper than the most", () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 24; seed++) {
      let s = wait(night(seed, P.hypno.max), 5);
      const kind = bs(s).night?.her?.kind;
      if (!kind) continue;
      seen.add(kind);
      for (let i = 0; i < 6 && bs(s).night?.her; i++) s = wait(s, 5);
      expect(bs(s).husband.trance).toBeLessThanOrEqual(P.hypno.max);
      expect(engine.checkInvariants(s)).toEqual([]);
    }
    expect([...seen].some((k) => k !== "hypno_pendulum")).toBe(true);
  });
  it("with the switch off nothing of it, and she does not buy the book", () => {
    for (let seed = 1; seed <= 6; seed++) {
      const s = engine.dispatch(night(seed, 3), { type: SET_KINKS, payload: { off: content.kinks.directions.map((d) => d.id) } });
      expect(bs(wait(s, 5)).night?.her).toBeUndefined();
    }
  });
});
