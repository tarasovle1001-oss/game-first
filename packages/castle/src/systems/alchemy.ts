// Potions, magic and things (M-1..M-8, W-3..W-5). NOTE: the lists here are Claude's short selection; the accepted sheet "Зелья и магия"
// (21 potions, 17 spells, 2 enchanted things) is not synced row by row yet.
// Potions work for hours or days and change the body and the scales (M-1); magic is instant and brief (M-2); his magic is about work and ways out (M-5, G-2).
import type { Action, Ctx, GameState, ModApi } from "@tc/core";
import { advance } from "../clock";
import { clamp, cs, DAY, HERO, HEROINES, hourOf, type CastleState, type HeroineId } from "../state";
import { ruleHolder } from "./contract";
import { earn } from "./economy";
import { report } from "./heroines";

export const POTIONS: { id: string; level: number; hours: number }[] = [
  { id: "calm", level: 1, hours: 0 }, { id: "ardor", level: 1, hours: 12 }, { id: "keen", level: 1, hours: 24 }, { id: "numb", level: 2, hours: 24 }, { id: "deep", level: 2, hours: 24 },
  { id: "pliant", level: 2, hours: 24 }, { id: "tighten", level: 2, hours: 0 }, { id: "stamina", level: 2, hours: 24 }, { id: "longing", level: 3, hours: 0 }, { id: "fever", level: 3, hours: 48 },
  // H-16: body changes - limited scenes of their own, not an axis of the whole game
  { id: "size_up", level: 3, hours: 0 }, { id: "size_down", level: 2, hours: 0 }, { id: "bloom", level: 2, hours: 48 }, { id: "futa", level: 3, hours: 12 },
];
/** Potions that are given to a heroine, not drunk by him. */
export const FOR_HER = ["longing", "bloom", "futa"];
export const SPELLS: { id: string; level: number; mana: number }[] = [{ id: "cool", level: 1, mana: 2 }, { id: "focus", level: 1, mana: 2 }, { id: "veil", level: 2, mana: 3 }, { id: "unlock", level: 3, mana: 5 }];
export const fx = (S: CastleState, id: string) => (S.effects[id] ?? 0) > S.now;
/** M-4: what he may brew and cast grows with Veda's garden, the laboratory, the library and his title. */
export const potionLevel = (S: CastleState) => 1 + (S.eco.chambers.includes("laboratory") ? 1 : 0) + (S.eco.chambers.includes("laboratory") && S.eco.hold.veda >= 3 ? 1 : 0);
export const spellLevel = (S: CastleState) => 1 + (S.eco.chambers.includes("library") ? 1 : 0) + (S.eco.title >= 1 && S.eco.chambers.includes("library") ? 1 : 0);
/** S-11 with potions on top: how much an act in this zone gives him. Both zones are never dulled at once. */
export const sens = (S: CastleState, zone: "penis" | "ass") => (zone === "penis" ? (fx(S, "numb") ? 0.3 : S.hero.sens.penis + (fx(S, "keen") ? 0.4 : 0)) : S.hero.sens.ass + (fx(S, "deep") ? 0.5 : 0));
/** W-3: the largest toy the castle has; the workshop in the village makes bigger ones. */
export const toyMax = (S: CastleState) => Math.min(11, 4 + (S.eco.b.workshop ?? 0) * 2);
/** W-4: who holds the key of the cage right now (it can be stolen). */
export const keyHolder = (S: CastleState): HeroineId | null => (ruleHolder(S, "cage") ? S.key ?? ruleHolder(S, "cage") : null);

export function drink(ctx: Ctx, id: string, by: "self" | HeroineId): void {
  const S = cs(ctx.state), hero = S.hero, p = POTIONS.find((x) => x.id === id)!;
  if (p.hours) S.effects[id] = S.now + p.hours * 60;
  if (id === "calm") hero.arousal = Math.max(0, hero.arousal - 40);
  if (id === "ardor") hero.arousal += 30;
  if (id === "numb") delete S.effects.keen;
  if (id === "keen") delete S.effects.numb;
  if (id === "tighten") hero.stretch = Math.max(0, hero.stretch - 2);
  if (id === "fever") hero.daysDry += 3;
  if (id === "size_up") hero.size = Math.min(2, hero.size + 1);
  if (id === "size_down") hero.size = Math.max(0, hero.size - 1);
  void by;
}

