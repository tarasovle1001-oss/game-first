// Potions, magic and enchanted things - synced with the sheet "Зелья и магия" (04.12): 21 potions, 9 spells of the heroines, 2 enchanted things, 8 spells of his own.
// Potions work for hours or days and change the body and the scales (M-1); magic is instant and brief (M-2); his magic is about work and ways out (M-5, G-2).
import { ru as castleRu } from "../locale/ru";
import type { Action, Ctx, GameState, ModApi } from "@tc/core";
import { rival } from "../state";
import { advance, schedule } from "../clock";
import { clamp, cs, DAY, HERO, HEROINES, hourOf, setMoment, STRETCH_CM, type CastleState, type HeroineId, type Line, cmStr } from "../state";
import { has, nextWish, ruleHolder } from "./contract";
import { blocked } from "./meta";
import { birthdayToday, stat } from "./life";
import { earn } from "./economy";
import { orgasm } from "./hero";
import { report } from "./heroines";
import { hasPic } from "../view";
import { openLevel } from "./contract";
import { vary } from "./voice";

/** `her`: given to a heroine instead of drunk by him. Hours 0 = works at once. */
export const POTIONS: { id: string; level: number; hours: number; her?: boolean }[] = [
  { id: "heat", level: 1, hours: 12 }, { id: "cold", level: 1, hours: 0 }, { id: "clarity", level: 3, hours: 24 }, { id: "keen_front", level: 1, hours: 24 }, { id: "numb_front", level: 2, hours: 48 },
  { id: "keen_back", level: 1, hours: 24 }, { id: "numb_back", level: 2, hours: 24 }, { id: "dry_lock", level: 2, hours: 6 }, { id: "hair_trigger", level: 2, hours: 6 }, { id: "second_wave", level: 3, hours: 12 },
  { id: "full_cup", level: 2, hours: 24 }, { id: "pliant", level: 1, hours: 12 }, { id: "tighten", level: 1, hours: 0 }, { id: "size_down", level: 2, hours: 0 }, { id: "size_up", level: 2, hours: 0 },
  { id: "passion", level: 1, hours: 0, her: true }, { id: "peace", level: 2, hours: 0, her: true }, { id: "futa", level: 3, hours: 12, her: true }, { id: "bloom", level: 2, hours: 24, her: true },
  { id: "dream", level: 2, hours: 12 }, { id: "limp", level: 2, hours: 10 }, { id: "truth", level: 2, hours: 24, her: true },
];
/** The weekly fair in the village (05.12): every 7th day from day 4, 10:00-18:00 - gifts and dresses cheaper, all five components. */
export const fairToday = (S: CastleState) => { const d = Math.floor(S.now / DAY), h = Math.floor((S.now % DAY) / 60); return d % 7 === 3 && h >= 8 && h < 18; }; // castle-126 (#100): it is announced in the morning - it is open from the morning
export const giftPrice = (S: CastleState) => (fairToday(S) ? 15 : 30);
export const dressPrice = (S: CastleState) => (fairToday(S) ? 40 : 60);
export const FOR_HER = POTIONS.filter((p) => p.her).map((p) => p.id);
/** Components (Alexey 05.12: herb gathering + buying in town when lucky; simple but not unbalanced).
 * Level 1 potions need only common herbs. Level 2 also need one component, level 3 a component and Veda's essence. */
export const COMPONENTS = ["fireflower", "moonwort", "bloodroot", "silvermoss", "sleepgrass"] as const;
export type Component = (typeof COMPONENTS)[number];
export const NEEDS: Record<string, Component> = {
  heat: "fireflower", hair_trigger: "fireflower", passion: "fireflower",
  cold: "moonwort", clarity: "moonwort", peace: "moonwort", numb_front: "moonwort", numb_back: "moonwort",
  size_up: "bloodroot", size_down: "bloodroot", bloom: "bloodroot", giant: "bloodroot", futa: "bloodroot", full_cup: "bloodroot",
  keen_front: "silvermoss", keen_back: "silvermoss", second_wave: "silvermoss", pliant: "silvermoss", tighten: "silvermoss",
  dream: "sleepgrass", dry_lock: "sleepgrass", truth: "sleepgrass",
};
/** What a potion asks for: common herbs, a component (from level 2), essence (level 3). */
export const recipe = (id: string) => { const p = POTIONS.find((x) => x.id === id)!; return { herbs: p.level * 2, comp: p.level >= 2 ? NEEDS[id] ?? null : null, essence: p.level >= 3 }; };
const canBrew = (S: CastleState, id: string) => { const r = recipe(id); return S.eco.herbs >= r.herbs && (!r.comp || (S.eco.comp?.[r.comp] ?? 0) >= 1) && (!r.essence || S.eco.essence >= 1); };
/** Season decides what grows: spring and summer are rich, winter poor. Returns the component found or null. */
export function findComponent(ctx: Ctx, chance: number): Component | null {
  const S = cs(ctx.state), day = Math.floor(S.now / DAY), season = Math.floor(day / 21) % 4;
  if (!ctx.rng.chance(chance * [1, 1.2, 0.8, 0.35][season]!)) return null;
  const c = ctx.rng.weighted(COMPONENTS.map((item) => ({ item, weight: item === "sleepgrass" ? (season === 2 ? 3 : 1) : item === "fireflower" ? (season === 1 ? 3 : 1.5) : item === "moonwort" ? (season === 3 ? 3 : 1.5) : 1.5 })));
  S.eco.comp = { ...(S.eco.comp ?? {}), [c]: (S.eco.comp?.[c] ?? 0) + 1 };
  return c;
}
/** His own spells (sheet rows 34-41). `her`: aimed at one heroine. */
export const SPELLS: { id: string; level: number; mana: number; her?: boolean }[] = [
  { id: "silence", level: 1, mana: 1 }, { id: "quick_hands", level: 1, mana: 2 }, { id: "clear_head", level: 2, mana: 2 }, { id: "misdirect", level: 2, mana: 3 },
  { id: "good_hour", level: 2, mana: 3 }, { id: "call", level: 2, mana: 3, her: true }, { id: "veil", level: 2, mana: 3 }, { id: "dispel", level: 3, mana: 5 },
];
export const fx = (S: CastleState, id: string) => (S.effects[id] ?? 0) > S.now;
/** M-4: what he may brew and cast grows with Veda's garden, the laboratory, the library and his title. */
export const potionLevel = (S: CastleState) => 1 + (S.eco.chambers.includes("laboratory") ? 1 : 0) + (S.eco.chambers.includes("laboratory") && S.eco.hold.veda >= 3 ? 1 : 0);
export const spellLevel = (S: CastleState) => 1 + (S.eco.chambers.includes("library") ? 1 : 0) + (S.eco.title >= 1 && S.eco.chambers.includes("library") ? 1 : 0);
/** S-11 with potions on top: how much an act in this zone gives him. One zone always stays open. */
export const sens = (S: CastleState, zone: "penis" | "ass") =>
  zone === "penis" ? (fx(S, "numb_front") ? 0.05 : S.hero.sens.penis * (fx(S, "keen_front") ? 2 : 1)) : fx(S, "numb_back") ? 0.05 : S.hero.sens.ass * (fx(S, "keen_back") ? 2 : 1);
