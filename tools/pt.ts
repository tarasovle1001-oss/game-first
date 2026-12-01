// Playtest probe: plays a stretch of a recorded playtest and prints, move by move, what was on screen and behind it.
//   npx tsx tools/pt.ts notes.txt <from> <to> [save.json]
// Without a save the record is replayed from its start (same build as the record). With a save (written by
// tools/replay.ts notes.txt <from> out.json on the build of the record) the stretch is played on the current code:
// moves the code no longer offers are skipped with a "!" - this is how a fix is checked on the very spot of a note.
import { readFileSync } from "node:fs";
import { baseLocales, baseMod, bs, clockText, pictureFrames, renderLog } from "../packages/base/src";
import { cheatsLocales, cheatsMod } from "../packages/mods/cheats/src";
import { createEngine, createTranslator, loadGame } from "../packages/core/src";
import type { Action, GameState } from "../packages/core/src";

const [file, fromArg, toArg, save] = process.argv.slice(2);
const text = readFileSync(file!, "utf8");
const journal = JSON.parse(text.slice(text.indexOf("=== replay ===") + 14).trim().split("\n")[0]!) as { base: { seed: number; setup?: unknown }; actions: Action[] };
const mods = [baseMod, cheatsMod];
const engine = createEngine(mods);
const t = createTranslator({ en: [baseLocales.en!, cheatsLocales.en ?? {}], ru: [baseLocales.ru!, cheatsLocales.ru ?? {}] }, "ru");
const from = Number(fromArg), to = Number(toArg);
let s: GameState = save ? loadGame(readFileSync(save, "utf8"), mods).state : engine.init(journal.base.seed, journal.base.setup ? { base: journal.base.setup as never } : undefined);
const same = (a: Action, b: Action) => a.type === b.type && JSON.stringify(a.payload ?? {}) === JSON.stringify(b.payload ?? {});
for (let i = save ? from : 0; i < Math.min(to, journal.actions.length); i++) {
  const a = journal.actions[i]!;
  const ok = engine.listActions(s).some((x) => same(x, a));
  if (i >= from) console.log(`\n#${i + 1} ${ok ? "" : "(not in the list) "}${a.type} ${JSON.stringify(a.payload ?? {})}`);
  try { s = engine.dispatch(s, a); } catch (e) { console.log(`   ! refused: ${(e as Error).message.slice(0, 120)}`); continue; }
  if (i < from) continue;
  const b = bs(s) as unknown as Record<string, any>;
  const sv = { ...s, mods: { ...s.mods, base: { ...b, viewAll: true } } } as GameState;
  const sc = engine.currentScene(sv);
  const fr = sc ? pictureFrames(sv, sc) : undefined;
  console.log(`   ${s.time.day} ${clockText(s.time.minute)} ${s.time.phase} | она ${s.where.wife} ты ${s.where.husband} | сцена ${sc?.type}@${sc?.location} [${(sc?.participants ?? []).map((p) => p.role).join("+")}] ${JSON.stringify(sc?.tags ?? {})} | вставки ${(fr?.details ?? []).map((d) => d.type.replace("detail_", "")).join(",")}`);
  const st: Record<string, unknown> = {};
  if (b.night) st.night = { ...b.night, sex: b.night.sex && { act: b.night.sex.act, lead: b.night.sex.lead, his: Math.round(b.night.sex.his ?? 0), hers: Math.round(b.night.sex.hers ?? 0), came: b.night.sex.came, herCame: b.night.sex.herCame } };
  if (b.encounter) st.enc = { act: b.encounter.act, patron: b.encounter.patron, loc: b.encounter.loc, men: b.encounter.men?.length };
  if (b.shift) st.shift = { fin: b.shift.fin, show: b.shift.show, meet: b.shift.meet, attend: b.shift.attend, tick: b.shift.tick };
  if (b.glance) st.glance = b.glance;
  if (b.solo) st.solo = b.solo;
  if (b.day?.her) st.her = b.day.her;
  console.log(`   ${JSON.stringify(st).slice(0, 700)}`);
  for (const e of s.log.filter((e) => e.turn === s.turn)) console.log(`   ${e.tags?.includes("unseen") ? "*" : " "} [${e.key}] ${renderLog(e, t, "ru").slice(0, 160)}`);
}
