import { createEngine } from "@tc/core";
import { castleMod, cs, ecoView, HERO, stepToward } from "../src/index";
const engine = createEngine([castleMod]);
for (const seed of [7, 8]) {
  let state = engine.init(seed, { contract: "living" });
  const eco = (test: (p: any) => boolean) => engine.listActions(state).find((a) => a.type === "castle/eco" && test(a.payload!));
  let log: string[] = [];
  for (let i = 0; i < 20000 && cs(state).eco.title < 2 && state.time.day < 120; i++) {
    const as = engine.listActions(state), S = cs(state);
    const need = S.eco.title === 0 ? 4 : 12;
    const a = as.find((x) => x.type === "castle/ok") ?? as.find((x) => x.type === "castle/case") ?? as.find((x) => x.type === "castle/council" && x.payload!.how === "auto") ?? as.find((x) => x.type === "castle/scene" && x.payload!.do === "done") ?? as.find((x) => x.type === "castle/scene" && x.payload!.do === "go") ?? as.find((x) => x.type === "castle/scene") ??
      as.find((x) => x.payload?.how === "sign") ?? as.find((x) => x.payload?.how === "yield") ?? eco((p) => p.do === "title") ?? (ecoView(S).gain + S.eco.prestige >= need && S.eco.prestige < need ? eco((p) => p.do === "reset") : undefined) ??
      eco((p) => p.do === "build") ?? eco((p) => p.do === "job" && p.d === 1 && p.job === (S.eco.title ? "craft" : "tax")) ?? as.find((x) => x.type === "castle/continue") ?? as.find((x) => x.type === "castle/sleep") ??
      as.find((x) => x.type === "castle/work" && x.payload!.task === "letters") ?? as.find((x) => x.type === "castle/go" && x.payload!.to === stepToward(cs(state).eco.chambers, state.where[HERO]!, Math.floor(state.time.minute / 60) >= 21 ? "bedchamber" : "study")) ?? as.find((x) => x.type === "castle/wait") ?? as[0]!;
    if (a.payload?.do === "reset" || a.payload?.do === "title") log.push(`д${state.time.day} ${a.payload.do} (заработано ${S.eco.earned}, людей ${S.eco.pop})`);
    state = engine.dispatch(state, a);
  }
  const S = cs(state);
  console.log(seed, log.join(" | "), "| итог: день", state.time.day, "монет", S.hero.coin, "в час", JSON.stringify(Object.fromEntries(Object.entries(ecoView(S).rates).map(([k, v]) => [k, +v.toFixed(1)]))));
}
