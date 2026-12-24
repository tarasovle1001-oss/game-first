// [24.12] The whole picture flow, scene by scene: what the game asks for (key: scene, roles, room, tags), which scene is drawn
// for it (alias), the prompt that key gives, and whether the three agree. Reads the keys from pic-audit.ts runs (bots) and from
// play-walk-like forced lists, builds every prompt with promptFor, and flags:
//   NO_WORDS      the drawn scene has neither tags nor pose slots in prompt.yaml: the prompt is style + cast only
//   EMPTY_SLOT    a pose slot the picture needs is empty
//   NO_LAYOUT     no layout in scenes.yaml for the drawn scene (mannequin / region masks missing)
//   ROLE_KEY      a role in the key that the layout or the pose slots do not draw (or the other way round)
//   ROOM          the scene's own words name a place, and the key's room is another one
//   NUDE_OUTFIT   the scene is a bath / shower / sauna / oil one (by id or words) and the key carries clothes
//   NUDE_CLASH    the prompt says "completely nude" and names clothes too (or the other way round)
//   GARMENT       the scene's own words name a garment, and the outfit axis puts another outfit beside it
//   AXIS_WASTE    she is not drawn (only: [...] without wife) but the key still varies by her outfit / face
//   ALIAS_ROLES   the stand-in scene is drawn with other roles than the scene that asks for it
//   npx tsx tools/pic-flow.ts out.csv out.md audit1.json [audit2.json ...]
import { readFileSync, writeFileSync } from "node:fs";
import { content, promptFor } from "../packages/base/src";
import type { SceneDesc } from "../packages/core/src";

const [outCsv, outMd, ...audits] = process.argv.slice(2);
type Row = { n: number; scene: string; type: string; roles: string; key: string; res: string; ex: string };
const rows: Row[] = [];
for (const f of audits) { const a = JSON.parse(readFileSync(f, "utf8")); for (const r of a.rows as Row[]) rows.push(r); }

const P = content.prompt as any, L = content.look as any;
const layoutOf = (id: string): any => { const l = (content.scenes as any[]).find((x) => x.id === id); return l?.like ? { ...(content.scenes as any[]).find((x) => x.id === l.like), id } : l; };
const parseKey = (key: string): SceneDesc => {
  const [type, roles, location, tagStr = ""] = key.split("/");
  const tags: Record<string, string> = {}; for (const kv of tagStr.split(",").filter(Boolean)) { const i = kv.indexOf("="); tags[kv.slice(0, i)] = kv.slice(i + 1); }
  return { type: type!, location: location!, participants: (roles === "none" ? [] : roles!.split("+")).map((r) => ({ id: r, role: r })), tags } as SceneDesc;
};
/** Her side of a scene's own words: the frame and her figure, not what is said of him ("husband: naked, small penis"). */
const herWords = (type: string, room: string): string => {
  const tags = P.tags[`${type}@${room}`] ?? P.tags[type];
  if (tags) return tags;
  const p = P.poses[type] ?? {};
  return [p.scene ?? "", p.wife ?? ""].join(", ");
};
const wordsOf = (type: string, room: string): string => {
  const tags = P.tags[`${type}@${room}`] ?? P.tags[type];
  if (tags) return tags;
  const p = P.poses[type] ?? {};
  return Object.values(p).join(", ");
};
const NUDE_ID = /(^|_)(bath|shower|sauna|oil|wash|soap)(_|$)/;
const NUDE_WORDS = /\b(bathtub|bathing|in the bath|shower(ing)?|sauna|steam room|oil massage|body oil|covered in oil|foam|soap|completely nude|naked|nude)\b/i;
const CLOTHES = /\b(dress|shirt|skirt|apron|sweater|pantyhose|thighhighs|stockings|heels|loafers|lingerie|nightgown|chemise|negligee|babydoll|robe|bathrobe|towel|bra|panties|uniform|sportswear|coat|jeans)\b/gi;
const GARMENT: [RegExp, string[]][] = [
  [/\b(nightgown|chemise|negligee|babydoll|nightie)\b/i, ["lingerie", "chemise", "sheer", "nightgown", "naked"]],
  [/\b(towel)\b/i, ["towel", "naked"]],
  [/\b(apron)\b/i, ["modest", "apron", "naked"]],
  [/\b(bathrobe|robe)\b/i, ["robe", "home", "naked"]],
];
const PLACE: [RegExp, RegExp][] = [
  [/\b(bedroom|on (the )?bed|in bed|bed sheet|pillow)\b/i, /^home\.bedroom|^cafe\.room|^town\.(hotel|his)/],
  [/\b(bathroom|bathtub|bath\b|shower)\b/i, /bath/],
  [/\b(sauna|steam room)\b/i, /sauna/],
  [/\b(kitchen|stove)\b/i, /kitchen/],
  [/\b(toilet|restroom|toilet stall|glory hole)\b/i, /toilet/],
  [/\b(storeroom|storage room|back room|staff room)\b/i, /staff|store|back/],
  [/\b(cinema|movie theater)\b/i, /cinema/], [/\b(restaurant)\b/i, /restaurant|cafe/], [/\b(park)\b/i, /park/], [/\b(gym)\b/i, /gym/],
];

