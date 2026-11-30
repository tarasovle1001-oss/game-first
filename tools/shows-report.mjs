// One report of what is shown (30.11, Alexey): the bots (tools/bots-themes.ts -> bots-themes.json), the player (playtest reports
// with "=== shows ===", or the shows JSON itself), and the pack (data.js of review pages + their review.json: frames not rejected).
//   node tools/shows-report.mjs (plain node, no install needed) [--bots bots-themes.json] [--play file ...] [--pack <dir with data.js> ...]  ->  shows-report.html
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
// the list of scenes: tools/coverage/data.json (all scenes of the game) when present
const ALL = existsSync("tools/coverage/data.json") ? JSON.parse(readFileSync("tools/coverage/data.json", "utf8")).scenes.map((s) => s.id) : [];

const args = process.argv.slice(2);
const list = (flag) => { const out = []; let on = false; for (const a of args) { if (a.startsWith("--")) on = a === flag; else if (on) out.push(a); } return out; };
const botsF = list("--bots")[0] ?? (existsSync("bots-themes.json") ? "bots-themes.json" : "");

// ---- bots: views per scene (all bots and presets), how many bot x preset pairs reached it
const bots= {}; const botReach= {}; let botPairs = 0;
if (botsF) {
  const B = JSON.parse(readFileSync(botsF, "utf8"));
  for (const b of Object.values(B.res)) for (const p of Object.values(b)) { botPairs++; for (const [sc, c] of Object.entries(p)) { bots[sc] = (bots[sc] ?? 0) + c.views; botReach[sc] = (botReach[sc] ?? 0) + 1; } }
}
// ---- the player
const play = { moves: 0, scenes: {}, keys: {}, builds: [] };
for (const f of list("--play")) {
  const t = readFileSync(f, "utf8"); const i = t.indexOf("=== shows ===");
  const json = i >= 0 ? t.slice(i + 13).trim().split("\n")[0] : t;
  const s = JSON.parse(json);
  play.moves += s.moves; for (const [k, v] of Object.entries(s.scenes)) play.scenes[k] = (play.scenes[k] ?? 0) + v; for (const [k, v] of Object.entries(s.keys)) play.keys[k] = (play.keys[k] ?? 0) + v;
  for (const b of s.builds ?? []) if (!play.builds.includes(b)) play.builds.push(b);
}
// ---- the pack: frames he did not reject, per scene and per key
const packScene= {}; const packKey = new Set();
for (const dir of list("--pack")) {
  const t = readFileSync(join(dir, "data.js"), "utf8"); const D = JSON.parse(t.slice(t.indexOf("=") + 1).trim().replace(/;$/, ""));
  const rev = existsSync(join(dir, "review.json")) ? (JSON.parse(readFileSync(join(dir, "review.json"), "utf8"))) : {};
  for (const s of D.scenes) for (const k of s.keys) { const n = k.frames.filter((f) => !rev.rej?.[`${s.id}/${f}`]).length; if (!n) continue; packScene[s.id] = (packScene[s.id] ?? 0) + n; packKey.add(k.key); }
}
// ---- report
const scenes = [...new Set([...ALL, ...Object.keys(bots), ...Object.keys(play.scenes)])].filter((id) => id !== "portrait" && !id.startsWith("detail_")).sort();
const tot = (m) => Object.values(m).reduce((a, b) => a + b, 0);
const bT = tot(bots), pT = tot(play.scenes);
const pct = (v, t) => (v && t ? `${((100 * v) / t).toFixed(v / t < 0.01 ? 2 : 1)}%` : "-");
const askedKeys = Object.entries(play.keys); const missKeys = askedKeys.filter(([k]) => packKey.size && !packKey.has(k));
const rowsSorted = scenes.sort((a, b) => (play.scenes[b] ?? 0) - (play.scenes[a] ?? 0) || (bots[b] ?? 0) - (bots[a] ?? 0));
const cls = (sc) => (!bots[sc] && !play.scenes[sc] ? "never" : !packScene[sc] && packKey.size ? "nopic" : "");
const html = `<!doctype html><meta charset=utf-8><title>Показы: боты + игрок + пак</title><style>body{font:13px sans-serif;margin:16px}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:2px 6px;text-align:right}td:first-child{text-align:left}th{background:#eee;position:sticky;top:0}tr.never td{color:#aaa}tr.nopic td:first-child{color:#c00}</style>
<h2>Показы: боты + игрок + пак</h2>
<p>Боты: ${botsF || "нет"} (${botPairs} пар бот x пресет), показов ${bT}, сцен ${Object.keys(bots).length}. Игрок: ходов ${play.moves}, сцен ${Object.keys(play.scenes).length}, сборки ${play.builds.join(", ") || "-"}, idle ${pct(play.scenes.idle ?? 0, pT)}. Пак: ${list("--pack").join(", ") || "нет"}, ключей с кадрами ${packKey.size}.</p>
<p>Не видел никто: ${scenes.filter((s) => !bots[s] && !play.scenes[s]).length} сцен (серые). Красное имя - игра показывает, а кадров в паке нет.${packKey.size ? ` Ключей, которые игрок видел, а точного кадра нет: ${missKeys.length} из ${askedKeys.length}.` : ""}</p>
<table><tr><th>сцена</th><th>игрок, доля</th><th>игрок, раз</th><th>боты, доля</th><th>боты: пар дошло</th><th>кадров в паке</th></tr>
${rowsSorted.map((sc) => `<tr class="${cls(sc)}"><td>${sc}</td><td>${pct(play.scenes[sc] ?? 0, pT)}</td><td>${play.scenes[sc] ?? "-"}</td><td>${pct(bots[sc] ?? 0, bT)}</td><td>${botReach[sc] ? `${botReach[sc]}/${botPairs}` : "-"}</td><td>${packScene[sc] ?? "-"}</td></tr>`).join("\n")}</table>
${missKeys.length ? `<h3>Ключи, которые видел игрок, без точного кадра (по частоте)</h3><pre>${missKeys.sort((a, b) => b[1] - a[1]).slice(0, 200).map(([k, n]) => `${n}\t${k}`).join("\n")}</pre>` : ""}`;
writeFileSync("shows-report.html", html);
console.log(`scenes ${scenes.length}, bots ${Object.keys(bots).length}, player ${Object.keys(play.scenes).length}, pack keys ${packKey.size} -> shows-report.html`);
