import { describe, expect, it } from "vitest";
import { baseMod, bs } from "@tc/base";
import { CORE_ADVANCE, createEngine } from "@tc/core";
import type { GameState } from "@tc/core";

// [13.12] build 90: the cafe - under the table while she sits with a guest, a toy in him for the shift (cafeplay.ts)
const engine = createEngine([baseMod]);
const toDay2 = (seed: number, mode: "open" | "hidden", phase: "prep" | "shift") => {
  let s = engine.init(seed, { base: { preset: "curious", mode } });
  for (let i = 0; i < 600 && !(s.time.day === 2 && s.time.phase === phase); i++) {
    const acts = engine.listActions(s);
    s = engine.dispatch(s, acts.find((a) => a.type === CORE_ADVANCE) ?? acts.find((a) => a.type === "base/wait" && a.payload?.minutes === 60) ?? acts[0]!);
  }
  return structuredClone(s);
};
const bold = (s: GameState) => {
  const b = bs(s);
  b.power = 75;
  b.heroine.traits.openness = 85;
  b.heroine.traits.fidelity = 20;
  for (const p of Object.values(b.patrons)) p.memory.interest = 80;
  return s;
};
/** The evening in ten-minute steps; the husband answers "go" when she asks him under the table (or `answer`). */
const evening = (s: GameState, answer: "go" | "no" | "out" = "go") => {
  const keys: string[] = [];
  const scenes = new Set<string>();
  for (let i = 0; i < 90 && s.time.phase === "shift"; i++) {
    const acts = engine.listActions(s);
    const under = acts.find((a) => a.type === "base/under" && a.payload?.do === (answer === "out" ? "go" : answer)) ?? (answer === "out" ? acts.find((a) => a.type === "base/under" && a.payload?.do === "out") : undefined);
    const w = under ?? acts.find((a) => a.type === "base/wait" && a.payload?.minutes === 15) ?? acts.find((a) => a.type === "base/wait") ?? acts.find((a) => a.type === CORE_ADVANCE);
    if (!w) throw new Error(`stuck: ${acts.map((a) => a.type).join(",")}`);
    const from = s.log.length;
    s = engine.dispatch(s, w);
    for (const e of s.log.slice(from)) keys.push(e.key);
    const sc = engine.currentScene(s)?.type;
    if (sc) scenes.add(sc);
    expect(engine.checkInvariants(s)).toEqual([]);
  }
  return { s, keys, scenes };
};

describe("the cafe (13.12)", () => {
  it("under the table: she asks, he goes, the picture is under the tablecloth; it ends with the evening at the latest", () => {
    let went = 0;
    for (let seed = 1; seed <= 12; seed++) {
      for (const mode of ["open", "hidden"] as const) {
        const { s, keys, scenes } = evening(bold(toDay2(seed, mode, "shift")));
        if (!keys.some((k) => k.startsWith("log.under.go."))) continue;
        went++;
        expect(keys.some((k) => k === `log.under.go.${mode}`)).toBe(true);
        expect([...scenes].some((x) => x.startsWith("under_table"))).toBe(true);
        expect(keys.some((k) => k.startsWith("log.under.out."))).toBe(true);
        expect(bs(s).under).toBeUndefined();
      }
    }
    expect(went).toBeGreaterThan(0);
  });
  it("he says no: she is put out and nothing happens under the table", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const { keys } = evening(bold(toDay2(seed, "open", "shift")), "no");
      if (!keys.some((k) => k.startsWith("log.under.ask."))) continue;
      expect(keys).toContain("log.under.no");
      expect(keys.some((k) => k.startsWith("log.under.go."))).toBe(false);
      return;
    }
    throw new Error("she never asked in 12 evenings");
  });
  it("a toy in him for the shift: some evenings, with the remote; taken out at closing; off with its switch", () => {
    let plugged = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const s = bold(toDay2(seed, "open", "prep"));
      bs(s).toys = ["toy_small"];
      let t = s;
      for (let i = 0; i < 200 && t.time.phase === "prep"; i++) {
        const acts = engine.listActions(t);
        t = engine.dispatch(t, acts.find((a) => a.type === CORE_ADVANCE) ?? acts.find((a) => a.type === "base/prep-wait") ?? acts[0]!);
      }
      if (!bs(t).plug) continue;
      plugged++;
      const { s: after, keys } = evening(t);
      expect(keys.some((k) => k.startsWith("log.plug.out."))).toBe(true);
      expect(bs(after).plug).toBeUndefined();
      // the same evening with the switch off: no toy
      const off = engine.dispatch(bold(toDay2(seed, "open", "prep")), { type: "base/kinks", payload: { off: ["cafe_play"] } });
      let u = off;
      for (let i = 0; i < 200 && u.time.phase === "prep"; i++) {
        const acts = engine.listActions(u);
        u = engine.dispatch(u, acts.find((a) => a.type === CORE_ADVANCE) ?? acts.find((a) => a.type === "base/prep-wait") ?? acts[0]!);
      }
      expect(bs(u).plug).toBeUndefined();
    }
    expect(plugged).toBeGreaterThan(0);
  });
  it("[13.12] hypnosis: deep enough, some evenings a snap across the hall and he is hard in front of the guests (once an evening)", () => {
    let snapped = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const s = bold(toDay2(seed, seed % 2 ? "open" : "hidden", "shift"));
      bs(s).husband.trance = 3;
      const { keys } = evening(s, "no");
      const n = keys.filter((k) => k.startsWith("log.hypno.hall.")).length;
      expect(n).toBeLessThanOrEqual(1);
      snapped += n;
    }
    expect(snapped).toBeGreaterThan(0);
  });
});