type Agg = { scene: string; drawn: Set<string>; n: number; keys: number; roles: Set<string>; rooms: Map<string, number>; axes: Record<string, Map<string, number>>; flags: Map<string, string>; sample: string; samplePrompt: string; res: Map<string, number>; ex: string };
const by = new Map<string, Agg>();
const flag = (a: Agg, f: string, why: string) => { if (!a.flags.has(f)) a.flags.set(f, why); };
const seenKey = new Set<string>();
for (const r of rows) {
  let a = by.get(r.scene);
  if (!a) by.set(r.scene, (a = { scene: r.scene, drawn: new Set(), n: 0, keys: 0, roles: new Set(), rooms: new Map(), axes: {}, flags: new Map(), sample: "", samplePrompt: "", res: new Map(), ex: r.ex }));
  a.n += r.n; a.res.set(r.res, (a.res.get(r.res) ?? 0) + r.n);
  if (seenKey.has(r.scene + "|" + r.key)) continue; seenKey.add(r.scene + "|" + r.key);
  a.keys++;
  const d = parseKey(r.key);
  a.drawn.add(d.type); a.roles.add(r.roles); a.rooms.set(d.location, (a.rooms.get(d.location) ?? 0) + r.n);
  for (const [k, v] of Object.entries(d.tags ?? {})) { (a.axes[k] ??= new Map()).set(v, ((a.axes[k]!.get(v)) ?? 0) + r.n); }
  let pr; try { pr = promptFor(d); } catch (e) { flag(a, "PROMPT_THROW", (e as Error).message.slice(0, 80)); continue; }
  if (!a.sample || r.n > 3) { a.sample = r.key; a.samplePrompt = pr.positive; }
  const t = d.tags ?? {};
  const own = wordsOf(d.type, d.location);
  const lay = layoutOf(d.type);
  if (!own.trim()) flag(a, "NO_WORDS", `${d.type}: no tags, no poses`);
  if (pr.empty.length) flag(a, "EMPTY_SLOT", pr.empty.join(" "));
  if (!lay) flag(a, "NO_LAYOUT", d.type);
  // roles
  const keyRoles = new Set(d.participants.map((p) => p.role));
  const only: string[] | undefined = P.only[d.type];
  if (lay) {
    const layRoles = new Set<string>((lay.figures ?? []).map((f: any) => f.role));
    const missing = [...keyRoles].filter((x) => !layRoles.has(x) && (!only || only.includes(x)) && !(d.type === "idle" && x === "husband"));
    if (missing.length) flag(a, "ROLE_KEY", `key has ${missing.join("+")}, layout ${d.type} draws ${[...layRoles].join("+")}`);
    const extra = [...layRoles].filter((x) => !keyRoles.has(x) && keyRoles.size > 0);
    if (extra.length) flag(a, "ROLE_LAYOUT", `layout ${d.type} draws ${extra.join("+")}, key has only ${[...keyRoles].join("+")}`);
  }
  const poseRoles = Object.keys(P.poses[d.type] ?? {}).filter((k) => k !== "scene");
  if (!P.tags[d.type] && poseRoles.length) { const lost = poseRoles.filter((x) => !keyRoles.has(x)); if (lost.length) flag(a, "ROLE_POSE", `pose slots for ${lost.join("+")} not in key roles ${[...keyRoles].join("+")}`); }
  if (r.scene !== d.type) {
    const src = layoutOf(r.scene); const sr = new Set<string>((src?.figures ?? []).map((f: any) => f.role)), dr = new Set<string>((lay?.figures ?? []).map((f: any) => f.role));
    if (src && lay && [...sr].sort().join() !== [...dr].sort().join()) flag(a, "ALIAS_ROLES", `${r.scene} (${[...sr].join("+")}) shown as ${d.type} (${[...dr].join("+")})`);
  }
  // place
  const ownAll = `${own}, ${wordsOf(r.scene, d.location)}`;
  for (const [re, ok] of PLACE) { const m = ownAll.match(re); if (m && !ok.test(d.location)) flag(a, "ROOM", `words say "${m[0]}", key room ${d.location}`); }
  // clothes
  const herDrawn = keyRoles.has("wife") && (!only || only.includes("wife"));
  if (!herDrawn && (t.outfit || t.face)) flag(a, "AXIS_WASTE", `she is not drawn, key has ${Object.keys(t).join(",")}`);
  if (herDrawn) {
    const nudeScene = NUDE_ID.test(r.scene) || NUDE_WORDS.test(herWords(r.scene, d.location));
    const dressed = t.outfit && t.outfit !== "naked" && t.bare !== "all";
    if (nudeScene && dressed && t.outfit !== "towel") flag(a, "NUDE_OUTFIT", `outfit=${t.outfit}${t.bare ? ",bare=" + t.bare : ""} in ${r.key}`);
    const her = pr.regions.wife ?? "";
    const all = `${pr.shared}, ${her}`;
    const nudeSaid = /\b(completely nude|naked|nude)\b/i.test(all);
    const clean = all.replace(/\bno (panties|bra)\b/gi, "").replace(/naked (apron|towel)[^,]*/gi, "");
    const cl = [...new Set((clean.match(CLOTHES) ?? []).map((x) => x.toLowerCase()))];
    const wearsIt = ["towel", "apron"].includes(t.outfit ?? "");
    if (nudeSaid && cl.length && !wearsIt) flag(a, "NUDE_CLASH", `nude + ${cl.join(",")} in ${r.key}`);
    if (!nudeSaid && !t.outfit) flag(a, "NO_OUTFIT", `no outfit tag in ${r.key}`);
    for (const [re, okOutfits] of GARMENT) { const m = herWords(d.type, d.location).match(re); if (m && dressed && !okOutfits.some((o) => (t.outfit ?? "").includes(o))) flag(a, "GARMENT", `words say "${m[0]}", outfit=${t.outfit} in ${r.key}`); }
  }
}
// scenes the content knows that never came up
const known = new Set<string>([...(content.scenes as any[]).map((s) => s.id), ...Object.keys(L.alias ?? {}), ...Object.keys(P.poses), ...Object.keys(P.tags).map((k) => k.split(/[@+]/)[0]!)]);
const unseen = [...known].filter((id) => !by.has(id) && ![...by.values()].some((a) => a.drawn.has(id))).sort();

