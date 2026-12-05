// Small life of the castle (05.12, Claude's own filling): titles for what he does a lot, the heroines' birthdays, a summary of yesterday in the morning, and the castle cat.
import type { Action, Ctx, ModApi } from "@tc/core";
import { advance } from "../clock";
import { ROOMS, roomOpen } from "../content/rooms";
import { clamp, cs, DAY, HERO, HEROINES, hourOf, type HeroineId } from "../state";
import { report } from "./heroines";

/** Titles: counter -> [threshold, title id]. A title is a first time in the chronicle and a line in the next report. */
const TITLES: Record<string, [number, string][]> = {
  fish: [[10, "fisher"], [40, "fisher2"]], chess: [[3, "chess"]], cards: [[3, "cards"]], gifts: [[8, "giver"]], requests: [[5, "helpful"], [20, "helpful2"]],
  brews: [[10, "brewer"], [40, "brewer2"]], scenes: [[25, "lover"], [100, "lover2"]], cases: [[8, "judge"]], fairs: [[3, "fair"]], treats: [[5, "cook"]], dice: [[5, "gambler"]],
};
export function stat(ctx: Ctx, id: string, n = 1): void {
  const S = cs(ctx.state), v = (S.flags[`stat_${id}`] = (S.flags[`stat_${id}`] ?? 0) + n);
  for (const [at, title] of TITLES[id] ?? []) if (v >= at && S.firsts[`ach_${title}`] === undefined) (S.firsts[`ach_${title}`] = S.now), S.missed.push({ key: `ach.${title}` });
}
/** Birthdays: day of the year (a "year" here is 84 days - four seasons). */
export const BIRTHDAY: Record<HeroineId, number> = { marta: 9, ingrid: 20, lissa: 31, isolde: 47, veda: 62 };
export const birthdayToday = (now: number): HeroineId | null => (Object.keys(BIRTHDAY) as HeroineId[]).find((h) => Math.floor(now / DAY) % 84 === BIRTHDAY[h]) ?? null;
const OPEN_ROOMS = (ch: string[]) => ROOMS.filter((r) => roomOpen(ch, r.id) && r.id !== "village").map((r) => r.id);

export function registerLife(api: ModApi): void {
  api.events.on("castle:hour", (ctx) => {
    const S = cs(ctx.state), hour = hourOf(S.now), bday = birthdayToday(S.now);
    // the cat goes where it likes; it likes the kitchen and wherever the sun is
    if (ctx.rng.chance(0.5)) S.flags.cat = ctx.rng.chance(0.3) ? ROOMS.findIndex((r) => r.id === "kitchen") : ROOMS.findIndex((r) => r.id === ctx.rng.pick(OPEN_ROOMS(S.eco.chambers)));
    if (hour === 8 && bday) S.missed.push({ key: `bday.${bday}` }), (S.flags.notice = 1);
    if (hour === 21 && bday && (S.gifted[bday] ?? -1) !== Math.floor(S.now / DAY)) (S.her[bday].mood = clamp(S.her[bday].mood - 8, -100, 100)), S.missed.push({ key: `bday.forgot.${bday}` });
  }, 2);

  api.actions.register({
    id: "castle/cat",
    labelKey: "act.cat",
    enumerate: (state) => { const S = cs(state); return !S.prompt && !S.scene && !S.hero.task && !S.hero.bound && ROOMS[S.flags.cat ?? -1]?.id === state.where[HERO] ? [{ type: "castle/cat" } as Action] : []; },
    apply(ctx) {
      const S = cs(ctx.state);
      advance(ctx, 5);
      S.hero.arousal = Math.max(0, S.hero.arousal - 3);
      const here = HEROINES.find((h) => ctx.state.where[h] === ctx.state.where[HERO] && S.her[h].doing !== "sleep");
      report(ctx, [{ key: `cat.${ctx.rng.int(1, 5)}` }, ...(here ? [{ key: `cat.with.${here}` }] : [])]);
    },
  });
}

/** Yesterday in one line, for the morning report. */
export function yesterday(ctx: Ctx): { key: string; params: Record<string, string | number> } | null {
  const S = cs(ctx.state);
  const scenes = S.flags.dayScenes ?? 0, coin = Math.round(S.hero.coin - (S.flags.dayCoin ?? S.hero.coin));
  const best = [...HEROINES].sort((a, b) => S.her[b].mood - S.her[a].mood)[0]!, worst = [...HEROINES].sort((a, b) => S.her[a].mood - S.her[b].mood)[0]!;
  S.flags.dayScenes = 0;
  S.flags.dayCoin = S.hero.coin;
  return { key: S.her[worst].mood < -8 ? "day.summary.cross" : "day.summary", params: { scenes, coin: coin >= 0 ? `+${coin}` : String(coin), best: `name.${best}`, worst: `name.${worst}` } };
}
