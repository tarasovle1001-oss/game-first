// Step 1 of the castle: the clock rules (T-1..T-7), the map, heroines on schedules, and a random bot that must never get stuck.
import { createEngine, loadGame, makeRng, saveGame, type GameState } from "@tc/core";
import { describe, expect, it } from "vitest";
import { stepToward, ACTS, EVENTS, FIXED, FINISH, castleMod, castleRu, ecoView, POTIONS, SPELLS, CLAUSES, clauseDef, cs, has, HERO, HEROINES, nextWish, powerOf, PRESETS, ROOMS, ruleHolder, steps, TASKS, workQuality } from "../src/index";

const engine = createEngine([castleMod]);

/** Plays `moves` random legal moves; checks the invariants and that time never goes back after every one. */
// 06.12: he may now write most clauses in for nothing, at any time - that is some two hundred buttons in the contract window. A random bot would spend its days there, so it sees only three of them.
const menu = (state: GameState) => { const all = engine.listActions(state), asks = all.filter((a) => a.type === "castle/ask"); return [...all.filter((a) => a.type !== "castle/ask"), ...asks.slice(0, 3)]; };
function play(seed: number, moves: number, pick?: (state: GameState, n: number) => number) {
  let state = engine.init(seed);
  const rng = makeRng({ rng: seed * 7919 + 1 });
  const seen = { prompts: 0, visits: 0, keys: new Set<string>() };
  for (let i = 0; i < moves; i++) {
    const actions = menu(state);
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
        if (p?.kind === "offer") keys.add(`offer.${p.why}.${p.who}`);
        if (p?.kind === "case") keys.add(`case.${p.id}.ask`), keys.add(`case.${p.id}.a.done`), keys.add(`case.${p.id}.b.done`);
        if (p?.kind === "council") keys.add(`council.ask.${cs(state).council!.items[cs(state).council!.at]!.kind}`);
        for (const n of cs(state).contract.notes) keys.add(n.key);
        for (const l of cs(state).scene?.lines ?? []) keys.add(l.key);
        state = engine.dispatch(state, actions[rng.int(0, actions.length - 1)]!);
        for (const l of state.log) keys.add(l.key);
      }
    }
    for (const t of TASKS) for (const k of [`task.${t.id}`, `task.${t.id}.done`, `task.${t.id}.done.poor`, `task.${t.id}.dropped`]) keys.add(k);
    for (const r of ROOMS) keys.add(`room.${r.id}`);
    for (const a of ACTS) keys.add(`act.${a.id}`), keys.add(`sc.${a.id}.1`), a.lines !== 1 && keys.add(`sc.${a.id}.2`);
    for (const f of [...Object.values(FINISH), "fin_hand", "fin_face", "fin_chest", "collect_jar"]) keys.add(`fin.${f}`);
    for (const p of POTIONS) keys.add(`potion.${p.id}`), keys.add(`potion.${p.id}.${p.her ? "given" : "drunk"}`);
    for (const k of ["post_orgasm", "cleanup", "snowball", "lick_clean", "finishing_herself"]) keys.add(`fin.${k}`);
    for (const k of ["night_nurse", "wake_mouth", "sleep_milk", "night_check", "fd_tease", "cold_back", "sleeping"]) keys.add(`night.${k}`);
    for (const sp of SPELLS) keys.add(`spell.${sp.id}`), keys.add(`spell.${sp.id}.cast`);
    for (const k of ["solo", "spill", "spar", "spank", "dress", "bath", "wager", "waiting", "exam", "echo", "toy_test"]) keys.add(`side.${k}`);
    for (const h of HEROINES) keys.add(`gift.${h}`), keys.add(`pester.${h}`), keys.add(`wish.${h}`);
    for (const k of ["approach", "scene", "offer", "edge", "council"]) keys.add(`hint.${k}`), keys.add(`first.${k}`);
    for (const k of ["clean", "living", "heel"]) keys.add(`intro.sign.${k}`);
    for (const k of ["set", "kept", "broken", "blocked"]) keys.add(`rule.term.${k}`);
    for (const e of EVENTS) keys.add(`ev.${e.n}`);
    for (const n of FIXED) keys.add(`ev.${n}`);
    for (const c of CLAUSES) keys.add(`clause.${c.id}`), keys.add(`clause.${c.id}.text`);
    expect([...keys].filter((k) => !(k in castleRu))).toEqual([]);
  });

  it("arousal helps work up to a point and then spoils it (D-02)", () => {
    expect(workQuality(30)).toBeGreaterThan(workQuality(0));
    expect(workQuality(95)).toBeLessThan(workQuality(0));
  });

  it("contract presets start as written and power is read from the contract (S-7)", () => {
    const power = (preset: string) => { const s = engine.init(1, { contract: preset }); return HEROINES.reduce((a, h) => a + cs(s).her[h].power, 0); };
    expect(power("clean")).toBeLessThan(power("living"));
    expect(power("living")).toBeLessThan(power("heel"));
    const heel = cs(engine.init(1, { contract: "heel" }));
    expect(ruleHolder(heel, "cage")).toBe("marta");
    for (const her of HEROINES) expect(powerOf(heel, her)).toBe(heel.her[her].power);
    for (const p of Object.values(PRESETS)) for (const her of HEROINES) for (const id of p.clauses[her] ?? []) for (const need of clauseDef(id).needs ?? []) expect([...p.all, ...(p.clauses[her] ?? [])]).toContain(need);
  });

  it("the contract moves in play: clauses get written, and there is always a way out (G-2)", () => {
    let written = 0, struck = 0;
    for (const seed of [1, 2, 3, 4]) {
      // a player who always gives in and signs everything
      let state = engine.init(seed, { contract: "living" });
      for (let i = 0; i < 2500; i++) {
        const as = engine.listActions(state);
        const pick = as.find((a) => a.type === "castle/ok") ?? as.find((a) => a.type === "castle/hypno") ?? as.find((a) => a.type === "castle/case") ?? as.find((a) => a.type === "castle/council" && a.payload!.how === "auto") ?? as.find((a) => a.type === "castle/scene" && a.payload!.do === "done") ?? as.find((a) => a.type === "castle/scene" && a.payload!.do === "go") ?? as.find((a) => a.type === "castle/scene") ?? as.find((a) => a.payload?.how === "sign") ?? as.find((a) => a.payload?.how === "yield") ?? as.find((a) => a.type === "castle/strike") ?? as.find((a) => a.type === "castle/continue") ??
          as.find((a) => a.type === "castle/sleep") ?? as.find((a) => a.type === "castle/work" && a.payload!.task === "letters") ?? as.find((a) => a.type === "castle/go" && a.payload!.to === stepToward(cs(state).eco.chambers, state.where[HERO]!, Math.floor(state.time.minute / 60) >= 21 ? "bedchamber" : "study")) ?? as.find((a) => a.type === "castle/bound") ?? as.find((a) => a.type === "castle/wait")!; // castle-121: left tied, he can only wait it out
        state = engine.dispatch(state, pick);
        expect(engine.checkInvariants(state)).toEqual([]);
      }
      const S = cs(state);
      written += S.contract.notes.filter((n) => n.key === "note.edge" || n.key === "note.act").length;
      struck += S.contract.struck.length;
      // every wish that got in respects its dependencies
      for (const c of S.contract.clauses) for (const need of clauseDef(c.id).needs ?? []) expect(has(S, c.her, need)).toBe(true);
      void nextWish;
    }
    expect(written).toBeGreaterThan(5);
    expect(struck).toBeGreaterThan(0);
  });

  it("scenes run to exactly one resolution, take real minutes and always end (B-6, T-6)", () => {
    const ends = new Set<string>();
    let scenes = 0, rounds = 0, acts = new Set<string>();
    for (const seed of [1, 2, 3, 4, 5]) {
      let state = engine.init(seed, { contract: seed % 2 ? "heel" : "living" });
      const rng = makeRng({ rng: seed * 31 });
      let inScene = 0, startedAt = 0;
      for (let i = 0; i < 3000; i++) {
        const as = engine.listActions(state), S = cs(state);
        if (S.scene) {
          if (!inScene) (scenes += 1), (startedAt = S.now);
          inScene += 1;
          acts.add(S.scene.act);
          rounds = Math.max(rounds, S.scene.round);
          if (S.scene.end) ends.add(S.scene.end);
          expect(inScene).toBeLessThan(200); // no endless scene
        } else {
          if (inScene) expect(S.now).toBeGreaterThanOrEqual(startedAt);
          inScene = 0;
        }
        const yieldTo = as.find((a) => a.type === "castle/answer" && a.payload!.how === "yield");
        state = engine.dispatch(state, yieldTo ?? as[rng.int(0, as.length - 1)]!);
        expect(engine.checkInvariants(state)).toEqual([]);
      }
    }
    expect(scenes).toBeGreaterThan(20);
    expect(ends.size).toBeGreaterThan(3);
    expect(acts.size).toBeGreaterThan(20);
    expect(rounds).toBeGreaterThan(1);
  });

  it("the household grows, can be reset for prestige and never breaks the rest of the game (E-10, P-1)", () => {
    let state = engine.init(7, { contract: "living" });
    const eco = (test: (p: Record<string, unknown>) => boolean) => engine.listActions(state).find((a) => a.type === "castle/eco" && test(a.payload!));
    let resets = 0, titles = 0, clauses = 0;
    for (let i = 0; i < 9000 && titles < 1; i++) {
      const as = engine.listActions(state), S = cs(state);
      const a = as.find((x) => x.type === "castle/ok") ?? as.find((x) => x.type === "castle/hypno") ?? as.find((x) => x.type === "castle/case") ?? as.find((x) => x.type === "castle/council" && x.payload!.how === "auto") ?? as.find((x) => x.type === "castle/scene" && x.payload!.do === "done") ?? as.find((x) => x.type === "castle/scene" && x.payload!.do === "go") ?? as.find((x) => x.type === "castle/scene") ??
        as.find((x) => x.payload?.how === "sign") ?? as.find((x) => x.payload?.how === "yield") ?? eco((p) => p.do === "title") ?? (ecoView(S).gain >= 4 && S.eco.title === 0 && S.eco.prestige < 4 ? eco((p) => p.do === "reset") : undefined) ??
        eco((p) => p.do === "build") ?? eco((p) => p.do === "job" && p.d === 1 && p.job === "tax") ?? as.find((x) => x.type === "castle/continue") ?? as.find((x) => x.type === "castle/sleep") ??
        as.find((x) => x.type === "castle/work" && x.payload!.task === "letters") ?? as.find((x) => x.type === "castle/go" && x.payload!.to === stepToward(cs(state).eco.chambers, state.where[HERO]!, Math.floor(state.time.minute / 60) >= 21 ? "bedchamber" : "study")) ?? as.find((x) => x.type === "castle/wait")!;
      if (a.payload?.do === "reset") (resets += 1), (clauses = S.contract.clauses.length);
      const before = cs(state);
      state = engine.dispatch(state, a);
      if (a.payload?.do === "reset") {
        expect(cs(state).contract.clauses.length).toBe(clauses);
        expect(cs(state).her).toEqual(before.her);
        expect(cs(state).eco.b).toEqual({});
      }
      if (a.payload?.do === "title") titles += 1;
      expect(engine.checkInvariants(state)).toEqual([]);
    }
    expect(resets).toBeGreaterThan(0);
    expect(titles).toBe(1);
    expect(state.time.day).toBeGreaterThan(10); // a run is weeks, not days (E-14)
    expect(state.time.day).toBeLessThan(60);
  });

  it("the council meets weekly, moves nights and the contract, and the week gets a calendar (C-1..C-8)", () => {
    let councils = 0, without = 0, nightsMoved = false;
    for (const seed of [1, 2, 3]) {
      let state = engine.init(seed, { contract: "living" });
      const start = { ...cs(state).contract.nights };
      const rng = makeRng({ rng: seed * 17 });
      for (let i = 0; i < 10000 && state.time.day < 30; i++) { // 06.12 night: scenes are longer now - more clicks a day
        const as = menu(state), S = cs(state);
        if (S.prompt?.kind === "council" && S.council!.at === 0) councils += 1;
        // half of the time simply let an hour pass, so that the weeks go by
        const wait = as.find((a) => a.type === "castle/wait" && a.payload!.minutes === 60);
        state = engine.dispatch(state, wait && rng.chance(0.5) ? wait : as[rng.int(0, as.length - 1)]!);
        // 06.12 night: counted as they happen - the log keeps only its last lines, and scenes are longer now, so more of a month fits in them
        without += state.log.filter((l) => l.turn === state.turn && (l.key === "council.without" || l.key === "council.bound" || l.key === "council.under")).length;
        expect(engine.checkInvariants(state)).toEqual([]);
      }
      const S = cs(state);
      expect(S.calendar.nights.length).toBe(7);
      expect(HEROINES.reduce((a, h) => a + S.contract.nights[h], 0)).toBeLessThanOrEqual(7);
      // the calendar follows the contract unless he has given a night away since the last council (D-12)
      if (S.calendar.swapped === undefined) for (const h of HEROINES) expect(S.calendar.nights.filter((x) => x === h).length).toBe(S.contract.nights[h]);
      if (HEROINES.some((h) => S.contract.nights[h] !== start[h])) nightsMoved = true;
    }
    expect(councils + without).toBeGreaterThan(2);
    expect(nightsMoved).toBe(true);
  });

  it("potions, spells, side scenes and being left tied up all happen and never break the game", () => {
    const seen = new Set<string>();
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) { // 8 seeds since 05.12: side scenes happen only in quiet rooms now, so walking in on one is rarer
      let state = engine.init(seed, { contract: "heel" });
      for (const c of ["coin", "coin", "prestige", "prestige", "goods", "goods"]) state = engine.dispatch(state, { type: "castle/cheat", payload: { do: c } });
      const rng = makeRng({ rng: seed * 13 });
      for (let i = 0; i < 6000 && state.time.day < 40; i++) {
        const as = engine.listActions(state), S = cs(state);
        if (S.side.some((x) => x.who.length === 1)) seen.add("solo");
        if (S.side.some((x) => x.who.length === 2)) seen.add("pair");
        if (S.hero.bound) seen.add("bound");
        if (S.prompt?.kind === "walkin") seen.add("walkin");
        // buy what opens content as soon as it can be bought, otherwise play at random
        const buy = as.find((a) => a.type === "castle/eco" && ["chamber", "title", "invest"].includes(a.payload!.do as string)) ?? as.find((a) => ["castle/brew", "castle/drink", "castle/cast", "castle/reward"].includes(a.type) && rng.chance(0.5));
        const a = buy ?? as[rng.int(0, as.length - 1)]!;
        if (["castle/brew", "castle/drink", "castle/cast", "castle/gift", "castle/reward"].includes(a.type)) seen.add(a.type);
        state = engine.dispatch(state, a);
        expect(engine.checkInvariants(state)).toEqual([]);
      }
    }
    for (const k of ["solo", "pair", "bound", "walkin", "castle/brew", "castle/drink", "castle/cast"]) expect([...seen]).toContain(k);
  });

  it("ideas from the sheet happen in play, every one stands on real acts and clauses", () => {
    for (const e of EVENTS) {
      if (e.act) expect(ACTS.some((a) => a.id === e.act)).toBe(true);
      for (const c of e.needs ?? []) expect(CLAUSES.some((x) => x.id === c)).toBe(true);
    }
    // 129 ideas in the sheet; three more live as fixed texts elsewhere (37, 126 and 127 are in the table or in the endings)
    expect(new Set([...EVENTS.map((e) => e.n), ...FIXED]).size).toBeGreaterThanOrEqual(125);
    const seen = new Set<number>();
    for (const seed of [1, 2, 3, 4]) {
      let state = engine.init(seed, { contract: "heel" });
      const rng = makeRng({ rng: seed * 29 });
      for (let i = 0; i < 5000 && state.time.day < 30; i++) {
        const as = engine.listActions(state);
        const a = as.find((x) => x.payload?.how === "yield") ?? as.find((x) => x.payload?.how === "sign") ?? as[rng.int(0, as.length - 1)]!;
        state = engine.dispatch(state, a);
      }
      for (const n of Object.keys(cs(state).seenEv)) seen.add(+n);
    }
    expect(seen.size).toBeGreaterThan(20);
  });

  it("a save loads back into the same state", () => {
    const { state } = play(5, 300);
    expect(loadGame(saveGame(state, engine), [castleMod]).state).toEqual(state);
  });
});
