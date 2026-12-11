// [2026-12-12 night Claude] scen.ts <scenario> [days] [seed] [contract]: play.ts with a forced state kept every step (size, potions, seals, cage...) and the frame chosen on each scene beat.
// pnpm exec tsx packages/castle/test/play.ts [days=3] [seed=1] [contract=clean]: Claude "plays" like a person and prints exactly what the player reads:
// every click with its label, then the text on screen (scene lines, report, her line, who is here). For reading the game as text, not for numbers.
import { createEngine, createTranslator, makeRng, type Action, type GameState } from "@tc/core";
import { addressOf, applyAddress, tyOf, busyHere, castleMod, castleRu, cs, HERO, HEROINES, lineOwner, stepToward, pictureKeys, pictureMoment, SHEET_ID } from "../src/index";
const FORCE = process.env.FORCE; if (FORCE) (globalThis as { __castleForce?: string }).__castleForce = FORCE;
const engine = createEngine([castleMod]);
const R = castleRu as Record<string, string>;
const tr = createTranslator({ ru: [castleRu] }, "ru", "ru");
const plural = (text: string) => text.replace(/(\d+) минут(?![а-яё])/g, (_, d: string) => { const n = +d % 100, k = n % 10; return `${d} ${n > 10 && n < 20 ? "минут" : k === 1 ? "минуту" : k >= 2 && k <= 4 ? "минуты" : "минут"}`; }).replace(/(осле )?(\d+) дней(?![а-яё])/g, (_, after: string | undefined, d: string) => { const n = +d % 100, k = n % 10; return `${after ?? ""}${d} ${after ? (k === 1 && n !== 11 ? "дня" : "дней") : n > 10 && n < 20 ? "дней" : k === 1 ? "день" : k >= 2 && k <= 4 ? "дня" : "дней"}`; }); // 07.12 night: "Уже 2 дня", "после 1 дня"
const withCases = (params: Record<string, unknown>) => Object.fromEntries(Object.entries(params).flatMap(([k, v]) => (typeof v === "string" && `${v}.G` in R ? [[k, tr(v)], [`${k}G`, tr(`${v}.G`)], [`${k}D`, tr(`${v}.D`)], [`${k}A`, tr(`${v}.A`)]] : [[k, typeof v === "string" && v in R ? tr(v) : v]])));
let ADDR: Record<string, string | null> = {}; let TY: Record<string, boolean> = {}; // 08.12 (#37): her current name for him, applied to her quoted words
const t = (key: string, params?: Record<string, unknown>) => { const x = plural(tr(key, params && (withCases(params) as Record<string, string>))); const w = lineOwner(key, params); return w ? applyAddress(x, w, ADDR[w] ?? null, TY[w] ?? false) : x; };
const scen = process.argv[2] ?? "none", days = +(process.argv[3] ?? 2), seed = +(process.argv[4] ?? 1), contract = process.argv[5] ?? "open";
const FX: Record<string, Record<string, unknown>[]> = {
  none: [], small: [{ do: "size", v: 0 }], big: [{ do: "size", v: 2 }], limp: [{ do: "fx", id: "limp" }], keen: [{ do: "fx", id: "keen_back" }], fullcup: [{ do: "fx", id: "full_cup" }],
  seal: [{ do: "fx", id: "seal_zone" }], take: ["marta", "ingrid", "lissa", "isolde", "veda"].map((her) => ({ do: "clause", her, id: "take_her" })), reward: [{ do: "rewards", v: 3 }], two: ["marta", "ingrid", "lissa", "isolde", "veda"].map((her) => ({ do: "clause", her, id: "two_on_one" })), sealfull: [{ do: "fx", id: "seal" }], heat: [{ do: "desire", v: 95 }], dry: [{ do: "dry3" }],
};
const label = (a: Action) => { const d = engine.actionDef(a.type)!; const g = d.describe?.(a); return g ? t(g.key, g.params as Record<string, unknown>) : t(d.labelKey); };
const clock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
function screen(s: GameState): string[] {
  const S = cs(s), p = S.prompt, sc = S.scene, out: string[] = [];
  if (sc && !p) for (const l of sc.lines) out.push(t(l.key, l.params as Record<string, unknown>));
  if (p?.kind === "approach") { if (p.from) out.push(t(p.from, { name: `name.${p.who}`, other: `name.${p.fromOther ?? p.who}` })); if (p.caught) out.push(t("prompt.caught", { name: `name.${p.who}` })); else if (p.waited) out.push("(" + t("prompt.waited", { name: `name.${p.who}` }) + ")"); out.push("«" + t(p.line ?? `prompt.approach.${p.who}`) + (p.during ? " " + t(`prompt.during.${p.during}` in R ? `prompt.during.${p.during}` : "prompt.during") : "") + "»"); }
  if (p?.kind === "offer") out.push("«" + t(p.line ?? `offer.${p.why}.${p.who}`, { clause: `clause.${p.clause}`, name: `name.${p.who}` }) + "»");
  if (p?.kind === "report") for (const l of p.lines) out.push((l.at !== undefined && l.at < S.now ? `(${clock(l.at % 1440)}) ` : "") + t(l.key, l.params as Record<string, unknown>));
  if (p?.kind === "talk") for (const l of p.lines) out.push(t(l.key, l.params as Record<string, unknown>));
  if (p?.kind === "solo") for (const l of p.lines) out.push(t(l.key, l.params as Record<string, unknown>));
  if (p?.kind === "case") out.push(t(`case.${p.id}.ask`));
  if (p?.kind === "game") out.push(t(`game.${p.id}.ask`));
  if (p?.kind === "council" && S.council) { for (const l of S.council.lines) out.push(t(l.key, l.params as Record<string, unknown>)); const it = S.council.items[S.council.at]!; out.push(t(`council.ask.${it.kind}`, { name: `name.${it.her}`, clause: it.clause ? `clause.${it.clause}` : "" })); }
  if (!p && !sc) for (const h of HEROINES) if (busyHere(S, s.where, h)) { const keys = [1, 2, 3, 4].map((n) => `life.${h}.${S.her[h].doing}.${n}`).filter((k) => k in R); out.push("~ " + t(keys.length ? keys[Math.floor(S.now / 60) % keys.length]! : `life.${h}.any.1`)); }
  return out;
}
// WHY=1: after each click, where his arousal and their numbers moved and from what (the same tracer as the debug panel)
const WHY = !!process.env.WHY;
const frames: { src: string; v: number; child: number }[] = [];
let why: Record<string, number> = {};
if (WHY) engine.setTracer({
  before(ctx, src) { frames.push({ src, v: cs(ctx.state).hero.arousal, child: 0 }); },
  after(ctx, src) { const f = frames.pop()!; const tot = cs(ctx.state).hero.arousal - f.v, own = tot - f.child; const pa = frames[frames.length - 1]; if (pa) pa.child += tot; if (Math.abs(own) >= 0.5) why[src] = (why[src] ?? 0) + own; },
});
let s: GameState = engine.init(seed, { contract, name: "Иван", red: "", start: "fresh" });
const rng = makeRng({ rng: seed * 13 });
let guard = 0, last = "";
console.log("[начало]\n    " + screen(s).join("\n    "));
while (s.time.day <= days && guard++ < 3000) {
  if (!cs(s).scene && !cs(s).prompt && (guard % 8 === 0)) for (const p of FX[scen]!) s = engine.dispatch(s, { type: "castle/cheat", payload: p as never });
  const as = engine.listActions(s), S = cs(s), p = S.prompt, sc = S.scene, hour = Math.floor(s.time.minute / 60), at = s.where[HERO]!;
  const f = (type: string, pr?: (a: Action) => boolean) => as.find((a) => a.type === type && (!pr || pr(a)));
  const go = (room: string) => { const to = stepToward(S.eco.chambers, at, room); return to ? f("castle/go", (x) => x.payload!.to === to) : undefined; };
  let a: Action | undefined;
  if (p?.kind === "report") a = f("castle/ok");
  else if (p?.kind === "approach") a = f("castle/answer", (x) => x.payload!.how === (rng.chance(0.75) ? "yield" : "later")) ?? f("castle/answer");
  else if (p?.kind === "offer") a = f("castle/offer", (x) => x.payload!.how === (rng.chance(0.5) ? "sign" : "decline"));
  else if (p?.kind === "solo") a = f("castle/solo", (x) => x.payload!.do === "cum") ?? f("castle/solo", (x) => x.payload!.do === "fast");
  else if (p) a = rng.pick(as);
  else if (sc) {
    const extra = as.filter((x) => x.type === "castle/scene" && ["kiss", "dirty", "tender", "slower", "faster", "take"].includes(String(x.payload!.do)));
    a = (cs(s).scene!.lead === "him" ? f("castle/scene", (x) => x.payload!.do === "cum") ?? (rng.chance(0.3) ? f("castle/scene", (x) => x.payload!.do === "give") : undefined) : undefined) ?? (rng.chance(0.35) ? f("castle/scene", (x) => x.payload!.do === "cuddle") : undefined) ?? f("castle/scene", (x) => x.payload!.do === "done") ?? (extra.length && rng.chance(0.2) ? rng.pick(extra) : f("castle/scene", (x) => x.payload!.do === "go")) ?? as[0];
  } else if (hour >= 23 || hour < 6) a = f("castle/sleep") ?? go("bedchamber");
  else {
    const own = as.filter((x) => !["castle/go", "castle/ask", "castle/strike", "castle/eco", "castle/wait", "castle/cheat", "castle/sleep", "castle/breather", "castle/brew", "castle/drink", "castle/cast", "castle/gift", "castle/decor"].includes(x.type));
    const rooms = ["study", "hall", "kitchen", "courtyard", "infirmary", "pantry", "guard", "isolde", "gallery", "bedchamber"];
    const pref = process.env.PREFER === "take" ? own.find((x) => x.type === "castle/visit" && x.payload!.how === "take") : process.env.PREFER === "reward" ? own.find((x) => x.type === "castle/reward") : undefined;
    const chase = process.env.PREFER && !pref ? HEROINES.map((h) => s.where[h]).find((r) => r && r !== at && r !== "village") : undefined;
    if (pref && rng.chance(0.8)) a = pref;
    else if (chase && rng.chance(0.7)) a = go(chase) ?? f("castle/wait", (x) => x.payload!.minutes === 15);
    else if (own.length && rng.chance(0.65)) a = rng.pick(own);
    else a = go(rng.pick(rooms)) ?? f("castle/wait", (x) => x.payload!.minutes === 15);
  }
  if (!a) a = as[0]!;
  const S0 = cs(s), head = `[д${s.time.day} ${clock(s.time.minute)} ${t(`room.${at}`)}${sc ? `, сцена ${sc.who} ${sc.act}${sc.pv?.key ? "/" + sc.pv.key : ""} возб ${Math.round(S0.hero.arousal)} кадр ${pictureKeys(s, sc.who, (x) => SHEET_ID[x] ?? x).slice(0, 2).join(",")}${pictureMoment(s, sc.who).cum ? " cum" : ""}` : ""}]`;
  why = {};
  s = engine.dispatch(s, a);
  ADDR = Object.fromEntries(HEROINES.map((h) => [h, addressOf(cs(s), h)])); TY = Object.fromEntries(HEROINES.map((h) => [h, tyOf(s, cs(s), h)]));
  const lines = screen(s), txt = lines.join("\n    ");
  console.log(`${head} > ${label(a)}`);
  if (txt && txt !== last) console.log("    " + txt);
  last = txt;
  if (WHY && Object.keys(why).length) console.log("      возб: " + Object.entries(why).map(([k, v]) => `${k} ${v > 0 ? "+" : ""}${Math.round(v)}`).join(", "));
}
