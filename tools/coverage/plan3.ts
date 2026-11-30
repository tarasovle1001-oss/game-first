// [2026-12-01 Claude] Gen2 plan: what the game asks for and the alpha pack does not have exactly (bots-want.json from
// tools/bots-themes.ts with a pack), plus the new things of 30.11-01.12 (toys in 8 sizes, her_shower). Local helper.
//   pnpm tsx tools/coverage/plan3.ts <bots-want.json> <alpha1_stems.txt> [outDir=/tmp/gen2]
//   -> ctx_gen2.json (key -> title, prompt), keys_gen2_<frames>.json (Anima, by frames per key), moss_gen2.json (scenes of three+), plan_gen2.txt
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { promptFor } from "../../packages/base/src";
import type { SceneDesc } from "../../packages/core/src";

const [wantF = "bots-want.json", stemsF = "/tmp/alpha1_stems.txt", OUT = "/tmp/gen2"] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const want: { key: string; n: number; kind: string }[] = JSON.parse(readFileSync(wantF, "utf8"));
const have = new Map<string, number>();
for (const s of readFileSync(stemsF, "utf8").split(/\r?\n/).filter(Boolean)) have.set(s, (have.get(s) ?? 0) + 1);
const stem = (key: string) => key.replace(/\//g, "__").replace(/\*/g, "any");
const RU = Object.fromEntries([...readFileSync("packages/base/locales/ru.yaml", "utf8").matchAll(/^scene\.([a-z0-9_]+): "(.*)"$/gm)].map((m) => [m[1], m[2]]));
const title = (id: string) => RU[id] ?? RU[id.replace(/^came_/, "")] ?? id;

/** A key back into a scene description (the generator writes the prompt from it, as the game would). */
const descOf = (key: string): SceneDesc => {
  const [type, roles, room, tagStr = ""] = key.split("/");
  const tags = Object.fromEntries(tagStr.split(",").filter(Boolean).map((p) => [p.slice(0, p.indexOf("=")), p.slice(p.indexOf("=") + 1)]));
  return { type: type!, location: room === "*" ? "any" : room!, participants: roles!.split("+").map((r) => ({ id: r === "wife" || r === "husband" ? r : `${r}1`, role: r })), tags };
};
// scenes of three with her husband, the 69s and four men: MOSS (Anima cannot hold the people apart)
const MOSS = (key: string) => /^(came_)?join_|^(patron_)?sixty_nine\//.test(key) || /men=[3-9]/.test(key) || /patron3/.test(key);
// scenes not drawn on purpose (merged, cut in the alpha, insert only)
const SKIP = new Set(["idle", "talk", "portrait", "body_shot", "table_sit", "deal", "join_dp", "join_hold", "join_two_mouths", "came_join_dp", "came_join_hold", "came_join_two_mouths", "group_airtight"]);

// Alexey's questionnaire (scene_axes_answers.md): "enough" - drawn only where the game has no picture of it at all (portrait), not for a closer key
const ENOUGH = new Set(["group_oral_hand", "group_after", "kissing", "night_awake", "patron_blowjob", "patron_breast_play", "patron_cunnilingus", "patron_chatting", "patron_fingering", "patron_groping", "patron_handjob", "patron_grinding", "patron_lap_dance", "patron_thigh_job", "patron_titfuck", "patron_touching", "serving", "sex", "striptease", "him_hug"]);
const ctx: Record<string, { title: string; prompt: string; views: number; fallback?: true }> = {};
const anima: Record<number, string[]> = {};
const moss: { key: string; n: number; frames: number }[] = [];
const report: string[] = [];
const add = (key: string, frames: number, views: number, why: string) => {
  if (ctx[key] || frames <= 0) return;
  const d = descOf(key);
  ctx[key] = { title: title(d.type), prompt: promptFor(d).positive, views, fallback: true }; // fallback: gen.mjs takes keys the game plan file does not list
  if (MOSS(key)) moss.push({ key, n: views, frames });
  else (anima[frames] ??= []).push(key);
  report.push(`${why}\t${frames}\t${views}\t${key}`);
};

// 1. what the bots asked for and the pack has no exact frame of: the more it is seen, the more frames
let fromBots = 0;
for (const w of want) {
  const type = w.key.split("/")[0]!;
  if (SKIP.has(type) || w.n < 5 || (ENOUGH.has(type) && w.kind !== "portrait")) continue;
  if (have.has(stem(w.key))) continue;
  const frames = w.n >= 60 ? 3 : w.n >= 15 ? 2 : 1;
  add(w.key, frames, w.n, w.kind === "portrait" ? "portrait" : "near");
  fromBots++;
}
// 2. toys in 8 sizes: every class for the toy scenes (the pack has old classes renamed to 2/3/5/7)
const TOY = ["dildo_him/husband+wife/home.bedroom/", "came_dildo_him/husband+wife/home.bedroom/", "her_shop_toy/wife/town.sexshop/face=aroused,outfit=fitted,", "detail_toy_v/wife/*/bare=all,gape=0,outfit=naked,", "detail_toy_a/wife/*/bare=all,gape=0,outfit=naked,"];
for (const t of TOY) for (let c = 1; c <= 8; c++) {
  const key = `${t}tsize=${c}`;
  if (!have.has(stem(key))) add(key, 2, 0, "toy8");
}
// 3. her shower on her own (new scene)
for (const face of ["plain", "happy", "aroused"]) add(`her_shower/wife/home.bathroom/bare=all,face=${face},outfit=naked`, 3, 0, "new");

writeFileSync(`${OUT}/ctx_gen2.json`, JSON.stringify(ctx));
for (const [f, keys] of Object.entries(anima)) writeFileSync(`${OUT}/keys_gen2_${f}.json`, JSON.stringify(keys));
writeFileSync(`${OUT}/moss_gen2.json`, JSON.stringify(moss));
// one keys file + frames per key + the round spec (round.mjs spec_gen2.json; renting the machine is a separate step)
const all = Object.entries(anima).flatMap(([f, keys]) => keys.map((k) => [k, +f] as const));
writeFileSync(`${OUT}/keys_gen2.json`, JSON.stringify(all.map(([k]) => k)));
writeFileSync(`${OUT}/keysper_gen2.json`, JSON.stringify(Object.fromEntries(all)));
writeFileSync(`${OUT}/spec_gen2.json`, JSON.stringify({ name: "gen2", box: "g2", seed0: 5600000, chunk: 400, gen: "--per 2 --keysonly keys_gen2.json --keysper keysper_gen2.json --plan plan-b61.json --ctx ctx_gen2.json" }));
const frames = Object.entries(anima).reduce((a, [f, k]) => a + +f * k.length, 0);
const byScene = new Map<string, number>();
for (const [f, keys] of Object.entries(anima)) for (const k of keys) byScene.set(k.split("/")[0]!, (byScene.get(k.split("/")[0]!) ?? 0) + +f);
const head = [`gen2: Anima ${frames} frames, ${Object.values(anima).flat().length} keys (${Object.entries(anima).map(([f, k]) => `${f}x${k.length}`).join(" ")}); MOSS ${moss.length} keys; from bots ${fromBots}`, "", "by scene (Anima frames):", ...[...byScene].sort((a, b) => b[1] - a[1]).map(([s, n]) => `  ${s}\t${n}`), "", "why\tframes\tviews\tkey"];
writeFileSync(`${OUT}/plan_gen2.txt`, [...head, ...report].join("\n") + "\n");
console.log(head[0]);
