// Requests of the day (05.12, Claude's own filling): every morning one of them asks him for a small thing before the evening.
// Done - favor and mood; forgotten - a sulk in the evening. A request is done when the matching action happens (did()), or at 21:00 for "hold" requests.
import type { Action, Ctx, ModApi } from "@tc/core";
import { advance } from "../clock";
import { clamp, cs, DAY, HERO, HEROINES, hourOf, type CastleState, type HeroineId } from "../state";
import { report } from "./heroines";
import { stat } from "./life";
import { vary } from "./voice";

/** What each of them may ask: id -> the action key that fulfils it ("hold": not coming before the evening). */
export const REQUESTS: Record<HeroineId, Record<string, string>> = {
  marta: { cellar: "cellar", accounts: "duo_marta", hold: "hold" },
  ingrid: { recruit: "recruit", spar: "spar_any", drill: "watch_drill" },
  lissa: { ribbon: "ribbon", sweets: "treat_lissa", help: "duo_lissa" },
  isolde: { letters: "letters", dress: "dress", tea: "tea_any" },
  veda: { herbs: "herbs", exam: "exam", rest: "nap" },
};
const ALIAS: Record<string, string> = { accounts: "duo_marta" /* castle-161 (#103 "her wish could not be done - I did the accounts, nothing") */, spar: "spar_any", duo_ingrid: "spar_any", tea: "tea_any", visit_isolde: "tea_any", salon: "tea_any" };

/** Called by any action that might fulfil a request. */
export function did(ctx: Ctx, key: string): void {
  const S = cs(ctx.state), r = S.request;
  if (!r || r.done || r.until <= S.now) return;
  const need = REQUESTS[r.who][r.id];
  if (need !== key && ALIAS[key] !== need) return;
  r.done = true;
  const h = S.her[r.who];
  h.favor = clamp(h.favor + 5, -100, 100);
  h.mood = clamp(h.mood + 8, -100, 100);
  // castle-126 (#87): her words about it only if she is there; otherwise word reaches her and she is pleased later
  if (ctx.state.where[r.who] === ctx.state.where[HERO]) S.missed.push({ key: `request.done.${r.who}.${r.id}` });
  else S.missed.push({ key: vary(ctx, "request.done.away.1"), params: { name: `name.${r.who}` } });
  stat(ctx, "requests");
}

export const requestOpen = (S: CastleState) => !!S.request && !S.request.done && S.request.until > S.now;

export function registerRequests(api: ModApi): void {
  api.events.on("castle:hour", (ctx) => {
    const S = cs(ctx.state), hour = hourOf(S.now), day = Math.floor(S.now / DAY);
    if (hour === 9 && (!S.request || S.request.day !== day)) {
      const who = ctx.rng.pick(HEROINES.filter((h) => S.her[h].mood > -20 && S.her[h].awayUntil <= S.now && !(S.scene && (S.scene.who === h || S.scene.others.includes(h))) && S.now - (S.flags[`last_${h}`] ?? -1e9) > 180)); // castle-125 (#81): not the one he is with or was with just now
      if (!who) return;
      const id = ctx.rng.pick(Object.keys(REQUESTS[who]));
      S.request = { who, id, day, until: day * DAY + 21 * 60, done: false };
      if (ctx.state.where[who] !== ctx.state.where[HERO] || (S.scene && S.scene.who !== who && !S.scene.others.includes(who))) S.missed.push({ key: "request.via", params: { name: `name.${who}` } }); // 06.12: she is not here to say it herself
      S.missed.push({ key: `request.ask.${who}.${id}` });
      S.flags.notice = 1;
    }
    if (hour === 21 && S.request && S.request.day === day && !S.request.done) {
      const r = S.request, h = S.her[r.who];
      if (r.id === "hold" && (S.flags.lastCum ?? -1) < day * DAY + 9 * 60) return void (did(ctx, "hold"), (S.flags.notice = 1)); // he held out the whole day
      h.mood = clamp(h.mood - 5, -100, 100);
      S.missed.push({ key: `request.failed.${r.who}` });
      r.done = true;
      S.flags.notice = 1;
    }
  }, 3, "requests");

  // the small actions that exist only for a request: Marta's cellar, Ingrid's recruit, Lissa's ribbon
  const A = (what: string): Action => ({ type: "castle/request", payload: { what } });
  api.actions.register({
    id: "castle/request",
    labelKey: "act.request",
    describe: (a) => ({ key: `request.do.${a.payload!.what}` }),
    enumerate(state) {
      const S = cs(state), r = S.request, at = state.where[HERO];
      if (!requestOpen(S) || S.prompt || S.scene || S.hero.task || S.hero.bound) return [];
      if (r!.id === "cellar" && at === "storeroom") return [A("cellar")];
      if (r!.id === "recruit" && at === "guardroom") return [A("recruit")];
      if (r!.id === "ribbon" && at === "village" && S.hero.coin >= 5 && !S.flags.ribbon) return [A("ribbon")];
      // 07.12 (#21): a request is done when he brings it to her, not when he pays the merchant
      if (r!.id === "ribbon" && S.flags.ribbon && state.where.lissa === at && S.her.lissa.doing !== "sleep") return [A("giveribbon")];
      return [];
    },
    apply(ctx, a) {
      const S = cs(ctx.state);
      let what = a.payload!.what as string;
      advance(ctx, what === "giveribbon" ? 2 : what === "ribbon" ? 10 : 30);
      if (what === "ribbon") return void ((S.hero.coin = Math.max(0, S.hero.coin - 5)), (S.flags.ribbon = 1), report(ctx, [{ key: "request.did.ribbon" }, { key: "request.ribbon.carry" }]));
      if (what === "giveribbon") (S.flags.ribbon = 0), (what = "ribbon");
      did(ctx, what);
      report(ctx, what === "ribbon" ? [] : [{ key: `request.did.${what}` }]);
    },
  });
}
