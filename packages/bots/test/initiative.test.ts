// [01.12] What she now does on her own: shows herself to the hall, takes a shower and calls him in, takes the lead in bed
// in a hidden marriage too; and an ending stays on screen for a few moves.
import { describe, expect, it } from "vitest";
import { baseMod, bs } from "@tc/base";
import { createEngine } from "@tc/core";
import type { GameState } from "@tc/core";
import { lovingStrategy, ownerStrategy } from "../src";

const engine = createEngine([baseMod]);
const DOMME = { preset: "hungry", latents: ["cruel_streak"], traits: { confidence: 90, openness: 85, libido: 80, fidelity: 35 }, tastes: { rough: 85 } };

/** Plays `days` days and collects every log key. */
function keys(setup: Record<string, unknown>, seed: number, days: number, night = lovingStrategy) {
  let s: GameState = engine.init(seed, { base: setup as never });
  const seen = new Set<string>();
  for (let i = 0; i < 60000 && s.time.day <= days; i++) {
    const list = engine.listActions(s);
    if (!list.length) break;
    const before = s.log.length;
    s = engine.dispatch(s, (s.time.phase === "night" ? night : ownerStrategy)(list, s, () => 0.5) ?? list[0]!);
    for (const e of s.log.slice(before)) seen.add(e.key);
  }
  return seen;
}

describe("her own initiative (01.12)", () => {
  it("a bold wife flashes the hall without being asked", () => {
    const any = [1, 2, 3].some((seed) => keys(DOMME, seed, 10).has("log.dare.flash.own"));
    expect(any).toBe(true);
  });
  it("she takes a shower of her own in the afternoon", () => {
    expect(keys({ preset: "ordinary" }, 1, 6).has("log.bath.own") || keys({ preset: "ordinary" }, 2, 6).has("log.bath.calls")).toBe(true);
  });
  it("she takes the lead in bed in a hidden marriage too", () => {
    const any = [1, 2, 3, 4].some((seed) => keys({ ...DOMME, mode: "hidden" }, seed, 10).has("log.bed.lead.takes"));
    expect(any).toBe(true);
  });
});

describe("endings stay on screen", () => {
  it("a glance with moves stays for that many moves", async () => {
    const { freshGlance } = await import("../../base/src/systems/glance");
    const s = engine.init(1);
    const at = (turn: number) => freshGlance({ ...s, turn, mods: { ...s.mods, base: { ...bs(s), glance: { type: "x", loc: "cafe.hall", who: [], turn: 10, moves: 3 } } } } as GameState);
    expect([10, 11, 12, 13].map((t) => !!at(t))).toEqual([true, true, true, false]);
  });
});
