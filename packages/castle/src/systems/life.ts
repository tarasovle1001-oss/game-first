// Small life of the castle (05.12, Claude's own filling): titles for what he does a lot, the heroines' birthdays, a summary of yesterday in the morning, and the castle cat.
import type { Action, Ctx, ModApi } from "@tc/core";
import { advance } from "../clock";
import { ROOMS, roomOpen } from "../content/rooms";
import { clamp, cs, DAY, HERO, HEROINES, hourOf, rivalLead, type HeroineId } from "../state";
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

/** Decorations of the castle (05.12): bought once from the study, each a small lasting good - the castle grows on the eye. */
export const DECOR: Record<string, number> = { tapestry: 60, portraits: 80, stained: 100, fountain: 120 };

/** 06.12 (Alexey: "they do not exist outside sex"): what a heroine is busy with right now, if she is in the room with him and not with him already. */
export const busyHere = (S: ReturnType<typeof cs>, where: Record<string, string>, h: HeroineId) =>
  where[h] === where[HERO] && !["sleep", "withHim", "coming", "errand", "self", "together"].includes(S.her[h].doing) && S.her[h].intent === "none" && S.her[h].awayUntil <= S.now;

export function registerLife(api: ModApi): void {
  // 06.12: small things of the day - she shows him something, asks, brags, brings him wine; or two of them in one room bicker. Rare: once in three hours at most,
  // four a day, only when one of them is in his room and he is not in a scene. They do not stop his work; they wait for the next report with their own time.
  api.events.on("castle:hour", (ctx) => {
    const S = cs(ctx.state), day = Math.floor(S.now / DAY), hr = hourOf(S.now);
    if (S.scene || S.hero.asleep || S.hero.bound || hr < 8 || hr >= 22 || (S.flags.lifeNext ?? 0) > S.now) return;
    if (S.flags.lifeDay !== day) (S.flags.lifeDay = day), (S.flags.lifeCount = 0);
    if ((S.flags.lifeCount ?? 0) >= 4) return;
    const here = HEROINES.filter((h) => busyHere(S, ctx.state.where, h) && S.her[h].mood > -20);
    if (!here.length || !ctx.rng.chance(0.45)) return;
    S.flags.lifeNext = S.now + 180;
    S.flags.lifeCount = (S.flags.lifeCount ?? 0) + 1;
    if (here.length >= 2 && ctx.rng.chance(0.4)) {
      const [a, b] = ctx.rng.chance(0.5) ? [here[0]!, here[1]!] : [here[1]!, here[0]!];
      S.missed.push({ key: `life.pair.${ctx.rng.int(1, 6)}`, params: { name: `name.${a}`, other: `name.${b}` } });
    } else {
      const h = ctx.rng.pick(here);
      S.her[h].mood = clamp(S.her[h].mood + 2, -100, 100);
      const n = ((S.flags[`life_${h}`] ?? ctx.rng.int(0, 4)) % 5) + 1; // in turn, so that the same thing is not said twice in a row
      S.flags[`life_${h}`] = n;
      S.missed.push({ key: `life.ev.${h}.${n}` });
    }
    if (!S.hero.task && !S.prompt) S.flags.notice = 1;
  }, 4, "life");

  // 06.12 night: the day passes - noon, dusk, night in the castle, a line now and then (not in a scene, it waits for the report)
  api.events.on("castle:hour", (ctx) => {
    const S = cs(ctx.state), hr = hourOf(S.now);
    if (![12, 18, 21].includes(hr) || S.scene || S.hero.asleep || !ctx.rng.chance(0.5)) return;
    S.missed.push({ key: `ambient.${hr}.${ctx.rng.int(1, 3)}` });
  }, 0, "ambient");

  // 06.12 night: their own small stories over days - a roof, a recruit, a kitten, a letter from a father, a sick girl. One stage every two days at 10:00,
  // staggered so that they do not all start at once; the last stage warms her up. Told as news of the day (it waits for the report).
  api.events.on("castle:hour", (ctx) => {
    const S = cs(ctx.state), day = Math.floor(S.now / DAY);
    if (hourOf(S.now) !== 10) return;
    HEROINES.forEach((h, i) => {
      const stage = S.flags[`arc_${h}`] ?? 0, startDay = 1 + i * 2;
      if (stage >= 3 || day < startDay || (day - startDay) % 2 !== 0 || S.her[h].awayUntil > S.now) return;
      S.flags[`arc_${h}`] = stage + 1;
      S.missed.push({ key: `arc.${h}.${stage + 1}` });
      if (stage + 1 === 3) (S.her[h].mood = clamp(S.her[h].mood + 6, -100, 100));
    });
  }, 1, "arcs");

  // 06.12 night (Alexey: "they do not exist outside sex"): dinner at one table in the hall, 12:30-14:30, once a day - who is there talks,
  // bickers and teases; everyone at the table a little warmer to him. Not a scene, not a task: half an hour of the household being a household.
  api.actions.register({
    id: "castle/dinner",
    labelKey: "act.dinner",
    enumerate: (state) => {
      const S = cs(state), m = S.now % DAY, day = Math.floor(S.now / DAY);
      return !S.prompt && !S.scene && !S.hero.task && !S.hero.bound && state.where[HERO] === "hall" && m >= 750 && m < 870 && S.flags.dinnerDay !== day ? [{ type: "castle/dinner" }] : [];
    },
    apply(ctx) {
      const S = cs(ctx.state);
      S.flags.dinnerDay = Math.floor(S.now / DAY);
      const at = HEROINES.filter((h) => S.her[h].doing !== "sleep" && S.her[h].awayUntil <= S.now && S.her[h].intent === "none" && !["withHim", "self", "together", "errand"].includes(S.her[h].doing));
      // castle-140 (#46): who sits at the table is at the table on the map too
      for (const h of at) (ctx.state.where[h] = "hall"), (S.her[h].doing = "meal");
      S.flags.dinnerAt = at.reduce((m, h) => m | (1 << HEROINES.indexOf(h)), 0); S.flags.dinnerUntil = S.now + 30;
      advance(ctx, 30);
      if (S.prompt) return;
      const lines: { key: string; params?: Record<string, string> }[] = [{ key: at.length >= 3 ? "dinner.full" : at.length ? "dinner.few" : "dinner.alone" }];
      const pool = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
      for (let i = 0; i < Math.min(2, Math.floor(at.length / 2)); i++) {
        const a = ctx.rng.pick(at), b = ctx.rng.pick(at.filter((x) => x !== a));
        const n = pool.splice(ctx.rng.int(0, pool.length - 1), 1)[0]!;
        lines.push({ key: `dinner.talk.${n}`, params: { name: `name.${a}`, other: `name.${b}` } });
      }
      if (at.length) { const h = ctx.rng.pick(at); lines.push({ key: `dinner.her.${h}.${ctx.rng.int(1, 2)}` }); }
      for (const h of at) S.her[h].mood = clamp(S.her[h].mood + 2, -100, 100);
      S.hero.arousal = Math.max(0, S.hero.arousal - 5);
      report(ctx, lines);
    },
  });

  api.actions.register({
    id: "castle/decor",
    labelKey: "act.decor",
    describe: (a) => ({ key: `decor.do.${a.payload!.id}`, params: { coin: DECOR[a.payload!.id as string]! } }),
    enumerate: (state) => { const S = cs(state); return !S.prompt && !S.scene && !S.hero.task && !S.hero.bound && state.where[HERO] === "study" ? Object.entries(DECOR).filter(([id, c]) => !S.flags[`decor_${id}`] && S.hero.coin >= c).map(([id]) => ({ type: "castle/decor", payload: { id } }) as Action) : []; },
    apply(ctx, a) {
      const S = cs(ctx.state), id = a.payload!.id as string;
      S.hero.coin = Math.max(0, S.hero.coin - DECOR[id]!);
      S.flags[`decor_${id}`] = 1;
      advance(ctx, 10);
      if (id === "portraits") for (const h of HEROINES) S.her[h].favor = clamp(S.her[h].favor + 5, -100, 100);
      if (id === "stained") S.hero.name = clamp(S.hero.name + 3, 0, 100);
      report(ctx, [{ key: `decor.done.${id}` }]);
    },
  });
  api.events.on("castle:hour", (ctx) => {
    const S = cs(ctx.state), hour = hourOf(S.now), bday = birthdayToday(S.now);
    // the cat goes where it likes; it likes the kitchen and wherever the sun is
    if (ctx.rng.chance(0.5)) S.flags.cat = ctx.rng.chance(0.3) ? ROOMS.findIndex((r) => r.id === "kitchen") : ROOMS.findIndex((r) => r.id === ctx.rng.pick(OPEN_ROOMS(S.eco.chambers)));
    // decorations at work: the tapestry keeps the lord's name from fading, the fountain cheers everyone a little every day
    if (hour === 7 && S.flags.decor_tapestry) S.hero.name = clamp(S.hero.name + 0.5, 0, 100);
    if (hour === 7 && S.flags.decor_fountain) for (const h of HEROINES) S.her[h].mood = clamp(S.her[h].mood + 2, -100, 100);
    if (hour === 8 && bday) S.missed.push({ key: `bday.${bday}` }, { key: "bday.hint" }), (S.flags.notice = 1); // castle-126 (#96): what counts as a present
    if (hour === 21 && bday && (S.gifted[bday] ?? -1) !== Math.floor(S.now / DAY)) (S.her[bday].mood = clamp(S.her[bday].mood - 8, -100, 100)), S.missed.push({ key: `bday.forgot.${bday}` });
  }, 2, "castle");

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
  // 13д (05.12): a note under the door some mornings - from one of them, about him or about another
  api.events.on("castle:hour", (ctx) => {
    const S = cs(ctx.state);
    if (hourOf(S.now) !== 7 || !ctx.rng.chance(0.2)) return;
    const who = ctx.rng.pick([...HEROINES].filter((h) => S.her[h].awayUntil <= S.now));
    if (!who) return;
    const rival = HEROINES.filter((o) => o !== who && (rivalLead(S, o, who) > 0 || S.her[o].favor > S.her[who].favor + 15));
    const h = S.her[who];
    const kind = h.mood < -8 ? "cross" : rival.length && ctx.rng.chance(0.5) ? "rival" : "him";
    const n = kind === "him" ? ctx.rng.int(1, 3) : kind === "rival" ? ctx.rng.int(1, 2) : 1;
    S.missed.push({ key: `note.${who}.${kind}.${n}`, params: { other: `name.${rival.length ? ctx.rng.pick(rival) : who}` } });
    S.flags.notice = 1;
  }, 3, "notes");

  // 13д: a bet on Ingrid with the tourney steward - settled at the next tourney
  api.actions.register({
    id: "castle/bet",
    labelKey: "act.bet",
    describe: (a) => ({ key: "bet.do", params: { coin: a.payload!.coin as number } }),
    enumerate: (state) => { const S = cs(state), hr = hourOf(S.now); return !S.prompt && !S.scene && !S.hero.task && !S.hero.bound && state.where[HERO] === "yard" && !S.flags.bet && hr >= 8 && hr < 17 ? [10, 30].filter((c) => S.hero.coin >= c).map((coin) => ({ type: "castle/bet", payload: { coin } }) as Action) : []; },
    apply(ctx, a) {
      const S = cs(ctx.state), coin = a.payload!.coin as number;
      S.hero.coin = Math.max(0, S.hero.coin - coin);
      S.flags.bet = coin;
      advance(ctx, 5);
      report(ctx, [{ key: "bet.placed", params: { coin } }]);
    },
  });

  // 13д: breakfast together in the bedchamber after her night (7-9)
  api.actions.register({
    id: "castle/breakfast",
    labelKey: "act.breakfast",
    describe: (a) => ({ key: "breakfast.do", params: { name: `name.${a.payload!.who}` } }),
    enumerate: (state) => {
      const S = cs(state), hr = hourOf(S.now), who = HEROINES[(S.flags.breakfast ?? 0) - 1];
      return who && S.flags.breakfastDay === Math.floor(S.now / DAY) && !S.prompt && !S.scene && !S.hero.task && !S.hero.bound && state.where[HERO] === "bedchamber" && hr >= 7 && hr < 9 ? [{ type: "castle/breakfast", payload: { who } } as Action] : [];
    },
    apply(ctx, a) {
      const S = cs(ctx.state), who = a.payload!.who as HeroineId, h = S.her[who];
      S.flags.breakfast = 0;
      advance(ctx, 30);
      h.mood = clamp(h.mood + 6, -100, 100);
      h.favor = clamp(h.favor + 2, -100, 100);
      S.hero.arousal = Math.max(0, S.hero.arousal - 5);
      report(ctx, [{ key: `breakfast.${who}.${ctx.rng.int(1, 3)}` }]);
    },
  });
}

/** 13д: settle the bet at the tourney. Ingrid wins more often when she is in good spirits and fond of him. */
export function settleBet(ctx: Ctx): { key: string; params: Record<string, number> } | null {
  const S = cs(ctx.state), coin = S.flags.bet;
  if (!coin) return null;
  S.flags.bet = 0;
  const i = S.her.ingrid, win = ctx.rng.chance(clamp(0.45 + i.mood / 400 + i.favor / 400, 0.3, 0.75));
  if (win) (S.hero.coin += coin * 2), (S.eco.earned += coin);
  return { key: win ? "bet.won" : "bet.lost", params: { coin: win ? coin * 2 : coin } };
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
