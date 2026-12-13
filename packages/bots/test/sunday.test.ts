import { describe, expect, it } from "vitest";
import { baseMod, bs, isDayOff } from "@tc/base";
import { CORE_ADVANCE, createEngine } from "@tc/core";
import type { GameState } from "@tc/core";

// [13.12] build 91: Sunday - a date as a rule, things that happen on it, a Sunday she spends with someone else (sunday.ts)
const engine = createEngine([baseMod]);
/** To the night before Sunday, then set her up and let Sunday morning come. */
const toSunday = (seed: number, mode: "open" | "hidden", set?: (b: ReturnType<typeof bs>) => void) => {
  let s = engine.init(seed, { base: { preset: "curious", mode } });
  for (let i = 0; i < 6000 && !(s.time.day === 6 && s.time.phase === "night"); i++) {
    const acts = engine.listActions(s);
    s = engine.dispatch(s, acts.find((a) => a.type === CORE_ADVANCE) ?? acts.find((a) => a.type === "base/wait" && a.payload?.minutes === 60) ?? acts[0]!);
  }
  s = structuredClone(s);
  set?.(bs(s));
  for (let i = 0; i < 200 && !(s.time.day === 7 && s.time.phase === "prep"); i++) {
    const acts = engine.listActions(s);
    s = engine.dispatch(s, acts.find((a) => a.type === "base/answer-her") ?? acts.find((a) => a.type === CORE_ADVANCE) ?? acts.find((a) => a.type === "base/night-wait") ?? acts[0]!);
  }
  return s;
};
const dayKeys = (s: GameState, from: number) => s.log.slice(from).map((e) => e.key);
/** The rest of Sunday: a date if `date` is given (when she is free for it), then the hours go by. */
const live = (s: GameState, date?: string) => {
  const from = s.log.length;
  for (let i = 0; i < 300 && s.time.phase === "prep"; i++) {
    const acts = engine.listActions(s);
    const d = date ? acts.find((a) => a.type === "base/day" && a.payload?.do === date) : undefined;
    s = engine.dispatch(s, d ?? acts.find((a) => a.type === "base/prep-wait" && a.payload?.minutes === 60) ?? acts.find((a) => a.type === "base/prep-wait") ?? acts.find((a) => a.type === CORE_ADVANCE)!);
    expect(engine.checkInvariants(s)).toEqual([]);
  }
  return { s, keys: dayKeys(s, from) };
};

describe("Sunday (13.12)", () => {
  it("an ordinary wife: in the morning she asks to be taken out; the dates are there only on Sunday; something may happen on one", () => {
    let events = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const s = toSunday(seed, "open");
      expect(isDayOff(s)).toBe(true);
      const morning = s.log.filter((e) => e.turn === s.turn || e.key.startsWith("log.sunday.morning")).map((e) => e.key);
      expect(morning.some((k) => k.startsWith("log.sunday.morning."))).toBe(true);
      // he walks to town for it
      let t = engine.dispatch(s, { type: "core/move", actor: "husband", payload: { to: "town.square" } } as never);
      const offered = engine.listActions(t).filter((a) => a.type === "base/day" && String(a.payload?.do).startsWith("date_"));
      if (offered.length === 0) continue; // she was not free for it (asleep, away): no matter here
      const which = String(offered[0]!.payload!.do); // whatever he can pay for (the park is free)
      const { keys } = live(t, which);
      expect(keys).toContain(`log.day.${which}`);
      if (keys.some((k) => k.startsWith("log.sunday.date."))) events++;
      expect(keys.some((k) => k.startsWith("log.sunday.wasted"))).toBe(false);
    }
    expect(events).toBeGreaterThan(0);
  });
  it("on a working day the Sunday dates are not offered", () => {
    let s = engine.init(3);
    for (let i = 0; i < 400 && !(s.time.day === 2 && s.time.phase === "prep"); i++) {
      const acts = engine.listActions(s);
      s = engine.dispatch(s, acts.find((a) => a.type === CORE_ADVANCE) ?? acts.find((a) => a.type === "base/wait" && a.payload?.minutes === 60) ?? acts[0]!);
    }
    s = engine.dispatch(s, { type: "core/move", actor: "husband", payload: { to: "town.square" } } as never);
    expect(engine.listActions(s).some((a) => a.type === "base/day" && String(a.payload?.do).startsWith("date_"))).toBe(false);
    expect(engine.listActions(s).some((a) => a.type === "base/day" && a.payload?.do === "date")).toBe(true);
  });
  it("a Sunday with no date: she says so in the evening", () => {
    const { keys } = live(toSunday(2, "open"));
    expect(keys.some((k) => k.startsWith("log.sunday.wasted"))).toBe(true);
  });
  it("far enough gone, with a lover who has her number: some Sundays she spends with him; back for dinner, it shows (hidden) or she tells (open)", () => {
    const seen = { open: 0, hidden: 0 };
    for (let seed = 1; seed <= 14; seed++) {
      for (const mode of ["open", "hidden"] as const) {
        const s = toSunday(seed, mode, (b) => {
          b.heroine.traits.openness = 90;
          b.heroine.traits.fidelity = 10;
          b.power = 60;
          const p = Object.values(b.patrons)[0]!;
          p.memory.hasNumber = true;
          p.memory.tier = 8;
          p.memory.affinity = 60;
        });
        if (bs(s).sundayOut?.day !== 7) continue;
        seen[mode]++;
        const { s: after, keys } = live(s);
        expect(bs(after).sundayOut?.back).toBe(true);
        if (mode === "open") expect(keys.some((k) => k.startsWith("log.sunday.back.open.lover"))).toBe(true);
        else {
          expect(keys.some((k) => k.startsWith("log.sunday.back.trace."))).toBe(true);
          expect(after.log.find((e) => e.key === "log.sunday.back.truth.lover")!.tags).toContain("unseen");
        }
        expect(keys.some((k) => k.startsWith("log.sunday.wasted"))).toBe(false);
        expect(after.time.phase).toBe("night"); // and no shift on Sunday
      }
    }
    expect(seen.open + seen.hidden).toBeGreaterThan(2);
    // with the switch off, never
    for (let seed = 1; seed <= 6; seed++) {
      const s = toSunday(seed, "open", (b) => {
        b.heroine.traits.openness = 90;
        b.power = 60;
        b.kinks = [...(b.kinks ?? []), "sunday_out"];
      });
      expect(bs(s).sundayOut).toBeUndefined();
    }
  });
});
