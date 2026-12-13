import { describe, expect, it } from "vitest";
import { baseMod, bs, content } from "@tc/base";
import { CORE_ADVANCE, createEngine } from "@tc/core";
import type { GameState } from "@tc/core";

// [13.12] build 89: tied in the staff room / the bathroom, and a guest by the tied husband (tied.ts, play.yaml tied.guest)
const engine = createEngine([baseMod]);
const T = content.play.tied;
const stamp = (s: GameState) => s.time.day * 1440 + s.time.minute;
/** The second evening, just after the doors open. */
const toShift = (seed: number, mode: "open" | "hidden") => {
  let s = engine.init(seed, { base: { preset: "curious", mode } });
  for (let i = 0; i < 600 && !(s.time.day === 2 && s.time.phase === "shift"); i++) {
    const acts = engine.listActions(s);
    s = engine.dispatch(s, acts.find((a) => a.type === CORE_ADVANCE) ?? acts.find((a) => a.type === "base/wait" && a.payload?.minutes === 60) ?? acts[0]!);
  }
  return s;
};
/** Tied in a room for the whole evening, with her bold and men in the hall she has had in her mouth. */
const tiedIn = (seed: number, mode: "open" | "hidden", room: string) => {
  const s = structuredClone(toShift(seed, mode));
  const b = bs(s);
  b.power = 70;
  b.heroine.traits.openness = 85;
  b.heroine.traits.fidelity = 20;
  for (const p of Object.values(b.patrons)) {
    p.memory.tier = Math.max(p.memory.tier, 6);
    p.memory.interest = 80;
  }
  const closing = s.time.day * 1440 + (content.balance.shift.opensAt + content.balance.shift.hours) * 60;
  b.husband.tied = { since: stamp(s), until: closing, nextAt: stamp(s), visits: 0, room };
  s.where.husband = room;
  return s;
};
/** The evening ten minutes at a time, checking the world after every move. */
const playEvening = (s: GameState) => {
  const keys: string[] = [];
  const scenes = new Set<string>();
  for (let i = 0; i < 80 && s.time.phase === "shift"; i++) {
    const acts = engine.listActions(s);
    const w = acts.find((a) => a.type === "base/wait" && a.payload?.minutes === 15) ?? acts.find((a) => a.type === "base/wait") ?? acts.find((a) => a.type === CORE_ADVANCE);
    if (!w) throw new Error(`stuck: ${acts.map((a) => a.type).join(",")}`);
    const before = s.log.length;
    s = engine.dispatch(s, w);
    for (const e of s.log.slice(before)) keys.push(e.key);
    const sc = engine.currentScene(s)?.type;
    if (sc) scenes.add(sc);
    expect(engine.checkInvariants(s)).toEqual([]);
  }
  return { s, keys, scenes };
};

describe("tied somewhere else, and a guest by him (13.12)", () => {
  it("open marriage, the staff room: some evenings she brings a man in front of him; at closing he is let go and is not left in the staff room", () => {
    let watched = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const { s, keys, scenes } = playEvening(tiedIn(seed, "open", "cafe.staff"));
      if (keys.some((k) => k.startsWith("log.tied.guest.watch.chair"))) {
        watched++;
        expect([...scenes].some((x) => x.startsWith("tied_watch_"))).toBe(true);
      }
      expect(keys.some((k) => k.startsWith("log.tied.guest.blind"))).toBe(false); // nothing is hidden: no blindfold
      expect(bs(s).husband.tied).toBeUndefined();
      expect(s.where.husband).not.toBe("cafe.staff");
      expect([...scenes].includes("tied_chair_left")).toBe(true);
    }
    expect(watched).toBeGreaterThan(0);
  });
  it("hidden marriage: a blindfold and \"a toy\"; the truth is a line only the eyes that see everything read", () => {
    let blind = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const { s, keys } = playEvening(tiedIn(seed, "hidden", "home.bedroom"));
      if (!keys.some((k) => k.startsWith("log.tied.guest.blind.bed"))) continue;
      blind++;
      expect(keys.some((k) => k.startsWith("log.tied.guest.watch"))).toBe(false);
      const truth = s.log.find((e) => e.key.startsWith("log.tied.guest.blind.truth."))!;
      expect(truth.tags ?? []).toContain("unseen");
    }
    expect(blind).toBeGreaterThan(0);
  });
  it("with the switch off nothing of it happens; with her too faithful (hidden) no man comes in", () => {
    for (let seed = 1; seed <= 6; seed++) {
      let s = tiedIn(seed, "open", "cafe.staff");
      s = engine.dispatch(s, { type: "base/kinks", payload: { off: ["bondage_guest"] } });
      expect(playEvening(s).keys.some((k) => k.startsWith("log.tied.guest."))).toBe(false);
      const faithful = tiedIn(seed, "hidden", "home.bedroom");
      bs(faithful).heroine.traits.fidelity = 90;
      bs(faithful).toys = [];
      expect(playEvening(faithful).keys.some((k) => /^log\.tied\.guest\.(watch|blind)/.test(k))).toBe(false);
    }
  });
  it("the bathroom: the picture is the towel rail; when the time is up he walks into the bedroom", () => {
    const s = tiedIn(3, "open", "home.bathroom");
    bs(s).husband.tied!.until = stamp(s) + 30;
    const { s: after, scenes } = playEvening(s);
    expect(scenes.has("tied_bath_left") || scenes.has("tied_bath_visit") || scenes.has("tied_bath_visit_cum")).toBe(true);
    expect(bs(after).husband.tied).toBeUndefined();
    expect(T.rooms.bath).toBeGreaterThan(0);
  });
});
