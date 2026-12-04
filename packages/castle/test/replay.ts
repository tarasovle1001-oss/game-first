// Plays a castle playtest again, move for move, from the report file the game saves (the moves are at its end, after "=== replay ===").
//   pnpm exec tsx packages/castle/test/replay.ts castle-notes-castle-5.txt            every note: where it was and the last lines of the chronicle
//   pnpm exec tsx packages/castle/test/replay.ts castle-notes-castle-5.txt 412        stop after move 412 ("запись 412" in a note) and print that moment
//   pnpm exec tsx packages/castle/test/replay.ts castle-notes-castle-5.txt 412 out.json   ... and write a save of that moment
// The same build must be checked out: a move the code no longer offers stops the replay with a message.
import { readFileSync, writeFileSync } from "node:fs";
import { createEngine, saveGame, type Action, type GameState } from "@tc/core";
import { castleMod, castleRu, cs, HEROINES } from "../src/index";

const [file, stopArg, out] = process.argv.slice(2);
if (!file) throw new Error("usage: replay.ts report.txt [move] [out.json]");
const text = readFileSync(file, "utf8");
const at = text.indexOf("=== replay ===");
if (at < 0) throw new Error("no move record in this file");
const journal = JSON.parse(text.slice(at + "=== replay ===".length).trim().split("\n")[0]!) as { build: string; base: { seed: number; setup: Record<string, string> }; actions: Action[] };
const engine = createEngine([castleMod]);
const t = (k: string, p?: Record<string, string | number>) => (castleRu[k] ?? k).replace(/\{(\w+?)([GDA]?)\}/g, (_, n: string, c: string) => { const v = p?.[n] ?? p?.[n + c]; return typeof v === "string" && v in castleRu ? castleRu[c ? `${v}.${c}` : v] ?? castleRu[v]! : String(v ?? n); });
const notesEnd = text.indexOf("\n\n===", text.indexOf("=== notes") + 5);
const marks = [...text.slice(0, notesEnd < 0 ? at : notesEnd).matchAll(/запись (\d+) \|[^\n]*\n(?: {2}[^\n]*\n)* {2}([^\n]*)/g)].map((m) => ({ n: Number(m[1]), note: m[2]! }));
const stops = stopArg ? [{ n: Number(stopArg), note: "" }] : marks;
const show = (s: GameState, n: number, note: string) => {
  const S = cs(s);
  console.log(`\n--- запись ${n}: день ${s.time.day}, ${String(Math.floor(s.time.minute / 60)).padStart(2, "0")}:${String(s.time.minute % 60).padStart(2, "0")}${note ? ` | заметка: ${note}` : ""}`);
  console.log(`он: возбуждение ${Math.round(S.hero.arousal)}, дней ${S.hero.daysDry}, монет ${S.hero.coin}; ${S.scene ? `сцена с ${S.scene.who} (${S.scene.act}, ${S.scene.phase})` : S.prompt ? `вопрос ${S.prompt.kind}` : "свободен"}`);
  console.log(HEROINES.map((h) => `${h}: жел ${Math.round(S.her[h].desire)} настр ${Math.round(S.her[h].mood)} благ ${S.her[h].favor} власть ${S.her[h].power}`).join(" | "));
  for (const l of s.log.slice(-8)) console.log(`  д${l.day} ${t(l.key, l.params)}`);
  const bad = engine.checkInvariants(s);
  if (bad.length) console.log("! инварианты:", bad.join("; "));
};
console.log(`build ${journal.build}, seed ${journal.base.seed}, setup ${JSON.stringify(journal.base.setup)}, moves ${journal.actions.length}, notes ${marks.length}`);
let s = engine.init(journal.base.seed, journal.base.setup);
for (let i = 0; i < journal.actions.length; i++) {
  for (const m of stops) if (m.n === i) show(s, i, m.note);
  if (stopArg && Number(stopArg) === i) break;
  try {
    s = engine.dispatch(s, journal.actions[i]!);
  } catch (e) {
    console.log(`\n! move ${i} does not replay (${JSON.stringify(journal.actions[i])}): ${(e as Error).message}`);
    break;
  }
}
for (const m of stops) if (m.n >= journal.actions.length) show(s, m.n, m.note);
if (out) (writeFileSync(out, saveGame(s, engine)), console.log(`save written to ${out}`));
