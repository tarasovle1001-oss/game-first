// pnpm exec tsx packages/castle/test/pack-keys.ts : every picture key the game can ask a pack for, with how the game uses it.
// A pack is a folder `pack` next to index.html with files `<key>.png` (more frames `<key>~2..6.png`, finish frames `<key>~cum.png`, `~cum2.png`); what is missing falls back to a portrait and then to the plain card.
import { ACTS, HEROINES, SHEET_ID } from "../src/index";
const sheet = (a: string) => SHEET_ID[a] ?? a;
const rows: string[] = [];
for (const h of HEROINES) for (const k of ["work", "nude", "rest", "gift", "wants_him", "her_solo"]) rows.push(`${h}_${k}\tпортрет`);
for (const h of HEROINES) for (const a of ACTS) if (!a.only || a.only === h) rows.push(`${h}_${sheet(a.id)}\t${a.group ? "вдвоём на одного" : "акт"}`);
for (const k of ["spill", "exam", "spar", "spank", "dress", "echo", "bath", "wager", "toy_test", "waiting"]) rows.push(`y_${k}\tдве героини без него`);
console.log(rows.join("\n"));
console.error(`всего ключей: ${rows.length}`);