export function registerAlchemy(api: ModApi): void {
  const free = (state: GameState) => !cs(state).prompt && !cs(state).scene && !cs(state).hero.task && !cs(state).hero.bound;
  const A = (type: string, payload: Record<string, string | number>): Action => ({ type, payload });

  api.actions.register({
    id: "castle/brew",
    labelKey: "act.brew",
    describe: (a) => ({ key: "act.brew", params: { potion: `potion.${a.payload!.id}`, herbs: a.payload!.herbs as number } }),
    // M-6: brewing is simple - herbs from the common stock, half an hour at Veda's table
    enumerate: (state) => (free(state) && state.where[HERO] === "infirmary" ? POTIONS.filter((p) => p.level <= potionLevel(cs(state)) && cs(state).eco.herbs >= p.level * 2 && (p.level < 3 || cs(state).eco.essence >= 1)).map((p) => A("castle/brew", { id: p.id, herbs: p.level * 2 })) : []),
    apply(ctx, a) {
      const S = cs(ctx.state), id = a.payload!.id as string;
      S.eco.herbs -= a.payload!.herbs as number;
      if (POTIONS.find((p) => p.id === id)!.level >= 3) S.eco.essence -= 1; // V-3
      S.stash[id] = (S.stash[id] ?? 0) + 1;
      advance(ctx, 30);
      report(ctx, [{ key: "brew.done", params: { potion: `potion.${id}` } }]);
    },
  });
  api.actions.register({
    id: "castle/drink",
    labelKey: "act.drink",
    describe: (a) => ({ key: a.payload!.her ? "act.give" : "act.drink", params: { potion: `potion.${a.payload!.id}`, name: `name.${a.payload!.her ?? ""}` } }),
    enumerate(state) {
      const S = cs(state);
      if (!free(state)) return [];
      const have = POTIONS.filter((p) => (S.stash[p.id] ?? 0) > 0);
      // "longing" is for her: he can offer it to whoever is in the room with him
      return have.flatMap((p) => (FOR_HER.includes(p.id) ? HEROINES.filter((h) => state.where[h] === state.where[HERO] && S.her[h].doing !== "sleep").map((her) => A("castle/drink", { id: p.id, her })) : [A("castle/drink", { id: p.id })]));
    },
    apply(ctx, a) {
      const S = cs(ctx.state), id = a.payload!.id as string, her = a.payload!.her as HeroineId | undefined;
      S.stash[id]! -= 1;
      if (her) {
        S.her[her].desire = clamp(S.her[her].desire + (id === "longing" ? 50 : 20), 0, 100);
        if (id !== "longing") S.effects[`${id}_${her}`] = S.now + POTIONS.find((p) => p.id === id)!.hours * 60;
      } else drink(ctx, id, "self");
      report(ctx, [{ key: her ? `potion.${id}.given` : `potion.${id}.drunk`, params: { name: `name.${her ?? ""}` } }]);
    },
  });
  api.actions.register({
    id: "castle/cast",
    labelKey: "act.cast",
    describe: (a) => ({ key: "act.cast", params: { spell: `spell.${a.payload!.id}`, mana: a.payload!.mana as number } }),
    enumerate(state) {
      const S = cs(state);
      if (!free(state)) return [];
      return SPELLS.filter((s) => s.level <= spellLevel(S) && S.hero.mana >= s.mana && (s.id !== "unlock" || ruleHolder(S, "cage"))).map((s) => A("castle/cast", { id: s.id, mana: s.mana }));
    },
    apply(ctx, a) {
      const S = cs(ctx.state), id = a.payload!.id as string;
      S.hero.mana -= a.payload!.mana as number;
      if (id === "cool") S.hero.arousal = Math.max(0, S.hero.arousal - 25);
      if (id === "focus") S.effects.focus = S.now + 180;
      if (id === "veil") S.effects.veil = S.now + 120; // M-8: unseen for two hours - nobody finds him, and he can catch them unawares
      if (id === "unlock") S.effects.unlocked = S.now + 60; // G-2: an hour out of the cage; the holder of the key will not like it if she learns
      report(ctx, [{ key: `spell.${id}.cast` }]);
    },
  });
  // W-5: gifts from the market in the village - once a day for each of them
  api.actions.register({
    id: "castle/gift",
    labelKey: "act.gift",
    describe: (a) => ({ key: "act.gift", params: { name: `name.${a.payload!.her}` } }),
    enumerate: (state) => (free(state) && state.where[HERO] === "village" && cs(state).hero.coin >= 30 ? HEROINES.filter((h) => (cs(state).gifted[h] ?? -1) < Math.floor(cs(state).now / DAY)).map((her) => A("castle/gift", { her })) : []),
    apply(ctx, a) {
      const S = cs(ctx.state), her = a.payload!.her as HeroineId;
      earn(S, -30);
      S.gifted[her] = Math.floor(S.now / DAY);
      S.her[her].favor = clamp(S.her[her].favor + 6, -100, 100);
      S.her[her].mood = clamp(S.her[her].mood + 5, -100, 100);
      report(ctx, [{ key: `gift.${her}` }]);
    },
  });

  api.events.on("castle:hour", (ctx) => {
    const S = cs(ctx.state), hero = S.hero, hour = hourOf(S.now);
    if (hour % 2 === 0) hero.mana = Math.min(10, hero.mana + 1);
    if (fx(S, "ardor") || fx(S, "fever")) hero.arousal += 2;
    if (hour === 7) S.eco.herbs = Math.min(30, S.eco.herbs + 2); // M-6: Veda goes for herbs every morning
    // M-2: Lissa's little spell from afar - he just suddenly feels warm
    if (!hero.asleep && !S.scene && S.her.lissa.desire >= 50 && S.her.lissa.doing !== "sleep" && ctx.rng.chance(0.06)) (hero.arousal += 10), S.missed.push({ key: "spell.lissa.itch" });
    // W-4: the key changes hands - Lissa or Ingrid steal it, Marta takes it back in the evening
    const holder = ruleHolder(S, "cage");
    if (holder && hour === 11 && !S.key && ctx.rng.chance(0.12)) {
      S.key = (["lissa", "ingrid"] as HeroineId[]).filter((h) => h !== holder)[ctx.rng.int(0, 1)] ?? "lissa";
      S.missed.push({ key: "key.stolen", params: { name: `name.${S.key}`, holder: `name.${holder}` } });
    } else if (holder && hour === 20 && S.key && S.key !== holder) {
      S.her[holder].mood = clamp(S.her[holder].mood - 5, -100, 100);
      S.missed.push({ key: "key.back", params: { name: `name.${S.key}`, holder: `name.${holder}` } });
      S.key = null;
    }
    if (!holder) S.key = null;
  });
}
