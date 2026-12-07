// pnpm exec tsx packages/castle/test/stats.ts [days=14] [seeds=4] [contract=living]: 07.12 (playtest 77, E): who comes how often,
// and how each heroine ends her scenes - how often she lets him come. The same player as play.ts (yields 75% of visits, signs half the offers).
import { createEngine, makeRng, type Action, type GameState } from "@tc/core";
import { castleMod, cs, HERO, HEROINES, stepToward } from "../src/index";
const engine = createEngine([castleMod]);
const days = +(process.argv[2] ?? 14), seeds = +(process.argv[3] ?? 4), contract = process.argv[4] ?? "living";
const visits: Record<string, number> = {}, scenes: Record<string, number> = {}, ends: Record<string, Record<string, number>> = {};
const CAME = ["full", "early", "handsfree", "own"];
for (let seed = 1; seed <= seeds; seed++) {
  let s: GameState = engine.init(seed, { contract, name: "Иван", red: "", start: "fresh" });
  const rng = makeRng({ rng: seed * 13 });
  let guard = 0, lastPrompt = "", zero = 0;
  const seenSc = new Set<string>(), endedSc = new Set<string>();
  while (s.time.day <= days && guard++ < 20000) {
    const as = engine.listActions(s), S = cs(s), p = S.prompt, sc = S.scene, hour = Math.floor(s.time.minute / 60), at = s.where[HERO]!;
    const pk = p?.kind === "approach" ? `${p.who}:${S.now}` : "";
    if (pk && pk !== lastPrompt) visits[p!.kind === "approach" ? p!.who : ""] = (visits[(p as { who: string }).who] ?? 0) + 1;
    lastPrompt = pk;
    const id = sc ? `${sc.who}:${sc.started}` : "";
    if (sc && !seenSc.has(id)) seenSc.add(id), (scenes[sc.who] = (scenes[sc.who] ?? 0) + 1);
    if (sc && sc.phase === "after" && sc.end && !endedSc.has(id + sc.round)) { endedSc.add(id + sc.round); const e = (ends[sc.who] ??= {}); e[sc.end] = (e[sc.end] ?? 0) + 1; }
    zero = sc && sc.beats === 0 && !p ? zero + 1 : 0;
    if (zero === 40) console.log("STUCK", seed, s.time.day, s.time.minute, JSON.stringify({ who: sc!.who, act: sc!.act, lead: sc!.lead, phase: sc!.phase, mode: sc!.mode, watch: sc!.watch }), engine.listActions(s).map((x) => JSON.stringify(x.payload)).join(" "));
    const f = (type: string, pr?: (a: Action) => boolean) => as.find((a) => a.type === type && (!pr || pr(a)));
    const go = (room: string) => { const to = stepToward(S.eco.chambers, at, room); return to ? f("castle/go", (x) => x.payload!.to === to) : undefined; };
    let a: Action | undefined;
    if (p?.kind === "report") a = f("castle/ok");
    else if (p?.kind === "approach") a = f("castle/answer", (x) => x.payload!.how === (rng.chance(0.75) ? "yield" : "later")) ?? f("castle/answer");
    else if (p?.kind === "offer") a = f("castle/offer", (x) => x.payload!.how === (rng.chance(0.5) ? "sign" : "decline"));
    else if (p?.kind === "solo") a = f("castle/solo", (x) => x.payload!.do === "cum") ?? f("castle/solo", (x) => x.payload!.do === "fast");
    else if (p) a = rng.pick(as);
    else if (sc) a = f("castle/scene", (x) => x.payload!.do === "done") ?? (sc.lead === "him" ? f("castle/scene", (x) => x.payload!.do === "cum") ?? f("castle/scene", (x) => x.payload!.do === "give") : undefined) ?? f("castle/scene", (x) => x.payload!.do === "go") ?? as[0];
    else if (hour >= 23 || hour < 6) a = f("castle/sleep") ?? go("bedchamber");
    else {
      const own = as.filter((x) => !["castle/go", "castle/ask", "castle/strike", "castle/eco", "castle/wait", "castle/cheat", "castle/sleep", "castle/breather", "castle/brew", "castle/drink", "castle/cast", "castle/gift", "castle/decor"].includes(x.type));
      if (own.length && rng.chance(0.65)) a = rng.pick(own);
      else a = go(rng.pick(["study", "hall", "kitchen", "yard", "infirmary", "storeroom", "guardroom", "isolde_rooms", "gallery", "bedchamber"])) ?? f("castle/wait", (x) => x.payload!.minutes === 15);
    }
    s = engine.dispatch(s, a ?? as[0]!);
  }
}
const per = (n: number) => (n / (days * seeds)).toFixed(2);
console.log(`${seeds} игр x ${days} дней, контракт ${contract}`);
console.log("героиня | приходов в день | сцен в день | дала кончить | развязки");
for (const h of HEROINES) {
  const e = ends[h] ?? {}, tot = Object.values(e).reduce((x, y) => x + y, 0), came = CAME.reduce((x, k) => x + (e[k] ?? 0), 0);
  console.log(`${h} | ${per(visits[h] ?? 0)} | ${per(scenes[h] ?? 0)} | ${tot ? Math.round((came / tot) * 100) : 0}% из ${tot} | ${Object.entries(e).sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${v}`).join(", ")}`);
}
