// pnpm exec tsx packages/castle/test/life.ts [days=30] [seeds=3]: a "living" bot - mixes the day like a player would (court, letters, herbs, brewing, selling, fishing, requests, games), yields to some visits, signs some clauses. Prints the economy of the run.
import { createEngine, makeRng, type Action, type GameState } from "@tc/core";
import { castleMod, cs, HERO, stepToward } from "../src/index";
const engine = createEngine([castleMod]);
const days = +(process.argv[2] ?? 30), seeds = +(process.argv[3] ?? 3);
for (let seed = 1; seed <= seeds; seed++) {
  let s: GameState = engine.init(seed, { contract: "living" });
  const rng = makeRng({ rng: seed * 101 });
  const c: Record<string, number> = {};
  const inc = (k: string, n = 1) => (c[k] = (c[k] ?? 0) + n);
  let goal = "study", guard = 0;
  while (s.time.day <= days && guard++ < 60000) {
    const as = engine.listActions(s), S = cs(s), hour = Math.floor(s.time.minute / 60), at = s.where[HERO]!;
    const f = (type: string, t?: (a: Action) => boolean) => as.find((a) => a.type === type && (!t || t(a)));
    const go = (room: string) => { const to = stepToward(S.eco.chambers, at, room); return to ? f("castle/go", (x) => x.payload!.to === to) : undefined; };
    const p = S.prompt;
    if (p?.kind === "approach") inc("visits");
    let a: Action | undefined =
      f("castle/ok") ?? f("castle/case", (x) => x.payload!.pick === (rng.chance(0.5) ? "a" : "b")) ?? f("castle/case") ?? f("castle/council", (x) => x.payload!.how === "auto") ??
      f("castle/answer", (x) => x.payload!.how === (rng.chance(0.6) ? "yield" : "later")) ?? f("castle/answer") ?? f("castle/offer", (x) => x.payload!.how === (rng.chance(0.4) ? "sign" : "decline")) ??
      f("castle/walkin", (x) => x.payload!.how === "leave") ?? f("castle/game", (x) => x.payload!.how === "careful") ??
      f("castle/scene", (x) => x.payload!.do === "done") ?? f("castle/scene", (x) => x.payload!.do === "skip") ?? f("castle/scene", (x) => x.payload!.do === "go") ?? f("castle/bound") ?? f("castle/retell");
    if (!a && (hour >= 22 || hour < 6)) a = f("castle/sleep") ?? go("bedchamber");
    if (!a) {
      a = f("castle/breakfast") ?? (rng.chance(0.1) ? f("castle/bet") : undefined) ?? f("castle/request") ?? f("castle/buy", (x) => x.payload!.what === "sell") ?? f("castle/chamber", (x) => x.payload!.do === "sellfish") ?? f("castle/buy", (x) => x.payload!.what === "fair" || x.payload!.what === "comp") ?? f("castle/brew") ??
        f("castle/work", (x) => x.payload!.task === "court" || x.payload!.task === "guests" || x.payload!.task === "morning") ?? f("castle/eco", (x) => ["build", "chamber", "invest"].includes(x.payload!.do as string) && rng.chance(0.3));
      if (!a) {
        if (at === goal) {
          a = goal === "study" ? f("castle/work", (x) => x.payload!.task === "letters") : goal === "yard" ? f("castle/work", (x) => x.payload!.task === "herbs") : goal === "village" ? f("castle/chamber", (x) => x.payload!.do === "fish") : goal === "infirmary" ? f("castle/brew") : undefined;
          if (!a) goal = rng.pick(["study", "study", "yard", "village", "infirmary", "hall"]);
        }
        a ??= go(goal) ?? f("castle/wait");
      }
    }
    a ??= as[rng.int(0, as.length - 1)]!;
    if (a.type === "castle/brew") inc("brewed");
    if (a.type === "castle/buy" && a.payload!.what === "sell") inc("sold potions"), inc("coin from potions", a.payload!.coin as number);
    if (a.type === "castle/buy" && (a.payload!.what === "comp" || a.payload!.what === "fair")) inc("bought comps");
    if (a.type === "castle/chamber" && a.payload!.do === "sellfish") inc("coin from fish", 3 * (a.payload!.n as number));
    if (a.type === "castle/game") inc("games");
    if (a.type === "castle/breakfast" || a.type === "castle/bet") inc(a.type);
    for (const l of JSON.stringify(S.prompt ?? "").match(/(note|bet)\.[a-z]+(\.[a-z]+)*/g) ?? []) if (!c[`seen ${l}`]) inc(`seen ${l}`);
    s = engine.dispatch(s, a);
    const T = cs(s);
    for (const l of T.prompt?.kind === "report" ? T.prompt.lines : []) {
      if (l.key.startsWith("request.done")) inc("requests done");
      if (l.key.startsWith("request.failed")) inc("requests failed");
      if (l.key === "herbs.found") inc("comps found");
    }
  }
  const S = cs(s);
  console.log(`seed ${seed}, day ${s.time.day}: coin ${S.hero.coin}, earned ${Math.round(S.eco.earned)}, name ${Math.round(S.hero.name)}, power ${Object.values(S.her).map((h) => h.power).join("/")}, comps ${JSON.stringify(S.eco.comp ?? {})}, herbs ${Math.floor(S.eco.herbs)}, essence ${S.eco.essence}`);
  console.log("   ", JSON.stringify(c));
}
