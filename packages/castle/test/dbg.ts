import { createEngine, makeRng } from "@tc/core";
import { castleMod, cs } from "../src/index";
const engine = createEngine([castleMod]);
for (const seed of [1, 2, 3, 4]) {
  let state = engine.init(seed, { contract: "heel" });
  for (const c of ["coin", "coin", "prestige", "prestige", "goods", "goods"]) state = engine.dispatch(state, { type: "castle/cheat", payload: { do: c } });
  const rng = makeRng({ rng: seed * 13 });
  const cnt: Record<string, number> = {};
  for (let i = 0; i < 6000 && state.time.day < 40; i++) {
    const as = engine.listActions(state), S = cs(state);
    if (S.hero.bound) cnt.bound = (cnt.bound ?? 0) + 1;
    if (S.flags.punishing) cnt.punishing = (cnt.punishing ?? 0) + 1;
    if (S.scene?.bound) cnt.scBound = (cnt.scBound ?? 0) + 1;
    if (S.scene?.phase === "edge" && S.scene.who === "marta") cnt.martaEdge = (cnt.martaEdge ?? 0) + 1;
    if (S.scene?.act === "g_all_five") cnt.five = (cnt.five ?? 0) + 1;
    const buy = as.find((a) => a.type === "castle/eco" && ["chamber", "title", "invest"].includes(a.payload!.do as string)) ?? as.find((a) => ["castle/brew", "castle/drink", "castle/cast", "castle/reward"].includes(a.type) && rng.chance(0.3));
    const a = buy ?? as[rng.int(0, as.length - 1)]!;
    state = engine.dispatch(state, a);
    if (i % 1 === 0) for (const l of state.log.slice(-3)) if (/^chamber|brew.done.twice/.test(l.key)) cnt[l.key] = (cnt[l.key] ?? 0) + 1;
  }
  console.log(seed, state.time.day, JSON.stringify(cnt));
}
