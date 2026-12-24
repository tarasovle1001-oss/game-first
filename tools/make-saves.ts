// [24.12] Saves at the moments worth looking at in the browser: a game with a wife far enough gone is played by a bot, and the first
// time each moment comes up the state is written out (the UI resumes a save put into localStorage "test-city.resume": tools/ui-walk.py).
//   npx tsx tools/make-saves.ts outDir [days=21]
import { mkdirSync, writeFileSync } from "node:fs";
import { baseMod, bs, isDayOff } from "../packages/base/src";
import { createEngine, saveGame } from "../packages/core/src";
import type { Action, GameState } from "../packages/core/src";
import { cheatsMod } from "../packages/mods/cheats/src";
import { lovingStrategy } from "../packages/bots/src";
const [outDir = "saves", days = "21"] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const engine = createEngine([baseMod, cheatsMod]);
const has = (a: Action[], type: string, pred: (p: Record<string, unknown>) => boolean = () => true) => a.some((x) => x.type === type && pred((x.payload ?? {}) as Record<string, unknown>));
const MOMENTS: Record<string, (s: GameState, a: Action[]) => boolean> = {
  under_ask: (_s, a) => has(a, "base/under", (p) => p.do === "go"),
  under_table: (_s, a) => has(a, "base/under", (p) => p.do === "out"),
  hole_invite: (_s, a) => has(a, "base/hole"),
  tied_shift: (s, a) => !!(bs(s) as any).husband.tied && s.time.phase === "shift" && has(a, "base/tied"),
  tied_morning: (s) => !!(bs(s) as any).husband.tied && s.time.phase === "prep",
  her_game: (s) => !!(bs(s) as any).night?.her && /^(sph_|own_|oil_|bath_|feet_|hypno_|tie_bed|phone_|reward_|cum_|apron|kneel|chore|dilator)/.test((bs(s) as any).night.her.kind),
  evening_free: (s, a) => s.time.phase === "night" && has(a, "base/together") && ((bs(s) as any).power ?? 0) >= 30,
  sunday_date: (s) => s.time.phase === "prep" && isDayOff(s) && (bs(s) as any).sundayAsk === s.time.day,
  plug_shift: (s) => (bs(s) as any).plug?.day === s.time.day && s.time.phase === "shift",
  caged_morning: (s) => !!(bs(s) as any).husband.caged && s.time.phase === "prep",
  shop_adult: (s) => s.where["husband"] === "town.sexshop",
  shift_busy: (s) => s.time.phase === "shift" && ((bs(s) as any).shift?.visits?.length ?? 0) >= 4 && !!(bs(s) as any).encounter,
};
const done = new Set<string>();
let x = 9; const r = () => ((x = (x * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
for (const [mode, seed] of [["open", 20], ["hidden", 37], ["open", 54]] as const) {
  let s: GameState = structuredClone(engine.init(seed, { base: { preset: "hungry", mode } as never }));
  const b0 = bs(s) as any; b0.power = 60; b0.powerMorning = 60; b0.heroine.traits.openness = 80; b0.heroine.traits.fidelity = 25; b0.husband.trance = 3;
  b0.items = { sleeping_pills: 6, enhancer_gel: 4, arousal_drops: 4, dilator_set: 1, hypno_book: 1 }; b0.money += 800;
  let moves = 0;
  while (s.time.day <= +days && moves++ < 60000 && done.size < Object.keys(MOMENTS).length) {
    const a = engine.listActions(s); if (!a.length) break;
    for (const [name, test] of Object.entries(MOMENTS)) if (!done.has(name) && test(s, a)) { done.add(name); writeFileSync(`${outDir}/${name}.json`, saveGame(s, engine)); console.log(`${name}: ${mode} seed ${seed}, day ${s.time.day} ${s.time.phase} ${Math.floor(s.time.minute / 60) % 24}:${String(s.time.minute % 60).padStart(2, "0")}`); }
    const und = a.filter((q) => q.type === "base/under" && q.payload?.do === "go"); const hole = a.filter((q) => q.type === "base/hole");
    const town = moves % 400 === 0 ? a.find((q) => q.type === "core/move" && q.payload?.to === "town.square") ?? a.find((q) => q.type === "core/move" && q.payload?.to === "town.sexshop") : undefined;
    s = engine.dispatch(s, town ?? und[0] ?? (hole.length && r() < 0.6 ? hole[0] : undefined) ?? lovingStrategy(a, s, r) ?? a[0]!);
    if (s.where["husband"] === "town.square" && r() < 0.5) { const go = engine.listActions(s).find((q) => q.type === "core/move" && q.payload?.to === "town.sexshop"); if (go) s = engine.dispatch(s, go); }
  }
}
console.log(`missing: ${Object.keys(MOMENTS).filter((k) => !done.has(k)).join(", ") || "-"}`);
