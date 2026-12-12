// [2026-12-12 night, Claude] pnpm exec tsx packages/castle/test/audit.ts <packlist> [games=6] [days=6]: the bot plays like play.ts; on every scene beat it resolves
// the frame the screen would show (same rules as castle-ui Pic: pinned "!" key, finish/peak frames, dress filter) and flags beats where the picture misses the scene.
import { readFileSync } from "node:fs";
import { createEngine, makeRng, type Action, type GameState } from "@tc/core";
import { castleMod, cs, HERO, stepToward, pictureKeys, pictureMoment, SHEET_ID, clothedFrame } from "../src/index";
const engine = createEngine([castleMod]);
const list = readFileSync(process.argv[2]!, "utf8").split(/\r?\n/).filter((x) => x.endsWith(".png")).map((x) => x.slice(0, -4));
const FR = new Map<string, { main: string[]; cum: string[]; hot: string[] }>();
for (const n of list) { const i = n.indexOf("~"), k = i < 0 ? n : n.slice(0, i), suf = i < 0 ? "" : n.slice(i + 1); const f = FR.get(k) ?? { main: [], cum: [], hot: [] }; (suf.startsWith("cum") ? f.cum : suf.startsWith("hot") ? f.hot : f.main).push(n); FR.set(k, f); }
const games = +(process.argv[3] ?? 6), days = +(process.argv[4] ?? 6);
function resolve(keys: string[], cum: boolean, hot: boolean, nude: boolean): { key: string; file: string; depth: number } | null {
  let lax = false;
  const good = (l: string[]) => (lax ? l : l.filter((n) => !(nude && clothedFrame(n))));
  const clean = (f?: { main: string[]; cum: string[]; hot: string[] }) => { if (!f) return null; const g = { main: good(f.main), cum: good(f.cum), hot: good(f.hot) }; return g.main.length || g.cum.length || g.hot.length ? g : null; };
  if (keys[0]?.startsWith("!")) { const k = keys[0].slice(1), f = clean(FR.get(k)); if (f) { const l = cum && f.cum.length ? f.cum : f.main.length ? f.main : f.hot.length ? f.hot : f.cum; return { key: k, file: l[0]!, depth: 0 }; } keys = keys.slice(1); }
  const pick = () => keys.map((k, i) => ({ k, i, f: clean(FR.get(k)) })).filter((x) => !!x.f && (cum || x.f!.main.length > 0 || x.f!.hot.length > 0));
  let found = pick(); if (nude && !found.some((x) => !/_(nude|work)$/.test(x.k))) (lax = true), (found = pick());
  if (cum && nude && !lax && !found.some((y) => y.f!.cum.length) && keys.some((k) => FR.get(k)?.cum.length)) (lax = true), (found = pick()); // same as the UI (castle-156)
  if (!found.length) return null;
  const act0 = found[0]!.k.replace(/_(n|gift)$/, "");
  const x = (cum && found.find((y) => y.f!.cum.length)) || (hot && found.find((y) => y.f!.hot.length && y.k.replace(/_(n|gift)$/, "") === act0)) || found[0]!;
  const f = x.f!, l = cum && f.cum.length ? f.cum : hot && f.hot.length ? f.hot : f.main.length ? f.main : f.hot.length ? f.hot : f.cum;
  return { key: x.k, file: l[0]!, depth: x.i };
}
type Hit = { flag: string; act: string; want: string; got: string; who: string; n: number; ex: string };
const hits = new Map<string, Hit>(); let beats = 0;
const flag = (flag: string, act: string, want: string, got: string, who: string, ex: string) => { const k = `${flag}|${act}|${got}`; const h = hits.get(k) ?? { flag, act, want, got, who, n: 0, ex }; h.n++; hits.set(k, h); };
const base = (k: string) => k.replace(/^(marta|ingrid|lissa|isolde|veda)_/, "").replace(/_(n|gift)$/, "");
for (let g = 1; g <= games; g++) {
  let s: GameState = engine.init(g * 7 + 1, { contract: g % 3 === 0 ? "clean" : g % 3 === 1 ? "open" : "clean", name: "Иван", red: "", start: "fresh" });
  const rng = makeRng({ rng: g * 13 }); let guard = 0;
  while (s.time.day <= days && guard++ < 6000) {
    const as = engine.listActions(s), S = cs(s), p = S.prompt, sc = S.scene, hour = Math.floor(s.time.minute / 60), at = s.where[HERO]!;
    const f = (type: string, pr?: (a: Action) => boolean) => as.find((a) => a.type === type && (!pr || pr(a)));
    const go = (room: string) => { const to = stepToward(S.eco.chambers, at, room); return to ? f("castle/go", (x) => x.payload!.to === to) : undefined; };
    if (sc && !p) {
      beats++;
      const who = sc.who, keys = pictureKeys(s, who, (a) => SHEET_ID[a] ?? a), m = pictureMoment(s, who), r = resolve(keys, m.cum, m.hot, m.nude);
      const ctx = `д${s.time.day} ${sc.room} ${sc.phase} ${sc.act}${sc.pv?.key ? "/" + sc.pv.key : ""}${sc.watch ? " sleep" : ""}${sc.undressed ? " undressed" : ""}${m.cum ? " cum" : ""} keys=${keys.slice(0, 4).join(",")}`;
      if (!r) flag("NO_FRAME", sc.act, keys[0] ?? "", "-", who, ctx);
      else {
        const b = base(r.key);
        if (/_(nude|work)$/.test(r.key) && sc.act !== "talk") flag("PORTRAIT", sc.act, keys[0]!, r.key, who, ctx);
        else if (r.depth > 0 && !keys[0]!.startsWith("!") && sc.act !== "talk" && base(keys[0]!) !== b) flag("FALLBACK", sc.act, base(keys[0]!), b, who, ctx);
        if (m.nude && clothedFrame(r.file)) flag("DRESSED_WHILE_NUDE", sc.act, "", r.file, who, ctx);
        if (sc.watch && !/night|sleep/.test(r.key)) flag("SLEEP_NOT_NIGHT", sc.act, "", r.key, who, ctx);
        if (m.cum && !/~cum/.test(r.file) && !keys[0]!.startsWith("!")) flag("CAME_NO_CUM_FRAME", sc.act, "", r.key, who, ctx);
        if (!m.cum && /~cum/.test(r.file)) flag("CUM_BEFORE", sc.act, "", r.file, who, ctx);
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
const all = [...hits.values()].sort((a, b) => b.n - a.n);
console.log(`beats ${beats}`);
for (const fl of ["NO_FRAME", "PORTRAIT", "FALLBACK", "DRESSED_WHILE_NUDE", "SLEEP_NOT_NIGHT", "CAME_NO_CUM_FRAME", "CUM_BEFORE"]) {
  const l = all.filter((h) => h.flag === fl); const tot = l.reduce((a, h) => a + h.n, 0);
  console.log(`\n== ${fl}: ${tot} beats, ${l.length} kinds`);
  for (const h of l.slice(0, 40)) console.log(`  ${h.n}\t${h.act}\twant ${h.want} got ${h.got} (${h.who})\t${h.ex}`);
}
