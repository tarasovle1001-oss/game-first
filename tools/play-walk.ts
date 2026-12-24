// [24.12] Every game of hers (play.yaml), forced one by one and read as the player reads it: the lines, the picture asked, what it changed.
//   npx tsx tools/play-walk.ts [lang=ru] [only=substring] > walk.txt
// The night is prepared so that only the wanted game is "fresh" (the rest are in her memory of recent games); chances are retried on other rolls.
import { baseLocales, baseMod, bs, clockText, content, pictureFrames, renderLog } from "../packages/base/src";
import { CORE_ADVANCE, createEngine, createTranslator, sceneKey } from "../packages/core/src";
import type { Action, GameState } from "../packages/core/src";
const [lang = "ru", only = ""] = process.argv.slice(2);
const engine = createEngine([baseMod]);
const t = createTranslator({ en: [baseLocales.en!], ru: [baseLocales.ru!] }, lang);
const P = content.play as any;
const kinds: any[] = P.kinds;
const toNight = (seed: number, setup: Record<string, unknown>) => {
  let s = engine.init(seed, { base: setup as never });
  for (let i = 0; i < 600 && s.time.phase !== "night"; i++) { const a = engine.listActions(s); s = engine.dispatch(s, a.find((x) => x.type === CORE_ADVANCE) ?? a.find((x) => x.type === "base/wait" && x.payload?.minutes === 60) ?? a[0]!); }
  return s;
};
const baseOpen = toNight(11, { preset: "hungry", mode: "open" });
const baseHidden = toNight(11, { preset: "hungry", mode: "hidden" });
const pic = (s: GameState) => {
  const all = { ...s, mods: { ...s.mods, base: { ...bs(s), viewAll: true } } } as GameState;
  const sc = engine.currentScene(all); if (!sc) return "-";
  const fr = pictureFrames(all, sc);
  return `${sc.type}${sc.type !== fr.full.type ? " ->" + fr.full.type : ""} [${sceneKey(fr.full).split("/").slice(2).join("/")}]${fr.details.length ? " +" + fr.details.map((d) => d.type.replace("detail_", "")).join(",") : ""}`;
};
const snap = (s: GameState) => { const b = bs(s) as any; return { power: b.power, conf: b.husband.confidence, hisAr: b.husband.arousal, mood: b.heroine.mood, herAr: b.heroine.arousal, spent: b.husband.spentDay === s.time.day ? 1 : 0, orgasms: b.heroine.orgasms, tied: b.husband.tied ? 1 : 0, caged: b.husband.caged ? 1 : 0, trance: b.husband.trance ?? 0, dil: b.husband.dilator ?? 0 }; };
function prepare(k: any, tryNo: number): GameState {
  const secret = k.needs.includes("secret");
  const s = structuredClone(secret ? baseHidden : baseOpen);
  const b = bs(s) as any;
  s.rng = (s.rng + tryNo * 7919) >>> 0;
  b.power = 90; b.heroine.mood = 60; b.heroine.marriage.desire = 70; b.approach = null; b.complaint = undefined;
  if (secret) b.heroine.traits.fidelity = 30;
  b.items = { sleeping_pills: 6, enhancer_gel: k.when === "gel" ? 4 : 0, arousal_drops: 4, dilator_set: 1, hypno_book: 1 };
  if (!b.items.enhancer_gel) delete b.items.enhancer_gel;
  b.husband.trance = 5;
  b.toys = [...new Set([...(b.toys ?? []), ...content.day.shop.toys.map((x: any) => x.id)])];
  b.upgrades = [...new Set([...(b.upgrades ?? []), "sauna"])];
  const pid = Object.keys(b.patrons)[0]!;
  b.patrons[pid].memory.tier = 9; b.patrons[pid].size = 36;
  b.diary = [...(b.diary ?? []).filter((d: any) => d.day !== s.time.day), { day: s.time.day, with: { [pid]: { sex: 2, blowjob: 1 } }, seen: { [pid]: true }, came: 1 }];
  b.guestCum = k.when === "cum" || k.needs.includes("guest") ? { day: s.time.day, patron: pid, inside: true, mouth: true } : undefined;
  if (k.when !== "cum" && !k.needs.includes("guest")) b.guestCum = undefined;
  const group = k.when === "gel" ? "evening" : k.when;
  b.playLast = kinds.filter((x) => (x.when === group || (group === "sleep" && x.when === "sleep")) && x.id !== (k.when === "gel" ? "sph_bored_hj" : k.id)).map((x) => x.id);
  b.night = { scene: "night_awake", asked: false, sex: null, minute: 5, play: { at: 1, sure: k.when === "evening" || k.when === "gel" } };
  if (k.when === "reward") { b.merit = { why: "came", day: s.time.day }; b.rewardDue = s.time.day; } else { b.merit = undefined; }
  return s;
}
const fmt = (e: any) => `    ${clockText(e.minute)} ${e.tags?.includes("unseen") ? "*" : " "}${e.tags?.includes("thought") ? "~" : " "} ${renderLog(e, t, lang)}   [${e.key}]`;
let ok = 0; const failed: string[] = [];
for (const k of kinds) {
  if (only && !k.id.includes(only)) continue;
  let done = false;
  for (let tryNo = 0; tryNo < 40 && !done; tryNo++) {
    let s = prepare(k, tryNo);
    const before = snap(s); const out: string[] = []; let started = false; let lastTurn = s.turn; const pics: string[] = [];
    const asleep = k.when === "sleep";
    for (let step = 0; step < 60; step++) {
      const acts = engine.listActions(s);
      let a: Action | undefined;
      const b = bs(s) as any;
      if (asleep && !started && !b.night?.her) { if (b.night?.play && b.night.himAsleep) b.night.play.sleepAt = 0; a = acts.find((x) => x.type === "base/sleep" && x.payload?.hours === 1); }
      const answers = acts.filter((x) => /answer|permit|hear|rest|base\/tied|base\/her-game|play/.test(x.type) && x.type !== "base/night-wait");
      if (!a && started && answers.length && !acts.some((x) => x.type === "base/night-wait")) { a = answers[0]; out.push(`    ? choices: ${answers.map((x) => x.type + JSON.stringify(x.payload ?? {})).join(" | ")} -> first`); }
      a = a ?? acts.find((x) => x.type === "base/night-wait" && x.payload?.minutes === 5) ?? acts.find((x) => x.type === "base/sleep" && x.payload?.hours === 1) ?? acts[0];
      if (!a) break;
      s = engine.dispatch(s, a);
      const fresh = s.log.filter((e) => e.turn > lastTurn); lastTurn = s.turn;
      const nb = bs(s) as any;
      if (!started && (nb.night?.her?.kind === k.id || fresh.some((e) => e.key.includes(`.${k.id}`)))) started = true;
      if (started) { for (const e of fresh) out.push(fmt(e)); const p = pic(s); if (pics[pics.length - 1] !== p) { pics.push(p); out.push(`    # picture: ${p}`); } const bad = engine.checkInvariants(s); if (bad.length) out.push("    !!! INVARIANT " + bad.join("; ")); }
      else if (fresh.some((e) => /log\.lead\.|log\.sleepuse\./.test(e.key))) break; // another game started: next roll
      if (started && !nb.night?.her && step > 2 && (out.filter((l) => l.includes("# picture")).length > 1 || !asleep)) { if (step > 8 || !nb.night) break; }
      if (s.time.phase !== "night") break;
    }
    if (!started) continue;
    done = true; ok++;
    const after = snap(s);
    const delta = Object.keys(before).filter((x) => Math.abs((after as any)[x] - (before as any)[x]) >= 0.5).map((x) => `${x} ${Math.round(((after as any)[x] - (before as any)[x]) * 10) / 10 > 0 ? "+" : ""}${Math.round(((after as any)[x] - (before as any)[x]) * 10) / 10}`).join(", ");
    console.log(`\n=== ${k.id}  (when ${k.when}, power ${k.power}, needs ${k.needs.join("+") || "-"}${k.act ? ", act " + k.act : ""}${k.wakes ? ", wakes " + k.wakes : ""})  try ${tryNo}`);
    console.log(out.join("\n"));
    console.log(`    => ${delta || "no change"}   (declared end: ${JSON.stringify(k.end)})`);
  }
  if (!done) failed.push(k.id);
}
console.log(`\n${ok} games walked. NOT REACHED: ${failed.join(", ") || "-"}`);
