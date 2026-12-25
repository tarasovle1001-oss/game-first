// [25.12] The generation plan: every key the game asked for and the pack did not have exactly (pic-audit.ts runs), most shown
// first, with the prompt that key gives. One row = one picture to draw; "share" is how much of all missing shows the list covers
// down to this row, so the cut can be made anywhere.
//   npx tsx tools/gen-plan.ts out.csv audit1.json [audit2.json ...]
import { readFileSync, writeFileSync } from "node:fs";
import { content, promptFor } from "../packages/base/src";
import type { SceneDesc } from "../packages/core/src";

const [out, ...audits] = process.argv.slice(2);
type Row = { n: number; scene: string; key: string; res: string; got?: string; diff?: string };
const by = new Map<string, Row>();
for (const f of audits) for (const r of [...JSON.parse(readFileSync(f, "utf8")).rows, ...JSON.parse(readFileSync(f, "utf8")).details] as Row[]) {
  if (r.res === "exact" || r.res === "split-by-design") continue;
  const o = by.get(r.key);
  if (o) o.n += r.n; else by.set(r.key, { ...r });
}
const parseKey = (key: string): SceneDesc => {
  const [type, roles, location, tagStr = ""] = key.split("/");
  const tags = Object.fromEntries(tagStr.split(",").filter(Boolean).map((x) => x.split("=") as [string, string]));
  return { type: type!, location: location!, participants: (roles === "none" ? [] : roles!.split("+")).map((r) => ({ id: r, role: r })), tags } as SceneDesc;
};
const q = (s: string) => `"${String(s ?? "").replace(/"/g, '""')}"`;
const rows = [...by.values()].sort((a, b) => b.n - a.n);
const total = rows.reduce((s, r) => s + r.n, 0);
let acc = 0, bad = 0;
const lines = ["shows,share,scene,now,differs,key,file,positive,negative"];
for (const r of rows) {
  acc += r.n;
  let pos = "", neg = "";
  try { const p = promptFor(parseKey(r.key)); pos = p.positive; neg = p.negative; } catch (e) { bad++; pos = `ERROR ${(e as Error).message}`; }
  lines.push([r.n, `${Math.round((acc / total) * 100)}%`, r.scene, r.res, q(r.diff ?? ""), q(r.key), q(r.key.replace(/\//g, "__")), q(pos), q(neg)].join(","));
}
// [25.12] old scenes no bot asked for in these runs (rare ends, the scenes of three with the husband): one key each, so they are not
// left out of a generation round - her naked in the room the scene happens in (the faces at the door: in her home clothes)
const asked = new Set<string>();
for (const f of audits) for (const r of JSON.parse(readFileSync(f, "utf8")).rows as (Row & { type: string })[]) { asked.add(r.type); asked.add(r.scene); }
const CUT = new Set(["join_take", "deal", "table_sit", "group_airtight", "group_spitroast_hand", "preview_face"]); // switched off in the game or never a picture of their own
let forced = 0;
for (const l of content.scenes as unknown as { id: string; like?: string; figures?: { role: string }[] }[]) {
  if (asked.has(l.id) || CUT.has(l.id) || (content.look.alias as Record<string, string>)[l.id] || l.id.startsWith("detail") || l.id.startsWith("tied_")) continue;
  const figs = l.figures ?? (content.scenes as unknown as { id: string; figures?: { role: string }[] }[]).find((x) => x.id === l.like)?.figures ?? [];
  const roles = [...new Set(figs.map((f) => f.role))].filter((r) => !/\d$/.test(r)).sort();
  if (!roles.length) continue;
  const door = l.id.startsWith("caught_him_");
  const room = /join/.test(l.id) ? "cafe.staff" : l.id === "bath_walkin" ? "home.bathroom" : "home.bedroom";
  const key = `${l.id}/${door ? "wife" : roles.join("+")}/${room}/${door ? `face=${l.id.slice(11)},outfit=homewear` : roles.includes("wife") ? "bare=all,outfit=naked" : ""}`.replace(/\/$/, "");
  let pos = "", neg = "";
  try { const p = promptFor(parseKey(key)); pos = p.positive; neg = p.negative; } catch (e) { bad++; pos = `ERROR ${(e as Error).message}`; }
  lines.push([0, "never asked", l.id, "forced", q(""), q(key), q(key.replace(/\//g, "__")), q(pos), q(neg)].join(","));
  forced++;
}
console.log(`forced keys for scenes no bot asked for: ${forced}`);
writeFileSync(out!, "\ufeff" + lines.join("\n"));
const byScene = new Map<string, number>();
for (const r of rows) byScene.set(r.scene, (byScene.get(r.scene) ?? 0) + 1);
console.log(`${rows.length} keys, ${total} missing shows, prompt errors ${bad}`);
console.log("keys by scene (top 15):", [...byScene.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, v]) => `${k} ${v}`).join(", "));
