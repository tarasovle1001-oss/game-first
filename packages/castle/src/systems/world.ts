// castle-137 (Alexey 11.12: "he is a lord... his subjects, the people of the castle, the workers; with the outer world he does not deal at all except petitions and the court" -
// claude/game2-living-world.md, step 1 and a part of step 3): the people remember what he ruled - an echo of every suit comes back in a few days;
// short meetings with the people of the castle and the village where he happens to be; from the second level of openness they speak of what they have seen.
import type { Ctx, ModApi } from "@tc/core";
import { clamp, cs, DAY, HERO, hourOf, type HeroineId } from "../state";
import { CASES } from "./duties";
import { openLevel } from "./contract";
import { vary } from "./voice";
import { ru as castleRu } from "../locale/ru";

/** Rooms where somebody of the household is met, and how many lines each has (meet.<room>.N). */
const MEET: Record<string, number> = { yard: 4, kitchen: 4, village: 5, hall: 3, guardroom: 3, servants: 3, stairs: 2, storeroom: 2, armory: 2 };

/** Called when he has ruled on a suit: its echo is due in 2-5 days. */
export function rememberCase(ctx: Ctx, id: string, pick: "a" | "b"): void {
  const S = cs(ctx.state);
  if (!(`echo.${id}.${pick}` in castleRu)) return;
  S.flags[`echoAt_${id}`] = S.now + ctx.rng.int(2, 5) * DAY;
  S.flags[`echoPick_${id}`] = pick === "a" ? 1 : 2;
}

export function registerWorld(api: ModApi): void {
  api.events.on("castle:hour", (ctx) => {
    const S = cs(ctx.state), hero = S.hero, hour = hourOf(S.now);
    if (S.scene || hour < 8 || hour > 21) return;
    // --- echoes: one a day at most, in the morning ---
    if (hour === 10) {
      const due = Object.keys(CASES).find((id) => (S.flags[`echoAt_${id}`] ?? 0) > 0 && S.flags[`echoAt_${id}`]! <= S.now);
      if (due) {
        const pick = S.flags[`echoPick_${due}`] === 1 ? "a" : "b", [name, , her, mood] = CASES[due]![pick];
        S.flags[`echoAt_${due}`] = 0;
        S.missed.push({ key: `echo.${due}.${pick}` });
        // what he decided keeps working: the grateful bring a little, the wronged cost him a little of his name
        if (name > 0) (hero.coin += 3), (S.eco.earned += 3); else hero.name = clamp(hero.name - 1, 0, 100);
        if (her && mood) (S.her[her as HeroineId].mood = clamp(S.her[her as HeroineId].mood + Math.sign(mood) * 2, -100, 100)), S.missed.push({ key: `echo.her.${mood > 0 ? "glad" : "sour"}`, params: { name: `name.${her}` } });
        S.flags.notice = Math.max(S.flags.notice ?? 0, 1);
        return;
      }
    }
    // --- meetings: where he is, between his own affairs; not two in a row ---
    const room = ctx.state.where[HERO] as string, n = MEET[room];
    if (!n || hero.task || (S.flags.metAt ?? -999) > S.now - 180 || !ctx.rng.chance(0.14)) return;
    S.flags.metAt = S.now;
    const lvl = openLevel(S);
    // from level 2 a third of the meetings is about what the household has seen
    if (lvl >= 2 && ctx.rng.chance(0.35)) { S.missed.push({ key: vary(ctx, `meet.open${Math.min(lvl, 4)}.1`) }); hero.arousal += 3; return; }
    S.missed.push({ key: `meet.${room}.${ctx.rng.int(1, n)}` });
    if (ctx.rng.chance(0.3)) hero.name = clamp(hero.name + 0.5, 0, 100); // he is seen among his people
  });
}
