// The ideas of situations from the sheet "Идеи сцен" brought into play (see content/events.ts). What has been seen is remembered: unseen ideas come first.
import type { Ctx, ModApi } from "@tc/core";
import { EVENTS, type EvDef } from "../content/events";
import { actDef, clauseOf } from "../content/acts";
import { clamp, cs, DAY, HERO, HEROINES, hourOf, type HeroineId, type Line } from "../state";
import { has, openLevel, ruleHolder } from "./contract";
import { ru as castleRu } from "../locale/ru";

/** Picks an idea of this kind that fits the moment, or nothing. Unseen ones weigh four times more. */
export function pickEvent(ctx: Ctx, kind: EvDef["kind"], who: HeroineId, at: { task?: string; room?: string; other?: HeroineId } = {}): EvDef | null {
  const S = cs(ctx.state), room = at.room ?? ctx.state.where[HERO]!, hour = hourOf(S.now);
  const fits = (e: EvDef) =>
    e.kind === kind && (e.who === who || e.who === "any") && (!e.rooms || !e.rooms.every((r) => OPEN_ROOMS.has(r)) || !e.act || openLevel(S) >= openNeed(e.act)) /* castle-160 (Alexey 12.12: "by how open the Contract is they grow bolder - first a little, in the end openly"): a scene of hers in a passage or the hall waits for the Contract to open - a pin or a hand from level 1 (suspicions), by openNeed */ && (e.needs ?? []).every((c) => has(S, who, c)) && (!e.cage || !!ruleHolder(S, "cage")) && (!e.act || !ruleHolder(S, "cage") || e.cage || actDef(e.act).zone !== "penis") /* castle-154 (night run: locked in the belt - "she gives herself right against the wall"): an act on him that the belt forbids does not start */ && (!e.rooms || e.rooms.includes(room)) &&
    (!e.tasks || (!!at.task && e.tasks.includes(at.task))) && (!e.chamber || S.eco.chambers.includes(e.chamber)) && (!e.hours || (hour >= e.hours[0] && hour < e.hours[1])) &&
    (!e.afterHer || (S.now - (S.flags[`last_${e.afterHer}`] ?? -1e9) < 180 && HEROINES.every((h) => (S.flags[`last_${h}`] ?? -1e9) <= (S.flags[`last_${e.afterHer}`] ?? -1e9)))) &&
    (!e.with || (kind === "group" ? at.other === e.with : ctx.state.where[e.with] === room)) && !(e.cum && (!!ruleHolder(S, "cage") || !!ruleHolder(S, "ask_to_cum") || !!ruleHolder(S, "anal_only") || (!!S.contract.term && S.contract.term.until > S.now && who !== "ingrid")) && kind !== "reward"); // 06.12 night: no stray orgasm against "only from behind" or a running term
  // 06.12 night: the same idea twice in one afternoon reads as a loop - an idea rests 8 hours, the plain lines speak meanwhile
  // 07.12 (#68): "today the next size" only while there is a next size
  // 07.12 (#22 #68 #81 "Veda is waiting at the door for a second round" - and Veda is not there): only when she really can come
  const vedaFree = S.her.veda.doing !== "sleep" && S.her.veda.awayUntil <= S.now && S.her.veda.intent === "none" && !S.side.some((x) => x.who.includes("veda")) && S.her.veda.mood > -20 && hour >= 7 && hour < 23;
  const pool = EVENTS.filter(fits).filter((e) => e.n !== 125 || vedaFree).filter((e) => e.n !== 66 || S.hero.stretch < Math.min(11, 4 + (S.eco.b.workshop ?? 0) * 2 + (S.flags.toys ?? 0))).filter((e) => S.now - (S.flags[`ev_at_${e.n}`] ?? -1e9) >= 480);
  if (!pool.length) return null;
  const ev = ctx.rng.weighted(pool.map((item) => ({ item, weight: S.seenEv[item.n] ? 1 : 4 })));
  S.seenEv[ev.n] = (S.seenEv[ev.n] ?? 0) + 1;
  S.flags[`ev_at_${ev.n}`] = S.now;
  // what a few of the ideas do besides their words
  if (ev.n === 47) S.effects.seal = S.now + 1440; // Isolde's seal by a kiss before the reception
  if (ev.n === 59) S.effects.seal_zone = S.now + 2 * 1440;
  if (ev.n === 58 || ev.n === 79) S.her[who].mood = clamp(S.her[who].mood + 10, -100, 100);
  if (ev.n === 111) S.eco.essence += 1;
  // V-1 #9: the healer's prescription - "he needs to finish today": the rules wait a day (Marta grumbles, but it is the healer's word)
  if (ev.n === 77 && (S.contract.term || ruleHolder(S, "cage") || ruleHolder(S, "ask_to_cum"))) (S.contract.breatherUntil = Math.max(S.contract.breatherUntil, S.now + DAY)), (S.her.marta.mood = clamp(S.her.marta.mood - 3, -100, 100)), S.missed.push({ key: "veda.prescription" });
  return ev;
}
/** 07.12 (#38 "the key of your belt" - there never was a belt): an idea may have a variant for the cage (ev.N.cage); without the cage the plain one is said. */
/** castle-160: how open the Contract must be for a scene of hers where people pass: a pin from 1 (suspicions), her hand or a kiss from 2, the rest (sex itself) from 3 */
const openNeed = (act: string): number => { const d = actDef(act); return d.zone === "none" ? 1 : ["hands", "kiss"].includes(clauseOf(d)) ? 2 : 3; };
/** castle-160: rooms where people pass by - a scene there is seen */
export const OPEN_ROOMS = new Set(["hall", "gallery", "stairs", "kitchen", "courtyard"]);
/** castle-160: the line of an idea by how open the Contract is - "<n>.lvl<N>" (the highest written that is not above the level) */
const lvlKey = (n: number, lvl: number): string => { for (let l = lvl; l >= 0; l--) if (`ev.${n}.lvl${l}` in castleRu) return `ev.${n}.lvl${l}`; return `ev.${n}`; };
export const evLine = (ev: EvDef, who: HeroineId, other?: HeroineId, caged = false, lvl = 0): Line => ({ key: caged && `ev.${ev.n}.cage` in castleRu ? `ev.${ev.n}.cage` : lvlKey(ev.n, lvl), params: { name: `name.${who}`, other: `name.${other ?? who}` } });