/** W-3: the largest toy the castle has; the workshop in the village makes bigger ones. */
export const toyMax = (S: CastleState) => Math.min(11, 4 + (S.eco.b.workshop ?? 0) * 2 + (S.flags.toys ?? 0)); // W-3: plus toys bought at the market
export const toyPrice = (S: CastleState) => 40 + 20 * (S.flags.toys ?? 0);
/** W-4: who holds the key of the cage right now (it can be stolen). */
export const keyHolder = (S: CastleState): HeroineId | null => (ruleHolder(S, "cage") ? S.key ?? ruleHolder(S, "cage") : null);
/** Sheet row 33: Marta's key sealed by Isolde - while the two are on good terms, no charm opens the cage. */
export const sealedKey = (S: CastleState) => ruleHolder(S, "cage") === "marta" && S.her.isolde.mood >= 0 && S.her.marta.power >= 50;
/** May he not finish at all right now, whoever tries (a potion or a seal)? */
export const dryLocked = (S: CastleState) => fx(S, "dry_lock");
/** castle-140 (playtest 139 #36 #38 "it goes against Marta's request, and I had no choice"; #22 the seals): may he spill without anyone deciding it -
 * in the corridor, under the table, from a spell or a snap. Not in the belt, not under the dry potion or the limp one, not through Isolde's seals,
 * and not while one of them asked him to hold out till the evening (unless it is she who does it). */
export const spillOk = (S: CastleState, by?: HeroineId): boolean => {
  if (dryLocked(S) || fx(S, "limp") || fx(S, "seal_zone") || (fx(S, "seal") && by !== "isolde") || ruleHolder(S, "cage")) return false;
  const r = S.request;
  return !(r && r.id === "hold" && !r.done && r.until > S.now && r.who !== by);
};

/** He drinks it (or it is slipped to him). */
export function drink(ctx: Ctx, id: string): void {
  const S = cs(ctx.state), hero = S.hero, p = POTIONS.find((x) => x.id === id)!;
  (S.seen ??= {})[`potion:${id}`] = (S.seen[`potion:${id}`] ?? 0) + 1; // castle-133: coverage by potion (Alexey 11.12: "is everything there enough?")
  if (p.hours) S.effects[id] = S.now + p.hours * 60;
  if (id === "cold") hero.arousal = hero.arousal / 2;
  if (id === "numb_front") delete S.effects.numb_back; // never both zones at once
  if (id === "numb_back") delete S.effects.numb_front;
  if (id === "tighten") hero.stretch = Math.max(0, hero.stretch - 1);
  if (id === "size_up") hero.size = Math.min(2, hero.size + 1);
  if (id === "size_down") hero.size = Math.max(0, hero.size - 1);
}

