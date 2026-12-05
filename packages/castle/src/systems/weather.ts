// Weather and seasons (05.12, Claude's own filling): a season is 21 days; every morning the weather of the day.
// Rain keeps the hunt and the tourney at home, snow closes the rounds and the herb gathering, heat makes everyone hotter, fog hides him in the yard.
import type { ModApi } from "@tc/core";
import { clamp, cs, DAY, HEROINES, hourOf, type CastleState } from "../state";

export const SEASONS = ["spring", "summer", "autumn", "winter"] as const;
const WEATHER: Record<(typeof SEASONS)[number], [string, number][]> = {
  spring: [["clear", 4], ["rain", 3], ["fog", 1]],
  summer: [["clear", 5], ["heat", 3], ["rain", 1]],
  autumn: [["clear", 2], ["rain", 4], ["fog", 2]],
  winter: [["clear", 2], ["snow", 4], ["fog", 1]],
};
export const seasonOf = (now: number) => SEASONS[Math.floor(Math.floor(now / DAY) / 21) % 4]!;
export const weatherOf = (S: CastleState) => S.weather ?? "clear";
/** Tasks the weather closes for the day. */
export const closedBy = (w: string): string[] => (w === "rain" ? ["hunt", "tourney"] : w === "snow" ? ["rounds", "herbs", "hunt"] : []);

export function registerWeather(api: ModApi): void {
  api.events.on("castle:hour", (ctx) => {
    const S = cs(ctx.state), hour = hourOf(S.now);
    if (hour === 6) {
      const season = seasonOf(S.now), first = Math.floor(S.now / DAY) % 21 === 0;
      S.weather = ctx.rng.weighted(WEATHER[season].map(([item, weight]) => ({ item, weight })));
      if (first) S.missed.push({ key: `season.${season}` });
      S.missed.push({ key: `weather.${S.weather}.${ctx.rng.int(1, 3)}` });
    }
    // heat: everyone is hotter; rain: they stay in and want company more
    if (S.weather === "heat" && hour >= 11 && hour < 17) for (const h of HEROINES) S.her[h].desire = clamp(S.her[h].desire + 1, 0, 100);
    if (S.weather === "rain" && hour % 3 === 0) for (const h of HEROINES) S.her[h].desire = clamp(S.her[h].desire + 1, 0, 100);
  }, 4, "weather");
}
