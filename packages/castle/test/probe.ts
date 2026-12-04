// pnpm exec tsx packages/castle/test/probe.ts [days=7] [seed=1]: a plain bot (works by day, yields to visits, sleeps at night) and what its week looks like.
import { createEngine, type Action, type GameState } from "@tc/core";
import { castleMod, castleRu, cs, HERO, HEROINES, stepToward } from "../src/index";
const engine = createEngine([castleMod]);
const days = +(process.argv[2] ?? 7), seed = +(process.argv[3] ?? 1);
let s: GameState = engine.init(seed);
const t = (k: string, p?: Record<string, string | number>) => (castleRu[k] ?? k).replace(/\{(\w+)\}/g, (_, n) => String(p?.[n] ?? n));
const count: Record<string, number> = {};
let logged = 0;
const find = (as: Action[], type: string, test?: (a: Action) => boolean) => as.find((a) => a.type === type && (!test || test(a)));
while (s.time.day <= days) {
  const as = engine.listActions(s), S = cs(s), hour = Math.floor(s.time.minute / 60);
  const p = S.prompt;
  if (p?.kind === "approach") count[`visit ${p.who}`] = (count[`visit ${p.who}`] ?? 0) + 1;
  const a =
    find(as, "castle/ok") ?? find(as, "castle/case") ?? find(as, "castle/council", (x) => x.payload!.how === "yes") ?? find(as, "castle/scene", (x) => x.payload!.do === "done") ?? find(as, "castle/scene", (x) => x.payload!.do === "go") ?? find(as, "castle/scene") ?? find(as, "castle/offer", (x) => x.payload!.how === "sign") ?? find(as, "castle/answer", (x) => x.payload!.how === "yield") ?? find(as, "castle/continue", (x) => x.payload!.how === "continue") ??
    (hour >= 22 || hour < 5 ? find(as, "castle/sleep") ?? find(as, "castle/go", (x) => x.payload!.to === stepToward(cs(s).eco.chambers, s.where[HERO]!, "bedchamber")) : undefined) ??
    find(as, "castle/work", (x) => x.payload!.task !== "rest") ?? (s.where[HERO] !== "study" && hour < 22 ? find(as, "castle/go", (x) => x.payload!.to === stepToward(cs(s).eco.chambers, s.where[HERO]!, "study")) : undefined) ?? find(as, "castle/wait", (x) => x.payload!.minutes === 60) ?? as[0]!;
  s = engine.dispatch(s, a);
  for (const l of s.log.slice(logged > s.log.length ? 0 : logged)) {
    const kind = l.key.split(".").filter((x) => !HEROINES.includes(x as never)).slice(0, 3).join(".");
    count[kind] = (count[kind] ?? 0) + 1;
    if (s.time.day <= 1) console.log(`д${l.day} ${String(Math.floor(l.minute / 60)).padStart(2, "0")}:${String(l.minute % 60).padStart(2, "0")}  ${t(l.key, l.params)}`);
  }
  logged = s.log.length;
}
const S = cs(s);
console.log("\nза", days, "дней:", JSON.stringify(count, null, 0));
console.log("лорд:", { arousal: Math.round(S.hero.arousal), daysDry: S.hero.daysDry, coin: S.hero.coin, name: Math.round(S.hero.name) });
console.log("уговор:", HEROINES.map((h) => `${h}: ${S.contract.clauses.filter((c) => c.her === h).map((c) => c.id + (c.until ? "*" : "")).join(",")}`).join(" | "));
console.log("вычеркнуто:", S.contract.struck.length, "приписок:", S.contract.notes.length);
for (const id of HEROINES) console.log(id, { desire: Math.round(S.her[id].desire), mood: Math.round(S.her[id].mood), power: S.her[id].power, favor: S.her[id].favor, remembered: S.her[id].remembered });