export function registerEvents(api: ModApi, startScene: (ctx: Ctx, who: HeroineId, willing: boolean, first?: string, lines?: Line[]) => void): void {
  // "roam": she simply happens to be where he is
  api.events.on("castle:hour", (ctx) => {
    const S = cs(ctx.state), hero = S.hero;
    if (hero.asleep || hero.task || S.scene || S.prompt || hero.bound || (S.effects.veil ?? 0) > S.now) return;
    for (const who of HEROINES) {
      const h = S.her[who];
      if (ctx.state.where[who] !== ctx.state.where[HERO] || h.doing === "sleep" || h.intent !== "none" || S.side.some((x) => x.who.includes(who)) || !ctx.rng.chance(0.1 * S.settings.pester)) continue; // castle-128: rarer
      const ev = pickEvent(ctx, "roam", who);
      if (!ev) continue;
      hero.arousal += ev.arousal ?? 0;
      h.desire = clamp(h.desire + 5, 0, 100);
      if (ev.scene && ev.rooms) S.flags.stayHere = 1;
      const lvl = openLevel(S), seen = !!ev.rooms && ev.rooms.every((r) => OPEN_ROOMS.has(r)) && !!ev.act; // castle-160: in a passage the people see it - and that opens the Contract further
      if (seen && lvl >= 2) S.flags.seen = (S.flags.seen ?? 0) + 1;
      if (ev.scene) startScene(ctx, who, true, ev.act && has(S, who, clauseOf(actDef(ev.act))) ? ev.act : undefined, [evLine(ev, who, undefined, false, lvl)]); // 07.12 (#87): an act in the line is an act of the scene
      else S.missed.push(evLine(ev, who));
      S.flags.notice = 1;
      return;
    }
  }, -30, "roam");
}