export function registerAlchemy(api: ModApi): void {
  const free = (state: GameState) => !cs(state).prompt && !cs(state).scene && !cs(state).hero.task && !cs(state).hero.bound;
  const A = (type: string, payload: Record<string, string | number>): Action => ({ type, payload });

  api.actions.register({
    id: "castle/brew",
    labelKey: "act.brew",
    describe: (a) => { const r = recipe(a.payload!.id as string); return { key: r.comp ? (r.essence ? "act.brew.3" : "act.brew.2") : "act.brew", params: { potion: `potion.${a.payload!.id}`, herbs: r.herbs, comp: `comp.${r.comp ?? "fireflower"}` } }; },
    // M-6: brewing is simple - herbs from the common stock, half an hour at Veda's table; the strongest need her essence (V-3)
    enumerate: (state) => (free(state) && (state.where[HERO] === "infirmary" || state.where[HERO] === "laboratory") ? POTIONS.filter((p) => p.level <= potionLevel(cs(state)) && canBrew(cs(state), p.id)).map((p) => A("castle/brew", { id: p.id, herbs: p.level * 2 })) : []),
    apply(ctx, a) {
      const S = cs(ctx.state), id = a.payload!.id as string;
      const r = recipe(id);
      S.eco.herbs -= r.herbs;
      if (r.comp) S.eco.comp = { ...(S.eco.comp ?? {}), [r.comp]: (S.eco.comp?.[r.comp] ?? 1) - 1 };
      if (r.essence) S.eco.essence -= 1;
      const twice = ctx.state.where[HERO] === "laboratory" && ctx.rng.chance(0.35); // R-3: the laboratory - the good glassware sometimes yields a second vial
      S.stash[id] = (S.stash[id] ?? 0) + (twice ? 2 : 1);
      stat(ctx, "brews");
      advance(ctx, 30);
      report(ctx, [{ key: twice ? "brew.done.twice" : "brew.done", params: { potion: `potion.${id}` } }]);
    },
  });
  api.actions.register({
    id: "castle/drink",
    labelKey: "act.drink",
    describe: (a) => ({ key: a.payload!.her ? "act.give" : "act.drink", params: { potion: `potion.${a.payload!.id}`, name: `name.${a.payload!.her ?? ""}` } }),
    enumerate(state) {
      const S = cs(state);
      if (!free(state)) return [];
      const here = HEROINES.filter((h) => state.where[h] === state.where[HERO] && S.her[h].doing !== "sleep");
      return POTIONS.filter((p) => (S.stash[p.id] ?? 0) > 0).flatMap((p) => (p.her ? here.map((her) => A("castle/drink", { id: p.id, her })) : [A("castle/drink", { id: p.id })]));
    },
    apply(ctx, a) {
      const S = cs(ctx.state), id = a.payload!.id as string, her = a.payload!.her as HeroineId | undefined;
      S.stash[id]! -= 1;
      const lines: Line[] = [{ key: her ? `potion.${id}.given` : `potion.${id}.drunk`, params: { name: `name.${her ?? ""}` } }];
      if (her) {
        const h = S.her[her], p = POTIONS.find((x) => x.id === id)!;
        if (p.hours) S.effects[`${id}_${her}`] = S.now + p.hours * 60;
        if (id === "passion") h.desire = clamp(h.desire + 50, 0, 100);
        if (id === "peace") {
          h.desire = clamp(h.desire - 50, 0, 100);
          // she may notice what he slipped her
          if (ctx.rng.chance(0.3)) (h.mood = clamp(h.mood - 8, -100, 100)), lines.push({ key: "potion.peace.noticed", params: { name: `name.${her}` } });
        }
        if (id === "futa" || id === "bloom" || id === "giant") h.desire = clamp(h.desire + 20, 0, 100);
      } else {
        const size0 = S.hero.size;
        drink(ctx, id);
        if ((id === "size_down" || id === "size_up") && S.hero.size === size0) lines.splice(0, 1, { key: `potion.${id}.none` }); // 07.12 (#45): a second vial does nothing more
      }
      // 09.12 night (pack_new "размер и зелья"): what it looks like - a picture of the moment, with her who saw it (or drank it)
      const MOM: Record<string, string[]> = { size_up: ["potion_growth", "size_huge", "size_compare", "size_vial"], size_down: ["size_tiny", "size_shrink_his", "size_compare"], full_cup: ["potion_flood"], heat: ["potion_lust"], keen_front: ["potion_sensitive"], keen_back: ["potion_sensitive"], pliant: ["charm_kneel"], passion: ["potion_heat_her"], bloom: ["breast_grow", "bloom_show"], truth: ["truth_confess"], giant: ["potion_giant_her"] };
      const witness = her ?? HEROINES.find((x) => ctx.state.where[x] === ctx.state.where[HERO] && S.her[x].doing !== "sleep" && !(S.scene && S.scene.who === x));
      if (witness && MOM[id] && lines[0]!.key !== `potion.${id}.none`) {
        const can = MOM[id]!.filter((x) => hasPic(witness, x)), k = can.length ? ctx.rng.pick(can) : MOM[id]![0]!;
        setMoment(S, [witness], k, 30);
        lines.push({ key: vary(ctx, `pmom.${k}.1`), params: { name: `name.${witness}` } });
      }
      report(ctx, lines);
    },
  });
  api.actions.register({
    id: "castle/cast",
    labelKey: "act.cast",
    describe: (a) => ({ key: a.payload!.her ? "act.cast.her" : "act.cast", params: { spell: `spell.${a.payload!.id}`, mana: a.payload!.mana as number, name: `name.${a.payload!.her ?? ""}` } }),
    enumerate(state) {
      const S = cs(state);
      if (!free(state)) return [];
      const sealed = fx(S, "seal") || fx(S, "seal_zone") || !!ruleHolder(S, "cage");
      return SPELLS.filter((s) => s.level <= spellLevel(S) && S.hero.mana >= s.mana && (s.id !== "dispel" || sealed)).flatMap((s) =>
        s.her ? HEROINES.filter((h) => S.her[h].doing !== "sleep" && S.her[h].intent === "none").map((her) => A("castle/cast", { id: s.id, mana: s.mana, her })) : [A("castle/cast", { id: s.id, mana: s.mana })]);
    },
    apply(ctx, a) {
      const S = cs(ctx.state), id = a.payload!.id as string, her = a.payload!.her as HeroineId | undefined;
      S.hero.mana -= a.payload!.mana as number;
      (S.seen ??= {})[`spell:${a.payload!.id}`] = (S.seen[`spell:${a.payload!.id}`] ?? 0) + 1;
      const lines: Line[] = [{ key: `spell.${id}.cast`, params: { name: `name.${her ?? ""}` } }];
      if (id === "silence") S.effects.silence = S.now + 180;
      if (id === "quick_hands") S.effects.quick_hands = S.now + 8 * 60;
      if (id === "clear_head") S.effects.clear_head = S.now + 60;
      if (id === "misdirect") S.effects.misdirect = S.now + 6 * 60;
      if (id === "veil") S.effects.veil = S.now + 60; // sheet row 41: unseen for up to an hour - nobody finds him, and he can catch them unawares
      if (id === "good_hour") ctx.emit("castle:eco:tick");
      if (id === "call" && her) {
        // sheet row 39: his side of free use - her desire goes up and she comes
        S.her[her].desire = clamp(S.her[her].desire + 40, 0, 100);
        S.her[her].intent = "coming";
        schedule(ctx, S.now + 5, "approach", her);
      }
      if (id === "dispel") {
        // sheet row 40: a way out of a heavy contract - and she does not like it
        if (fx(S, "seal") || fx(S, "seal_zone")) (delete S.effects.seal), (delete S.effects.seal_zone), (S.her.isolde.mood = clamp(S.her.isolde.mood - 10, -100, 100)), lines.push({ key: "spell.dispel.seal" });
        else if (sealedKey(S)) lines.push({ key: "spell.dispel.sealed" });
        else {
          const holder = ruleHolder(S, "cage")!;
          S.effects.unlocked = S.now + 60;
          S.her[holder].mood = clamp(S.her[holder].mood - 6, -100, 100);
          lines.push({ key: "spell.dispel.cage" });
        }
      }
      report(ctx, lines);
    },
  });
  // W-5: gifts from the market in the village - once a day for each of them
  api.actions.register({
    id: "castle/gift",
    labelKey: "act.gift",
    describe: (a) => ({ key: "act.gift", params: { name: `name.${a.payload!.her}`, coin: a.payload!.coin as number } }),
    enumerate: (state) => (free(state) && state.where[HERO] === "village" && cs(state).hero.coin >= giftPrice(cs(state)) ? HEROINES.filter((h) => (cs(state).gifted[h] ?? -1) < Math.floor(cs(state).now / DAY)).map((her) => A("castle/gift", { her, coin: giftPrice(cs(state)) })) : []),
    apply(ctx, a) {
      const S = cs(ctx.state), her = a.payload!.her as HeroineId;
      earn(S, -(a.payload!.coin as number ?? 30));
      S.gifted[her] = Math.floor(S.now / DAY);
      // castle-121 (#46): bought in the village, given in person - like the ribbon
      S.flags[`carry_gift_${her}`] = 1;
      return report(ctx, [{ key: "carry.bought.gift", params: { name: `name.${her}` } }]);
    },
  });
  // castle-121 (#46): what he bought for her he gives her himself, when she is in the room
  api.actions.register({
    id: "castle/hand",
    labelKey: "act.hand",
    describe: (a) => ({ key: `act.hand.${a.payload!.what}`, params: { name: `name.${a.payload!.her}` } }),
    enumerate: (state) => {
      const S = cs(state);
      if (!free(state)) return [];
      return HEROINES.filter((h) => state.where[h] === state.where[HERO] && S.her[h].doing !== "sleep").flatMap((her) => (["gift", "gown"] as const).filter((w) => S.flags[`carry_${w}_${her}`]).map((what) => A("castle/hand", { her, what })));
    },
    apply(ctx, a) {
      const S = cs(ctx.state), her = a.payload!.her as HeroineId, what = a.payload!.what as string;
      delete S.flags[`carry_${what}_${her}`];
      advance(ctx, 2);
      if (what === "gown") {
        S.her[her].gown = true;
        S.her[her].favor = clamp(S.her[her].favor + 10, -100, 100);
        S.her[her].mood = clamp(S.her[her].mood + 8, -100, 100);
        S.her[her].desire = clamp(S.her[her].desire + 10, 0, 100);
        return report(ctx, [{ key: `outfit.${her}` }]);
      }
      stat(ctx, "gifts");
      if (birthdayToday(S.now) === her) (S.her[her].favor = clamp(S.her[her].favor + 6, -100, 100)), (S.her[her].mood = clamp(S.her[her].mood + 10, -100, 100)), S.missed.push({ key: `bday.gift.${her}` }); // on her birthday a gift counts twice
      S.her[her].mood = clamp(S.her[her].mood + 5, -100, 100);
      report(ctx, [{ key: `gift.${her}` }]);
    },
  });

  // W-3: the market in the village - herbs for coin, and a toy one size bigger than the castle has
  api.actions.register({
    id: "castle/buy",
    labelKey: "act.buy",
    describe: (a) => ({ key: `act.buy.${a.payload!.what}`, params: { coin: a.payload!.coin as number, potion: `potion.${a.payload!.id ?? "heat"}`, comp: `comp.${a.payload!.id ?? "fireflower"}` } }),
    enumerate(state) {
      const S = cs(state);
      if (!free(state) || state.where[HERO] !== "village") return [];
      const out: Action[] = [];
      if (S.hero.coin >= 15 && S.eco.herbs < 30) out.push(A("castle/buy", { what: "herbs", coin: 15 }));
      if (toyMax(S) < 11 && S.hero.coin >= toyPrice(S)) out.push(A("castle/buy", { what: "toy", coin: toyPrice(S) }));
      // a wandering herbalist comes to the market on some days with two rare components
      const day = Math.floor(S.now / DAY);
      if (fairToday(S)) for (const c of COMPONENTS) if (S.hero.coin >= 18 && (S.flags[`fair_${c}`] ?? -1) !== day) out.push(A("castle/buy", { what: "fair", id: c, coin: 18 }));
      if (S.flags.herbalistDay === day) for (const c of COMPONENTS) if (S.flags[`herbalist_${c}`] && S.hero.coin >= S.flags[`herbalist_${c}`]!) out.push(A("castle/buy", { what: "comp", id: c, coin: S.flags[`herbalist_${c}`]! }));
      // the market buys what he brews
      // balance 05.12 (life bot): the apothecary takes at most three vials a day, at 6 / 15 / 30 - otherwise herbs -> vials -> coin was an endless loop
      const sold = S.flags.soldDay === day ? S.flags.soldN ?? 0 : 0;
      if (sold < 3) for (const [id, n] of Object.entries(S.stash)) if (n > 0) { const lv = POTIONS.find((p) => p.id === id)?.level ?? 1; out.push(A("castle/buy", { what: "sell", id, coin: [0, 6, 15, 30][lv]! })); }
      return out;
    },
    apply(ctx, a) {
      const S = cs(ctx.state), what = a.payload!.what as string;
      if (what === "fair") {
        const c = a.payload!.id as Component;
        earn(S, -18);
        S.eco.comp = { ...(S.eco.comp ?? {}), [c]: (S.eco.comp?.[c] ?? 0) + 1 };
        S.flags[`fair_${c}`] = Math.floor(S.now / DAY);
        return report(ctx, [{ key: "buy.fair", params: { comp: `comp.${c}` } }]);
      }
      if (what === "comp") {
        const c = a.payload!.id as Component;
        earn(S, -(a.payload!.coin as number));
        S.eco.comp = { ...(S.eco.comp ?? {}), [c]: (S.eco.comp?.[c] ?? 0) + 1 };
        delete S.flags[`herbalist_${c}`]; // one of each
        return report(ctx, [{ key: "buy.comp", params: { comp: `comp.${c}`, coin: a.payload!.coin as number } }]);
      }
      if (what === "sell") {
        const id = a.payload!.id as string;
        S.stash[id] = (S.stash[id] ?? 1) - 1;
        if (!S.stash[id]) delete S.stash[id];
        earn(S, a.payload!.coin as number);
        const today = Math.floor(S.now / DAY);
        S.flags.soldN = (S.flags.soldDay === today ? S.flags.soldN ?? 0 : 0) + 1;
        S.flags.soldDay = today;
        return report(ctx, [{ key: "buy.sell", params: { potion: `potion.${id}`, coin: a.payload!.coin as number } }]);
      }
      earn(S, -(a.payload!.coin as number));
      if (what === "herbs") S.eco.herbs = Math.min(30, S.eco.herbs + 5); // balance 05.12: was 8
      else S.flags.toys = (S.flags.toys ?? 0) + 1;
      report(ctx, [{ key: `buy.${what}`, params: { cm: cmStr(STRETCH_CM[toyMax(S)]!) } }]);
    },
  });

  // W-6: a dress from the village - once for each; she wears it when she is in the mood, and the day she first puts it on she comes to show it
  api.actions.register({
    id: "castle/outfit",
    labelKey: "act.outfit",
    describe: (a) => ({ key: "act.outfit", params: { name: `name.${a.payload!.her}`, coin: a.payload!.coin as number } }),
    enumerate: (state) => (free(state) && state.where[HERO] === "village" && cs(state).hero.coin >= dressPrice(cs(state)) ? HEROINES.filter((h) => !cs(state).her[h].gown && !cs(state).flags[`carry_gown_${h}`]).map((her) => A("castle/outfit", { her, coin: dressPrice(cs(state)) })) : []),
    apply(ctx, a) {
      const S = cs(ctx.state), her = a.payload!.her as HeroineId;
      earn(S, -(a.payload!.coin as number ?? 60));
      S.flags[`carry_gown_${her}`] = 1; // castle-121 (#46): given in person
      report(ctx, [{ key: "carry.bought.gown", params: { name: `name.${her}` } }]);
    },
  });

  api.events.on("castle:hour", (ctx) => {
    const S = cs(ctx.state), hero = S.hero, hour = hourOf(S.now);
    const say = (key: string, who?: HeroineId, extra: Record<string, number> = {}) => S.missed.push({ key, params: { name: `name.${who ?? "lissa"}`, ...extra } });
    const awake = (h: HeroineId) => S.her[h].doing !== "sleep";
    if (hour % 2 === 0) hero.mana = Math.min(10, hero.mana + 1);
    if (hour === 7) {
      S.eco.herbs = Math.min(30, S.eco.herbs + 2); // M-6: Veda goes for herbs every morning
      if (findComponent(ctx, 0.1 + S.eco.hold.veda * 0.04)) S.flags.vedaFound = (S.flags.vedaFound ?? 0) + 1; // now and then she brings something rare (her garden helps)
    }
    if (hour === 8 && Math.floor(S.now / DAY) % 7 === 3) say("fair.today");
    if (hour === 8) {
      // the herbalist comes to the village on lucky days (about one in three), two components at 20-35 coins
      const day = Math.floor(S.now / DAY);
      for (const c of COMPONENTS) delete S.flags[`herbalist_${c}`];
      if (ctx.rng.chance(0.35)) {
        S.flags.herbalistDay = day;
        const two = [...COMPONENTS].map((c) => [c, ctx.rng.float()] as const).sort((x, y) => x[1] - y[1]).slice(0, 2);
        for (const [c] of two) S.flags[`herbalist_${c}`] = ctx.rng.int(20, 35);
      }
    }
    if (hour === 7 && fx(S, "dream")) (hero.arousal += 20), say("potion.dream.morning"), delete S.effects.dream;
    // sheet column "Кто применяет": "пьёт любая" - in the evening a heroine in a good mood may take something herself, for the night ahead
    if (hour === 20) for (const h of HEROINES) {
      const her = S.her[h];
      if (!awake(h) || her.mood < 10 || her.desire < 35 || !ctx.rng.chance(0.07)) continue;
      const lv = potionLevel(S);
      const pick = ctx.rng.pick([
        "passion",
        ...(!fx(S, `futa_${h}`) && !blocked(S, "futa") && has(S, h, "futa") ? ["futa"] : []), // castle-134: her clause is enough, no laboratory needed
        ...(lv >= 1 && !fx(S, `bloom_${h}`) ? ["bloom"] : []), // castle-139: bots never reached it at 2
        ...(lv >= 2 && !fx(S, `giant_${h}`) ? ["giant"] : []), // 09.12 (Alexey: "пусть сама пьёт"): the giant potion is only hers - for two hours, and she comes for him
      ]);
      if (pick === "passion") her.desire = clamp(her.desire + 30, 0, 100);
      else if (pick === "giant") { S.effects[`giant_${h}`] = S.now + 120; her.desire = 100; setMoment(S, [h], "potion_giant_her", 30); }
      else S.effects[`${pick}_${h}`] = S.now + (pick === "futa" ? 12 : 24) * 60;
      if (pick === "bloom" && hasPic(h, "bloom_show")) setMoment(S, [h], "bloom_show", 30); // castle-138: she shows him what the vial did to her
      say(`potion.self.${pick}`, h);
      (S.seen ??= {})[`potion:${pick}`] = (S.seen[`potion:${pick}`] ?? 0) + 1; // castle-134: her own evening vial is counted too (133 counted only what he drank or gave - and reported "never")
      S.flags.notice = 1;
      break;
    }
    // W-3, W-7: his own potions - Marta goes through his things now and then and takes what helps him slip her rules, unless he hid them well
    const stashN = Object.values(S.stash).reduce((a, b) => a + b, 0);
    if (hour === 15 && stashN >= 2 && awake("marta") && (S.flags.hiddenUntil ?? 0) <= S.now && ctx.rng.chance(0.12)) {
      const take = ["cold", "clarity", "tighten", "numb_front", "hair_trigger"].find((id) => (S.stash[id] ?? 0) > 0) ?? Object.keys(S.stash).find((id) => (S.stash[id] ?? 0) > 0)!;
      S.stash[take] = (S.stash[take] ?? 1) - 1;
      if (!S.stash[take]) delete S.stash[take];
      say("stash.found", "marta");
      S.flags.notice = 1;
    }
    // castle-127 (#93 "they do not buy bigger toys themselves"): when he has grown into the biggest one, the one who works his behind brings the next size from the village
    if (hour === 11 && toyMax(S) < 11 && hero.stretch >= toyMax(S) - 1 && (S.flags.toyBuyAt ?? -1e9) < S.now - 2 * DAY) {
      const buyer = (["marta", "veda", "lissa", "isolde", "ingrid"] as HeroineId[]).find((h) => awake(h) && ["toy_in", "pegging", "fingers_in", "in_and_stroke", "size"].some((c) => has(S, h, c)));
      if (buyer && ctx.rng.chance(0.6)) {
        S.flags.toys = (S.flags.toys ?? 0) + 1;
        S.flags.toyBuyAt = S.now;
        S.missed.push({ key: vary(ctx, `toy.bought.${buyer}.1` in castleRu ? `toy.bought.${buyer}.1` : "toy.bought.1"), params: { name: `name.${buyer}`, cm: cmStr(STRETCH_CM[toyMax(S)]!) } });
      }
    }
    if (hero.asleep || S.scene || hero.bound) return;
    // --- potions slipped to him (sheet column "Кто применяет"): with the clause "dose" by anyone, without it only Lissa's prank with heat-grass ---
    if (hour === 9) {
      const SLIP: Record<HeroineId, string[]> = { marta: ["dry_lock", "numb_front", "limp"], ingrid: ["hair_trigger", "keen_back", "heat", "limp"], lissa: ["heat", "keen_front", "hair_trigger"], isolde: ["dry_lock", "numb_front", "dream", "limp"], veda: ["heat", "full_cup", "pliant", "keen_back"] };
      for (const h of HEROINES) {
        const allowed = has(S, h, "dose");
        if (!awake(h) || !ctx.rng.chance(allowed || has(S, h, "size") ? 0.3 : h === "lissa" ? 0.04 : 0)) continue; // castle-127: twice as often
        // castle-134 (Alexey 11.12, agreed): with "size" written she changes his size herself, without waiting for his laboratory - bots never reached a size potion in 189 days.
        // Marta and Isolde like him small, Veda and Lissa big, Ingrid either; at the end of the scale she brings him back a step.
        const want = h === "marta" || h === "isolde" ? "size_down" : h === "ingrid" ? ctx.rng.pick(["size_down", "size_up"]) : "size_up";
        const sizeId = has(S, h, "size") && ctx.rng.chance(0.35) ? (want === "size_down" && hero.size === 0 ? "size_up" : want === "size_up" && hero.size === 2 ? "size_down" : want) : null;
        const id = sizeId ?? (allowed ? ctx.rng.pick(SLIP[h]) : "heat");
        drink(ctx, id);
        if (sizeId) setMoment(S, [h], sizeId === "size_down" ? "size_shrink_his" : "size_huge", 8); // her vial and what it did - a frame of its own (all five have both)
        S.missed.push({ key: "potion.slipped", params: { name: `name.${h}`, potion: `potion.${id}` } });
        break;
      }
    }
    // castle-127 (#104 "they barely move the contract"): between councils, one who is beside him in a quiet hour proposes a line herself - "let us write in..."
    if (hour >= 10 && hour <= 20 && !S.prompt && !S.scene && !hero.task?.away && (S.flags.talkOfferAt ?? -1e9) < S.now - 2 * DAY) {
      const her = HEROINES.find((h) => awake(h) && ctx.state.where[h] === ctx.state.where[HERO] && S.her[h].intent === "none" && S.her[h].favor >= 0 && S.her[h].desire >= 40 && nextWish(S, h));
      if (her && ctx.rng.chance(0.3)) {
        S.flags.talkOfferAt = S.now;
        S.prompt = { kind: "offer", who: her, clause: nextWish(S, her)!, why: "act", line: `offer.talk.${her}` } as never;
        return;
      }
    }
    // castle-127 (#104 "spells - only Isolde's now and then"): Lissa sends a dream at night, and lends him her mouth from afar
    if (hour === 6 && awake("lissa") && S.her.lissa.desire >= 50 && ctx.rng.chance(0.12)) (hero.arousal += 20), S.missed.push({ key: vary(ctx, "spell.dream.1"), params: { name: "name.lissa" } });
    // --- magic of Lissa and Isolde from afar (sheet rows 23-31) ---
    const remoteOk = !((S.flags.remoteAt ?? -1e9) > S.now - 50 || S.flags.activity), n0 = S.missed.length; // castle-140 (#42 "a mess of text"): one thing from afar in an hour, none while he plays a game with her
    const mage = (["lissa", "isolde"] as HeroineId[]).find((h) => awake(h) && S.her[h].desire >= 45 && S.her[h].intent === "none");
    const near = (["lissa", "isolde"] as HeroineId[]).find((h) => awake(h) && ctx.state.where[h] === ctx.state.where[HERO]);
    if (!remoteOk) { /* the hour has had its moment already */ }
    else if (mage && hero.task && ctx.rng.chance(0.15)) (hero.arousal += 8), say(mage === "lissa" && ctx.rng.chance(0.4) ? "spell.phantom" : "spell.whisper", mage); // row 24: a voice in his head while he works; castle-127: Lissa's phantom mouth
    else if (awake("lissa") && hero.task && ["court", "guests", "duo_isolde"].includes(hero.task.id) && ctx.rng.chance(0.1)) {
      // row 23: an unseen hand before people - with a check of his face
      hero.arousal += 12;
      const kept = fx(S, "silence") || !ctx.rng.chance(clamp((hero.arousal - 30) / 100, 0.05, 0.8));
      hero.name = clamp(hero.name + (kept ? 0.5 : -3), 0, 100);
      say("spell.unseen_hand", "lissa");
      setMoment(S, ["lissa"], "unseen_touch", 20); // sheet row 47
      say(kept ? "face.kept" : "face.lost", undefined, { n: 3 });
    } else if (S.side.some((x) => x.kind === "solo" && (x.who[0] === "lissa" || x.who[0] === "isolde")) && ctx.rng.chance(0.5)) {
      (hero.arousal += 20), say("spell.echo", S.side.find((x) => x.kind === "solo")!.who[0]); // row 25: he feels what she feels
    } else if (near && hero.arousal >= 80 && spillOk(S, near) && ctx.rng.chance(0.1)) {
      say("spell.pass", near); // row 31: pushed over the top without a touch
      S.missed.push(...orgasm(ctx, "handsfree"));
      if (hasPic(near, "fin_handsfree")) setMoment(S, [near], "fin_handsfree", 8);
      S.flags.notice = 1;
    } else if (fx(S, "word") && HEROINES.some((h) => awake(h) && ctx.state.where[h] === ctx.state.where[HERO]) && ctx.rng.chance(0.08)) {
      (hero.arousal += 25), say("spell.word", HEROINES.find((h) => awake(h) && ctx.state.where[h] === ctx.state.where[HERO])); // row 27
    }
    // castle-136 (Alexey 11.12): the linked toy - she strokes a rune toy somewhere, he feels it on himself; puppet hands - his own hands move by her will
    if (!remoteOk || S.missed.length > n0) { /* one at a time */ }
    else if (mage && hero.task && hasPic(mage, "linked_toy") && ctx.rng.chance(0.03)) (hero.arousal += 15), setMoment(S, [mage], "linked_toy", 15), say(vary(ctx, "spell.linked_toy.1"), mage);
    else if (near && !hero.task && !S.scene && hasPic(near, "puppet_hands") && S.her[near].desire >= 40 && ctx.rng.chance(0.1)) {
      (hero.arousal += 25), setMoment(S, [near], "puppet_hands", 15), say(vary(ctx, "spell.puppet_hands.1"), near);
      if (hero.arousal >= 100 && spillOk(S, near)) S.missed.push(...orgasm(ctx, "handsfree")), hasPic(near, "fin_handsfree") && setMoment(S, [near], "fin_handsfree", 8);
    }
    if (S.missed.length > n0) S.flags.remoteAt = S.now;
    // castle-136: the casts - Veda takes a cast of him once; later any of them plays with the copy in front of him (laughs at the tiny one, uses or sucks the big one)
    if (hour === 11 && !S.flags.cast && awake("veda") && hasPic("veda", "cast_make") && ctx.rng.chance(0.15)) (S.flags.cast = 1), (hero.arousal += 8), setMoment(S, ["veda"], "cast_make", 15), say(vary(ctx, "cast.make.1"), "veda");
    else if (hour === 20 && S.flags.cast && !S.scene) {
      const h = S.flags.activity || S.hero.task ? undefined : HEROINES.find((x) => awake(x) && ctx.state.where[x] === ctx.state.where[HERO] && S.her[x].intent === "none" && S.her[x].desire >= 40 && ctx.rng.chance(0.08)); // castle-142 (#60 "Lissa plays with my copy while I play chess with Isolde"): only the one in his room, not during a game or work
      const k = ctx.rng.pick(hero.size === 0 ? ["cast_show", "cast_show", "cast_two_compare", "cast_ride_big"] : ["cast_suck", "cast_self", "cast_two_compare", "cast_ride_big"]); // castle-138: the two copies side by side; she rides the big one in front of him
      if (h && hasPic(h, k)) (hero.arousal += 14), (S.her[h].desire = clamp(S.her[h].desire + 8, 0, 100)), setMoment(S, [h], k, 15), say(vary(ctx, `cast.${k}.1`), h);
    }
    // castle-137: under her potion of turning she lays hers next to his; Veda keeps her ledger of him (once in a few days: a tape and a quill)
    const fh = hour === 21 && !S.scene ? HEROINES.find((x) => awake(x) && fx(S, `futa_${x}`) && hasPic(x, "futa_compare")) : undefined;
    if (fh && ctx.rng.chance(0.5)) (hero.arousal += 12), setMoment(S, [fh], "futa_compare", 12), say(vary(ctx, "futa.compare.1"), fh);
    if (hour === 12 && awake("veda") && !S.scene && hasPic("veda", "ledger_measure") && (S.flags.ledgerAt ?? -9999) < S.now - 4 * 1440 && ctx.rng.chance(0.2)) (S.flags.ledgerAt = S.now), (hero.arousal += 8), setMoment(S, ["veda"], "ledger_measure", 12), S.missed.push({ key: vary(ctx, "ledger.measure.1"), params: { name: "name.veda", cm: [9, 14, 21][hero.size] ?? 14, days: hero.daysDry } });
    // castle-136: the Contract is lived more openly - one line when the castle learns more
    if ((S.flags.openKnown ?? 0) > openLevel(S)) S.flags.openKnown = openLevel(S); // castle-142: the slower scale - an old save steps back quietly
    if (hour === 8 && openLevel(S) > (S.flags.openKnown ?? 0)) (S.flags.openKnown = openLevel(S)), say(`open.level.${openLevel(S)}`), S.missed.push({ key: (S.flags.seen ?? 0) >= 4 ? "open.why.seen" : "open.why.lines", params: { n: S.contract.clauses.length, seen: S.flags.seen ?? 0 } }); // castle-140 (#43 "why did the contract open?")
    // row 32: the enchanted toy works by itself and listens to its mistress from afar
    const toy = ruleHolder(S, "wear_toy");
    if (toy && (toy === "marta" || toy === "ingrid") && ctx.rng.chance(0.12)) (hero.arousal += 10), say("item.toy", toy);
    // row 38: "a good hour" as Isolde's gift when she is pleased
    if (hour === 12 && S.her.isolde.mood >= 30 && ctx.rng.chance(0.2)) ctx.emit("castle:eco:tick"), say("spell.good_hour.gift", "isolde");
    // W-4: the key changes hands - Lissa or Ingrid steal it, Marta takes it back in the evening
    const holder = ruleHolder(S, "cage");
    if (holder && hour === 11 && !S.key && ctx.rng.chance(0.12)) {
      S.key = (["lissa", "ingrid"] as HeroineId[]).filter((h) => h !== holder)[ctx.rng.int(0, 1)] ?? "lissa";
      S.missed.push({ key: "key.stolen", params: { name: `name.${S.key}`, holder: `name.${holder}` } }, rival(S, S.key, holder, "key"));
    } else if (holder && hour === 20 && S.key && S.key !== holder) {
      S.her[holder].mood = clamp(S.her[holder].mood - 5, -100, 100);
      S.missed.push({ key: "key.back", params: { name: `name.${S.key}`, holder: `name.${holder}` } });
      S.key = null;
    }
    if (!holder) S.key = null;
  }, 0, "effects");
}