const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
const ax = (a: Agg, k: string) => [...(a.axes[k]?.entries() ?? [])].sort((x, y) => y[1] - x[1]).map(([v, n]) => `${v}:${n}`).join(" ");
const list = [...by.values()].sort((x, y) => y.flags.size - x.flags.size || y.n - x.n);
const head = ["scene", "drawn as", "asked", "keys", "roles", "rooms", "outfit", "bare", "face", "other axes", "pack", "flags", "why", "sample key", "sample prompt", "first seen"];
const lines = [head.join(",")];
for (const a of list) {
  const other = Object.keys(a.axes).filter((k) => !["outfit", "bare", "face"].includes(k)).map((k) => `${k}{${ax(a, k)}}`).join(" ");
  lines.push([a.scene, [...a.drawn].join(" "), a.n, a.keys, [...a.roles].join(" "), [...a.rooms.entries()].map(([k, v]) => `${k}:${v}`).join(" "), ax(a, "outfit"), ax(a, "bare"), ax(a, "face"), other, [...a.res.entries()].map(([k, v]) => `${k}:${v}`).join(" "), [...a.flags.keys()].join(" "), [...a.flags.entries()].map(([k, v]) => `${k}: ${v}`).join(" | "), a.sample, a.samplePrompt, a.ex].map((x) => esc(String(x))).join(","));
}
writeFileSync(outCsv!, "\uFEFF" + lines.join("\n"));
const count = new Map<string, string[]>(); for (const a of list) for (const f of a.flags.keys()) count.set(f, [...(count.get(f) ?? []), a.scene]);
const md = [`# Picture flow: ${by.size} scenes asked, ${seenKey.size} keys, ${unseen.length} known scenes never asked`, "", ...[...count.entries()].sort((x, y) => y[1].length - x[1].length).map(([f, s]) => `- **${f}** (${s.length}): ${s.join(", ")}`), "", `## Never asked for (${unseen.length})`, unseen.join(", ")].join("\n");
writeFileSync(outMd!, md);
console.log(md.slice(0, 6000));
