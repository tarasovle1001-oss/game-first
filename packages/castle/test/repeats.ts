// [2026-12-12 night, Claude] pnpm exec tsx packages/castle/test/audit.ts <packlist> [games=6] [days=6]: the bot plays like play.ts; on every scene beat it resolves
// castle-159: repeats inside one scene - keys said again in a later moment of the same scene. Usage: npx tsx packages/castle/test/repeats.ts x 6 6
// the frame the screen would show (same rules as castle-ui Pic: pinned "!" key, finish/peak frames, dress filter) and flags beats where the picture misses the scene.
import { createEngine, makeRng, type Action, type GameState } from "@tc/core";
import { castleMod, cs, HERO, stepToward } from "../src/index";
import { ru } from "../src/locale/ru";
import { voiceRu } from "../src/locale/voice";
const engine = createEngine([castleMod]);
const games = +(process.argv[3] ?? 6), days = +(process.argv[4] ?? 6);
let curId = "", seenK = new Map<string, number>(), step = 0, lastLines: unknown = null; const rep = new Map<string, number>(), ex = new Map<string, string>();
for (let g = 1; g <= games; g++) {
  let s: GameState = engine.init(g * 7 + 1, { contract: g % 3 === 0 ? "clean" : g % 3 === 1 ? "open" : "clean", name: "Иван", red: "", start: "fresh" });
  const rng = makeRng({ rng: g * 13 }); let guard = 0;
  while (s.time.day <= days && guard++ < 6000) {
    const as = engine.listActions(s), S = cs(s), p = S.prompt, sc = S.scene, hour = Math.floor(s.time.minute / 60), at = s.where[HERO]!;
    const f = (type: string, pr?: (a: Action) => boolean) => as.find((a) => a.type === type && (!pr || pr(a)));
    const go = (room: string) => { const to = stepToward(S.eco.chambers, at, room); return to ? f("castle/go", (x) => x.payload!.to === to) : undefined; };
    if (sc) {
      const id = `${g}|${sc.started}|${sc.who}`;
      if (id !== curId) { curId = id; seenK = new Map(); }
      if (sc.lines !== lastLines) { lastLines = sc.lines; step++;
        for (const l of sc.lines) { const prev = seenK.get(l.key); if (prev !== undefined && prev !== step) { rep.set(l.key, (rep.get(l.key) ?? 0) + 1); if (!ex.has(l.key)) ex.set(l.key, `${sc.who} ${sc.act}`); } seenK.set(l.key, step); }
      }
    }
    let a: Action | undefined;
    if (p?.kind === "report") a = f("castle/ok");
    else if (p?.kind === "approach") a = f("castle/answer", (x) => x.payload!.how === (rng.chance(0.8) ? "yield" : "later")) ?? f("castle/answer");
    else if (p?.kind === "offer") a = f("castle/offer", (x) => x.payload!.how === (rng.chance(0.7) ? "sign" : "decline"));
    else if (p?.kind === "solo") a = f("castle/solo", (x) => x.payload!.do === "cum") ?? f("castle/solo", (x) => x.payload!.do === "fast");
    else if (p) a = rng.pick(as);
    else if (sc) {
      const extra = as.filter((x) => x.type === "castle/scene" && ["kiss", "dirty", "tender", "slower", "faster", "take", "act"].includes(String(x.payload!.do)));
      a = (sc.lead === "him" ? f("castle/scene", (x) => x.payload!.do === "cum") ?? (rng.chance(0.3) ? f("castle/scene", (x) => x.payload!.do === "give") : undefined) : undefined) ?? (rng.chance(0.3) ? f("castle/scene", (x) => x.payload!.do === "cuddle") : undefined) ?? f("castle/scene", (x) => x.payload!.do === "done") ?? (extra.length && rng.chance(0.3) ? rng.pick(extra) : f("castle/scene", (x) => x.payload!.do === "go")) ?? as[0];
    } else if (hour >= 23 || hour < 6) a = f("castle/sleep") ?? go("bedchamber");
    else {
      const own = as.filter((x) => !["castle/go", "castle/ask", "castle/strike", "castle/eco", "castle/wait", "castle/cheat", "castle/sleep", "castle/breather", "castle/decor"].includes(x.type));
      const rooms = ["study", "hall", "kitchen", "courtyard", "infirmary", "pantry", "guard", "isolde", "gallery", "bedchamber", "bath", "library"];
      if (own.length && rng.chance(0.65)) a = rng.pick(own);
      else a = go(rng.pick(rooms)) ?? f("castle/wait", (x) => x.payload!.minutes === 15);
    }
    s = engine.dispatch(s, a ?? as[0]!);
  }
}
const top = [...rep.entries()].sort((a, b) => b[1] - a[1]).slice(0, 40);
const R = { ...(ru as Record<string, string>), ...voiceRu };
for (const [k, n] of top) console.log(`${n}\t${k}\t${ex.get(k)}\t${(R[k] ?? "").slice(0, 80)}`);

