// [24.12] What the player reads too often: for a 30-day game, the lines that come up most, with how many wordings each has.
//   npx tsx tools/repeats.ts [days=30] [preset=curious] [mode=open]
import { baseLocales, baseMod, renderLog } from "../packages/base/src";
import { createEngine, createTranslator } from "../packages/core/src";
import { lovingStrategy } from "../packages/bots/src";
const [days = "30", preset = "curious", mode = "open"] = process.argv.slice(2);
const engine = createEngine([baseMod]);
const t = createTranslator({ en: [baseLocales.en!], ru: [baseLocales.ru!] }, "ru");
let x = 3; const r = () => ((x = (x * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
let s = engine.init(41, { base: { preset, mode } as never });
const byKey = new Map<string, { n: number; texts: Map<string, number>; days: Set<number> }>(); let last = -1;
while (s.time.day <= +days) {
  const a = engine.listActions(s); s = engine.dispatch(s, lovingStrategy(a, s, r) ?? a[0]!);
  for (const e of s.log) if (e.turn > last) {
    if (mode === "hidden" && e.tags?.includes("unseen")) continue; // what he does not read does not repeat for him
    const k = e.key.replace(/#\d+$/, ""); const v = byKey.get(k) ?? { n: 0, texts: new Map(), days: new Set() }; byKey.set(k, v);
    const text = renderLog(e, t, "ru").replace(/[А-ЯЁ][а-яё]+/g, "X").replace(/\d+/g, "N"); v.n++; v.texts.set(text, (v.texts.get(text) ?? 0) + 1); v.days.add(e.day);
  }
  last = s.turn;
}
const skip = /^log\.(phase|summary|supplies|repay|morning\.(slept|day)|shift\.end|hotel|patron|lodger\.goes|lodger\.back|day\.(start|side_job|flyers|clean)|dayoff|rent|sleep|loan)/;
const rows = [...byKey.entries()].filter(([k]) => !skip.test(k)).map(([k, v]) => ({ k, n: v.n, wordings: v.texts.size, top: Math.max(...v.texts.values()), days: v.days.size })).sort((p, q) => q.top - p.top);
console.log("times the single most frequent wording was read | key | all | wordings seen");
for (const r of rows.slice(0, 45)) console.log(`${String(r.top).padStart(4)}  ${r.k.padEnd(44)} all ${String(r.n).padStart(4)}  wordings ${r.wordings}`);
