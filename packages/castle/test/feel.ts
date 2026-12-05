// pnpm exec tsx packages/castle/test/feel.ts [days=10] [seeds=4] [dump]: how the game feels to a player like Alexey (06.12: "too many lines, they barge in
// during sex with another, empty outside sex"). A bot that starts on a clean contract, works, walks, talks, yields to 70% of visits and clicks "go" in scenes.
// Prints per day: visits, how many came right after the last scene, walk-ins, scenes, lines per scene click, lines per report; with "dump" - one scene as text.
import { createEngine, makeRng, type Action, type GameState } from "@tc/core";
import { castleMod, castleRu, cs, HERO, stepToward } from "../src/index";
const engine = createEngine([castleMod]);
const days = +(process.argv[2] ?? 10), seeds = +(process.argv[3] ?? 4), dump = process.argv[4] === "dump";
const t = (k: string, p?: Record<string, string | number>) => (castleRu[k] ?? "??" + k).replace(/\{(\w+?)([GDA]?)\}/g, (_, n: string, c: string) => { const v = p?.[n] ?? p?.[n + c]; return typeof v === "string" && v in castleRu ? castleRu[c ? `${v}.${c}` : v] ?? castleRu[v]! : String(v ?? n); });
const tot: Record<string, number> = {};
const hist: Record<string, number> = {};
let dumped = 0;
for (let seed = 1; seed <= seeds; seed++) {
  let s: GameState = engine.init(seed, { contract: "clean", name: "Иван", red: "", start: "fresh" });
  const rng = makeRng({ rng: seed * 77 });
  const c: Record<string, number> = {};
  const inc = (k: string, n = 1) => ((c[k] = (c[k] ?? 0) + n), (tot[k] = (tot[k] ?? 0) + n));
  let goal = "study", guard = 0, lastSceneEnd = -1e9, sceneLog: string[] = [], inSceneBefore = false;
  while (s.time.day <= days && guard++ < 40000) {
    const as = engine.listActions(s), S = cs(s), hour = Math.floor(s.time.minute / 60), at = s.where[HERO]!;
    const f = (type: string, p?: (a: Action) => boolean) => as.find((a) => a.type === type && (!p || p(a)));
    const go = (room: string) => { const to = stepToward(S.eco.chambers, at, room); return to ? f("castle/go", (x) => x.payload!.to === to) : undefined; };
    const pr = S.prompt;
    if (pr?.kind === "approach") {
      inc("visits");
      if (S.now - lastSceneEnd < 60) inc("visit <60 min after a scene");
      if ((pr as { waited?: boolean }).waited) inc("visit after waiting");
    }
    let a: Action | undefined =
      f("castle/ok") ?? f("castle/case") ?? f("castle/council", (x) => x.payload!.how === "auto") ?? f("castle/game") ?? f("castle/walkin", (x) => x.payload!.how === "leave") ??
      f("castle/answer", (x) => x.payload!.how === (rng.chance(0.7) ? "yield" : "later")) ?? f("castle/answer") ?? f("castle/offer", (x) => x.payload!.how === (rng.chance(0.5) ? "sign" : "decline")) ??
      f("castle/scene", (x) => x.payload!.do === "done") ?? f("castle/scene", (x) => x.payload!.do === "go") ?? f("castle/scene") ?? f("castle/solo", (x) => x.payload!.do === "cum") ?? f("castle/solo") ?? f("castle/bound") ?? f("castle/continue", (x) => x.payload!.how === "continue");
    if (!a && (hour >= 22 || hour < 6)) a = f("castle/sleep") ?? go("bedchamber");
    if (!a && rng.chance(0.08)) a = f("castle/talk");
    if (!a) {
      if (at === goal) {
        a = f("castle/work", (x) => ["letters", "court", "herbs", "duo_marta", "duo_ingrid", "duo_lissa", "duo_veda", "duo_isolde", "guests"].includes(x.payload!.task as string));
        if (!a) goal = rng.pick(["study", "hall", "yard", "kitchen", "infirmary", "guardroom"]);
      }
      a ??= go(goal) ?? f("castle/wait");
    }
    a ??= as[rng.int(0, as.length - 1)]!;
    if (pr?.kind === "approach" && a.type !== "castle/answer") throw new Error("approach not answered");
    const n0 = s.log.length;
    s = engine.dispatch(s, a);
    const T = cs(s);
    if (a.type === "castle/scene" && T.scene) {
      const n = T.scene.lines.length;
      inc("scene clicks"); inc("scene lines", n);
      hist[`${Math.min(n, 6)} lines`] = (hist[`${Math.min(n, 6)} lines`] ?? 0) + 1;
      if (dump && dumped < 4) sceneLog.push(`[${T.now - T.scene.started} мин, возб ${Math.round(T.hero.arousal)}, ${T.scene.act}] ${a.payload!.do}:\n` + T.scene.lines.map((l) => "   " + t(l.key, l.params)).join("\n"));
    }
    if (inSceneBefore && !T.scene) { lastSceneEnd = T.now; inc("scenes"); if (dump && dumped < 4 && sceneLog.length > 4) (console.log("=== scene", dumped + 1, "\n" + sceneLog.join("\n")), (dumped += 1)); sceneLog = []; }
    inSceneBefore = !!T.scene;
    for (const l of s.log.slice(n0)) {
      if (l.key.startsWith("enters.")) inc("walk-ins into a scene");
      if (/missed_busy|missed\.[a-z]+\.busy|missed\.wait/.test(l.key)) inc("came while busy");
      if (l.key === "sc.moved") inc("taken to a quiet room");
    }
    if (T.prompt?.kind === "report") (inc("reports"), inc("report lines", T.prompt.lines.length));
  }
  console.log(`seed ${seed}: ${JSON.stringify(Object.fromEntries(Object.entries(c).map(([k, v]) => [k, +(v / days).toFixed(1)])))} per day`);
}
console.log("TOTAL per day:", JSON.stringify(Object.fromEntries(Object.entries(tot).map(([k, v]) => [k, +(v / days / seeds).toFixed(2)]))));
console.log("lines per scene click:", JSON.stringify(hist), "avg", (tot["scene lines"]! / tot["scene clicks"]!).toFixed(2), "| per report:", (tot["report lines"]! / tot["reports"]!).toFixed(2));
