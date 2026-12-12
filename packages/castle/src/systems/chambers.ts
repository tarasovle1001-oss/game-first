// R-3, P-2: what each built chamber lets him do. The bath and the library live elsewhere (side.ts, the "read" task); here are the salon, the quiet room, the laboratory and the armory.
import { vary } from "./voice";
import type { Action, Ctx, GameState, ModApi } from "@tc/core";
import { advance } from "../clock";
import { ru as castleRu } from "../locale/ru";
import { setMoment } from "../state";
import { hasPic } from "../view";
import { clamp, cs, HERO, HEROINES, STRETCH_CM, type CastleState, type HeroineId, type Line, cmStr, DAY } from "../state";
import { drink, fairToday, findComponent, fx, keyHolder, toyMax } from "./alchemy";
import { evLine, pickEvent } from "./events";
import { ecoView } from "./economy";
import { roomOpen } from "../content/rooms";
import { has, ruleHolder, slip } from "./contract";
import { blocked } from "./meta";
import { report } from "./heroines";
import { startScene } from "./scene";
import { sideOf, walkedIn } from "./side";
import { did } from "./requests";
import { birthdayToday, stat } from "./life";
import { actDef, clauseOf } from "../content/acts";

const A = (payload: Record<string, string | number>): Action => ({ type: "castle/chamber", payload });
const free = (state: GameState) => !cs(state).prompt && !cs(state).scene && !cs(state).hero.task && !cs(state).hero.bound;
const awake = (S: CastleState, h: HeroineId) => S.her[h].doing !== "sleep" && S.her[h].intent === "none" && S.her[h].awayUntil <= S.now && !sideOf(S, h) && S.scene?.who !== h;
const built = (S: CastleState, id: string) => S.eco.chambers.includes(id);
const hour = (S: CastleState) => Math.floor((S.now % 1440) / 60);
const bump = (S: CastleState, h: HeroineId, favor: number, mood: number) => ((S.her[h].favor = clamp(S.her[h].favor + favor, -100, 100)), (S.her[h].mood = clamp(S.her[h].mood + mood, -100, 100)));
/** The first of these acts that is written in for her and can be done now; undefined lets her choose herself. */
const firstOk = (S: CastleState, who: HeroineId, ids: string[]) => ids.find((id) => !blocked(S, clauseOf(actDef(id))) && (actDef(id).free || has(S, who, clauseOf(actDef(id)))));

/** 06.12 night (Claude played: four scenes with Isolde in four hours): a room's chance of a scene with her waits two hours after the last one */
const cool = (S: ReturnType<typeof cs>, h: string) => S.now - (S.flags[`last_${h}`] ?? -1e9) >= 120;

/** 07.12 (#67 "her coming cut my cooking"): a short thing of his own is not cut off - whoever comes waits by the door till he is done, as with work. */
function busyFor(ctx: Ctx, minutes: number): number {
  const S = cs(ctx.state);
  S.flags.activity = 1;
  const n = advance(ctx, minutes);
  S.flags.activity = 0;
  return n;
}

export function registerChambers(api: ModApi): void {
  api.actions.register({
    id: "castle/chamber",
    labelKey: "act.chamber",
    describe: (a) => ({ key: `chamber.do.${a.payload!.do}`, params: { name: `name.${a.payload!.her ?? "isolde"}`, n: (a.payload!.n as number) ?? 0 } }), // castle-126 (#101): the number of fish is shown
    enumerate(state) {
      const S = cs(state), at = state.where[HERO];
      if (!free(state)) return [];
      const out: Action[] = [];
      // the salon of Isolde: an evening of music and talk in her company - she keeps him at her chair
      if (at === "salon" && built(S, "salon") && hour(S) >= 16 && hour(S) < 22) out.push(A({ do: "salon" }));
      if (at === "salon" && built(S, "salon") && hour(S) >= 10 && hour(S) < 16 && awake(S, "isolde")) out.push(A({ do: "tea" })); // by day: tea with the lady
      // the quiet room: give himself to whoever holds the rope - or sit in the silence alone and cool down
      if (at === "quiet" && built(S, "quiet")) {
        out.push(A({ do: "calm" }));
        for (const h of HEROINES) if (awake(S, h) && has(S, h, "bind") && !blocked(S, "bind")) out.push(A({ do: "offer", her: h }));
      }
      // the laboratory: help Veda with her trials - she tries a new brew on him
      if (at === "laboratory" && built(S, "laboratory") && awake(S, "veda") && hour(S) >= 8 && hour(S) < 20) out.push(A({ do: "trial" }));
      // the armory: train with Ingrid; a wrestling match can end anywhere
      if (at === "armory" && built(S, "armory") && awake(S, "ingrid") && hour(S) >= 7 && hour(S) < 21) out.push(A({ do: "spar" }));
      if (at === "armory" && built(S, "armory")) out.push(A({ do: "weapons" })); // 07.12 (#49): the armory has a thing of its own, with or without Ingrid
      // --- the ordinary rooms (Alexey 05.12: every room should have something of its own) ---
      const here = (h: HeroineId) => state.where[h] === at && awake(S, h);
      if (at === "kitchen" && here("lissa")) out.push(A({ do: "gossip" })); // X-1: Lissa's gossip over tea
      if (at === "kitchen") for (const h of HEROINES) if (S.her[h].doing !== "sleep" && S.her[h].awayUntil <= S.now && S.hero.coin >= 5) out.push(A({ do: "treat", her: h })); // castle-126 (#91): cooking for her does not need her free right now - she gets it when she can // a treat made by his own hands - she will come to thank him
      if (at === "library") out.push(A({ do: "engravings" })); // an old book with engravings nobody shows to guests
      if (at === "storeroom" && !here("marta")) out.push(A({ do: "box" })); // W-3, W-4: Marta's box - and the key in it
      if (at === "guardroom") out.push(A({ do: "posts" })); // check the watch; Ingrid is impulsive
      if (at === "infirmary" && here("veda")) out.push(A({ do: "exam" })); // D-08: an examination when he asks for it
      if (at === "isolde_rooms" && here("isolde")) out.push(A({ do: "dress" })); // help the lady dress or undress
      if (at === "bedchamber" && hour(S) >= 9 && hour(S) < 19) out.push(A({ do: "nap" })); // a nap by day - someone may wake him
      if (at === "bedchamber" && Object.values(S.stash).some((n) => n > 0) && (S.flags.hiddenUntil ?? 0) <= S.now) out.push(A({ do: "hide" })); // W-3: his hiding place
      if (at === "gallery" || at === "stairs" || at === "hall") out.push(A({ do: "stroll" })); // walk the castle and run into one of them
      if (at === "yard") out.push(A({ do: "watch_drill" })); // watch the guard drill - and their captain
      if (at === "village" && hour(S) >= 12) out.push(A({ do: "tavern" })); // the tavern: rumours of the county
      if (at === "hall" && hour(S) >= 18 && hour(S) < 23) for (const h of HEROINES) if (awake(S, h)) out.push(A({ do: "fireside", her: h })); // evenings by the fire: their stories
      if (at === "library" && built(S, "library")) out.push(A({ do: "practice" })); // practise his spells
      if (at === "study") out.push(A({ do: "accounts" })); // look over the books: what the household brings
      if (at === "village" && hour(S) >= 6 && hour(S) < 19 && S.weather !== "snow") out.push(A({ do: "fish" })); // the river below the village
      if (at === "village" && (S.flags.fish ?? 0) > 0) out.push(A({ do: "sellfish", n: S.flags.fish! }));
      // castle-140 (#29 "the garden went by in one click instead of a long task"): weeding is the herbs task now (15 minutes a click); the one-click garden only when the task is closed
      // (the "garden" action is kept below for old saves and the bots, but no longer offered)
      if (at === "village" && fairToday(S)) for (const h of HEROINES) if (awake(S, h) && S.hero.coin >= 8) out.push(A({ do: "fairwith", her: h })); // take one of them to the fair
      return out;
    },
    apply(ctx, a) {
      const S = cs(ctx.state), hero = S.hero, what = a.payload!.do as string, lines: Line[] = [];
      did(ctx, what === "treat" ? `treat_${a.payload!.her}` : what === "spar" ? "spar_any" : what === "tea" ? "tea_any" : what);
      const interrupted = () => !!S.scene || !!S.prompt || !!S.hero.bound; // the world went on while he was at it (B-23): someone came for him
      if (what === "calm") {
        busyFor(ctx, 30);
        if (interrupted()) return void (S.scene || report(ctx, []));
        hero.arousal = Math.max(0, hero.arousal - 20);
        return report(ctx, [{ key: "chamber.calm" }]);
      }
      if (what === "salon") {
        busyFor(ctx, 60);
        if (interrupted()) return void (S.scene || report(ctx, []));
        hero.name = clamp(hero.name + 1, 0, 100);
        const h = S.her.isolde;
        if (!awake(S, "isolde")) return report(ctx, [{ key: "chamber.salon.alone" }]);
        ctx.state.where.isolde = "salon";
        bump(S, "isolde", 2, 4);
        hero.arousal += 8;
        lines.push({ key: "chamber.salon" });
        // the guests leave; she does not let him go
        if (cool(S, "isolde") && (h.desire >= 45 || ctx.rng.chance(0.3))) return startScene(ctx, "isolde", true, firstOk(S, "isolde", ["serve_table", "kneel_serve", "worship", "oral_her"]), [...lines, { key: "chamber.salon.after" }]);
        return report(ctx, lines);
      }
      if (what === "offer") {
        const her = a.payload!.her as HeroineId;
        ctx.state.where[her] = "quiet";
        startScene(ctx, her, true, undefined, [{ key: "chamber.offer", params: { name: `name.${her}` } }]);
        const sc = S.scene!;
        sc.bound = true;
        sc.plan += 3; // given up of his own will, he is kept longer
        bump(S, her, 3, 6);
        return;
      }
      if (what === "trial") {
        busyFor(ctx, 45);
        if (interrupted()) return void (S.scene || report(ctx, []));
        ctx.state.where.veda = "laboratory";
        bump(S, "veda", 2, 3);
        S.eco.herbs += 1;
        if (findComponent(ctx, 0.3)) lines.push({ key: "chamber.trial.gift" });
        // V-1: "the trial of a potion" - she gives him a new brew and writes down what it does
        const id = ctx.rng.pick(["heat", "keen_front", "keen_back", "full_cup", "pliant", "second_wave"].filter((p) => !fx(S, p)));
        if (id) drink(ctx, id), lines.push({ key: "chamber.trial", params: { potion: `potion.${id}` } });
        if (cool(S, "veda") && (S.her.veda.desire >= 40 || ctx.rng.chance(0.35))) return startScene(ctx, "veda", true, firstOk(S, "veda", ["precum_collect", "milking_couch", "prostate_stroke", "hands"]), [...lines, { key: "chamber.trial.after" }]);
        lines.push({ key: "chamber.trial.notes" });
        return report(ctx, lines);
      }
      if (what === "gossip") {
        busyFor(ctx, 20);
        if (interrupted()) return void (S.scene || report(ctx, []));
        bump(S, "lissa", 1, 2);
        hero.arousal += 3;
        // she tells who wants him most right now and who is cross with whom - a lord should know his house
        const hot = [...HEROINES].filter((h) => h !== "lissa").sort((x, y) => S.her[y].desire - S.her[x].desire)[0]!;
        const cross = [...HEROINES].filter((h) => h !== "lissa").sort((x, y) => S.her[x].mood - S.her[y].mood)[0]!;
        const pairs = Object.entries(S.rivals).sort((x, y) => y[1] - x[1])[0];
        lines.push({ key: "room.gossip.hot", params: { name: `name.${hot}` } });
        if (S.her[cross].mood < -5) lines.push({ key: "room.gossip.cross", params: { name: `name.${cross}` } });
        if (pairs && pairs[1] >= 2) { const [x, y] = pairs[0].split(":"); lines.push({ key: "room.gossip.rival", params: { name: `name.${x}`, other: `name.${y}` } }); }
        if (S.her.lissa.desire >= 60 && ctx.rng.chance(0.4)) lines.push({ key: "room.gossip.lap" }), (hero.arousal += 8);
        return report(ctx, lines);
      }
      if (what === "box") {
        busyFor(ctx, 10);
        if (interrupted()) return void (S.scene || report(ctx, []));
        const cage = ruleHolder(S, "cage");
        // the key lies in her box when nobody has stolen it; taking it gives him an hour out of the cage - unless she comes back
        if (cage && !S.key && keyHolder(S) === cage) {
          const back = S.her.marta.intent === "none" && ctx.rng.chance(0.3);
          if (back) {
            ctx.state.where.marta = "storeroom";
            S.her.marta.mood = clamp(S.her.marta.mood - 8, -100, 100);
            lines.push({ key: "room.box.caught" });
            slip(ctx, lines);
            return report(ctx, lines);
          }
          S.effects.unlocked = S.now + 60;
          lines.push({ key: "room.box.key" });
          return report(ctx, lines);
        }
        lines.push({ key: "room.box.look", params: { cm: cmStr(STRETCH_CM[Math.min(toyMax(S), STRETCH_CM.length - 1)]!) } });
        return report(ctx, lines);
      }
      if (what === "posts") {
        busyFor(ctx, 30);
        if (interrupted()) return void (S.scene || report(ctx, []));
        hero.name = clamp(hero.name + 0.3, 0, 100);
        if (!awake(S, "ingrid") || ctx.state.where.ingrid !== "guardroom") return report(ctx, [{ key: "room.posts" }]);
        bump(S, "ingrid", 1, 2);
        if (cool(S, "ingrid") && (S.her.ingrid.desire >= 50 && ctx.rng.chance(0.5))) return startScene(ctx, "ingrid", true, firstOk(S, "ingrid", ["oral_him", "thigh_ride", "kiss"]), [{ key: "room.posts.ingrid" }]);
        return report(ctx, [{ key: "room.posts.with" }]);
      }
      if (what === "exam") {
        if (!cool(S, "veda")) return report(ctx, [{ key: "room.exam.soon" }]); // 06.12 night: not two minutes after she had him on the couch
        S.flags.checkup = 1; // the same examination as her morning one: the journal first, then the thing itself
        bump(S, "veda", 2, 3);
        return startScene(ctx, "veda", true, undefined, [{ key: "room.exam" }]);
      }
      if (what === "dress") {
        S.flags.pin_isolde = S.now + 31; // castle-140 (#21 "no scene of the lacing, and she ran off at once"): she stands at the mirror while he laces her
        busyFor(ctx, 30);
        if (!interrupted() && hasPic("isolde", "morning_mirror_dress")) setMoment(S, ["isolde"], "morning_mirror_dress", 20);
        if (interrupted()) return void (S.scene || report(ctx, []));
        const h = S.her.isolde, evening = hour(S) >= 18;
        bump(S, "isolde", has(S, "isolde", "serve") ? 3 : 1, 4);
        hero.arousal += 10;
        lines.push({ key: evening ? "room.dress.undress" : "room.dress.dress" });
        if (!evening) lines.unshift({ key: vary(ctx, `room.dress.naked.${h.power >= 40 ? "hi" : h.power >= 15 ? "mid" : "lo"}.1`) }); // castle-142 (#59 "why do I lace her dress naked?"): her reason, by her power - a ladder
        // castle-161 (#101 "no scene of the dressing in between; she is pleased before I laced anything"): her "flawless" comes after the lacing, and a scene after it starts with him already naked
        const done = S.missed.findIndex((l) => l.key === "request.done.isolde.dress");
        if (done >= 0) lines.push(...S.missed.splice(done, 1));
        if (!evening) S.flags.nakedStart = 1;
        if (cool(S, "isolde") && (h.desire >= 50 || (evening && ctx.rng.chance(0.4)))) return startScene(ctx, "isolde", true, firstOk(S, "isolde", ["worship", "oral_her", "kneel_serve"]), [...lines, { key: "room.dress.stay" }]);
        delete S.flags.nakedStart;
        return report(ctx, lines);
      }
      if (what === "fish") {
        busyFor(ctx, 60);
        if (interrupted()) return void (S.scene || report(ctx, []));
        hero.arousal = Math.max(0, hero.arousal - 10);
        const n = ctx.rng.weighted([{ item: 0, weight: 2 }, { item: 1, weight: 3 }, { item: 2, weight: 2 }, { item: 3, weight: S.weather === "rain" ? 2 : 0.7 }]); // fish bite better in the rain
        S.flags.fish = (S.flags.fish ?? 0) + n;
        stat(ctx, "fish", n);
        lines.push({ key: `room.fish.${n}` });
        const mate = (["ingrid", "lissa"] as HeroineId[]).find((h) => awake(S, h) && S.her[h].desire >= 35 && ctx.rng.chance(0.3));
        if (mate) bump(S, mate, 2, 4), (S.her[mate].desire = clamp(S.her[mate].desire + 10, 0, 100)), lines.push({ key: `room.fish.with.${mate}` });
        return report(ctx, lines);
      }
      if (what === "sellfish") {
        busyFor(ctx, 10);
        const n = S.flags.fish ?? 0;
        S.flags.fish = 0;
        hero.coin += n * 3; // balance 05.12 (life bot): 4 made fishing the best income of all
        S.eco.earned += n * 3;
        return report(ctx, [{ key: "room.sellfish", params: { n, coin: n * 3 } }]);
      }
      if (what === "garden") {
        busyFor(ctx, 45);
        if (interrupted()) return void (S.scene || report(ctx, []));
        S.eco.herbs = Math.min(30, S.eco.herbs + 2);
        const c = findComponent(ctx, 0.25);
        const vedaHere = awake(S, "veda") && (ctx.state.where.veda === "yard" || S.her.veda.doing === "herbs");
        if (vedaHere) bump(S, "veda", 2, 3);
        lines.push({ key: vedaHere ? "room.garden.veda" : "room.garden" });
        if (c) lines.push({ key: "herbs.found", params: { comp: `comp.${c}` } });
        return report(ctx, lines);
      }
      if (what === "fairwith") {
        const her = a.payload!.her as HeroineId;
        busyFor(ctx, 60);
        if (interrupted()) return void (S.scene || report(ctx, []));
        hero.coin = Math.max(0, hero.coin - 8);
        ctx.state.where[her] = "village";
        stat(ctx, "fairs");
        bump(S, her, 3, 6);
        S.her[her].desire = clamp(S.her[her].desire + 10, 0, 100);
        return report(ctx, [{ key: `room.fair.${her}` }]);
      }
      if (what === "fireside") {
        const her = a.payload!.her as HeroineId;
        busyFor(ctx, 45);
        if (interrupted()) return void (S.scene || report(ctx, []));
        ctx.state.where[her] = "hall";
        const n = S.flags[`talk_${her}`] ?? 0;
        S.flags[`talk_${her}`] = n + 1;
        bump(S, her, n < 3 ? 3 : 1, 4);
        hero.arousal = Math.max(0, hero.arousal - 5);
        const winter = Math.floor(Math.floor(S.now / 1440) / 21) % 4 === 3;
        if (winter) S.her[her].desire = clamp(S.her[her].desire + 8, 0, 100); // winter evenings by the fire end close together
        return report(ctx, [{ key: n < 3 ? `talk.${her}.${n + 1}` : `talk.${her}.more.${ctx.rng.int(1, 2)}` }, ...(winter ? [{ key: "talk.winter" }] : [])]);
      }
      if (what === "practice") {
        busyFor(ctx, 60);
        if (interrupted()) return void (S.scene || report(ctx, []));
        hero.mana = Math.min(10, hero.mana + 3);
        return report(ctx, [{ key: `room.practice.${ctx.rng.int(1, 3)}` }]);
      }
      if (what === "tea") {
        busyFor(ctx, 30);
        if (interrupted()) return void (S.scene || report(ctx, []));
        ctx.state.where.isolde = "salon";
        bump(S, "isolde", 1, 3);
        return report(ctx, [{ key: `room.tea.${ctx.rng.int(1, 3)}` }]);
      }
      if (what === "treat") {
        const her = a.payload!.her as HeroineId;
        busyFor(ctx, 30);
        if (interrupted()) return void (S.scene || report(ctx, []));
        hero.coin = Math.max(0, hero.coin - 5);
        bump(S, her, 2, 5);
        stat(ctx, "treats");
        S.her[her].desire = clamp(S.her[her].desire + 15, 0, 100);
        // castle-126 (#96): on her birthday a treat made by his hands counts as the present
        if (birthdayToday(S.now) === her && (S.gifted[her] ?? -1) !== Math.floor(S.now / DAY)) (S.gifted[her] = Math.floor(S.now / DAY)), bump(S, her, 6, 10), S.missed.push({ key: `bday.gift.${her}` });
        return report(ctx, [{ key: vary(ctx, `room.treat.${her}`) }]);
      }
      if (what === "engravings") {
        busyFor(ctx, 30);
        if (interrupted()) return void (S.scene || report(ctx, []));
        hero.arousal += 12;
        hero.mana = Math.min(10, hero.mana + 1);
        return report(ctx, [{ key: `room.engravings.${ctx.rng.int(1, 3)}` }]);
      }
      if (what === "hide") {
        busyFor(ctx, 10);
        S.flags.hiddenUntil = S.now + 3 * 1440;
        return report(ctx, [{ key: "room.hide" }]);
      }
      if (what === "nap") {
        advance(ctx, 60);
        if (interrupted()) return void (S.scene || report(ctx, []));
        hero.arousal = Math.max(0, hero.arousal - 10);
        // sheet row 68: whoever wants him most and is near may wake him her own way
        const waker = HEROINES.filter((h) => awake(S, h) && S.her[h].desire >= 55 && S.contract.access[h] !== "asks").sort((x, y) => S.her[y].desire - S.her[x].desire)[0];
        if (waker && ctx.rng.chance(0.5)) {
          ctx.state.where[waker] = "bedchamber";
          S.flags.stayHere = 1; // 06.12 night: she is already under his blanket - she does not lead him off to her rooms
          { startScene(ctx, waker, true, firstOk(S, waker, ["oral_him", "hands", "lap_sit"]), [{ key: "room.nap.woken", params: { name: `name.${waker}` } }]); if (S.scene) S.scene.bed = true; return; } // castle-157: woken in bed - no "you froze against the wall"
        }
        return report(ctx, [{ key: "room.nap" }]);
      }
      if (what === "stroll") {
        advance(ctx, 20);
        if (interrupted()) return void (S.scene || report(ctx, []));
        const cands = HEROINES.filter((h) => (awake(S, h) || (!!sideOf(S, h) && S.her[h].doing !== "sleep")) && roomOpen(S.eco.chambers, ctx.state.where[h]!) && ctx.state.where[h] !== "village").sort((x, y) => S.her[y].desire - S.her[x].desire).slice(0, 3);
        const who = cands.length ? ctx.rng.weighted(cands.map((h, i) => ({ item: h, weight: (3 - i) * (S.flags.strollLast === HEROINES.indexOf(h) ? 0.3 : 1) }))) : undefined;
        // 06.12 night (Claude played: every walk ended on Ingrid shouldering past): the one who wants him most is likelier, not certain; not the same one twice running
        if (who) S.flags.strollLast = HEROINES.indexOf(who);
        if (!who) return report(ctx, [{ key: "room.stroll.empty" }]);
        ctx.state.where[HERO] = ctx.state.where[who]!;
        if (walkedIn(ctx)) return; // she is busy with someone else there - he walked in on it
        S.her[who].desire = clamp(S.her[who].desire + 5, 0, 100);
        const ev = pickEvent(ctx, "roam", who);
        if (ev) {
          hero.arousal += ev.arousal ?? 0;
          if (ev.scene && ev.rooms) S.flags.stayHere = 1;
          if (ev.scene) return startScene(ctx, who, true, ev.act && has(S, who, clauseOf(actDef(ev.act))) ? ev.act : undefined, [{ key: "room.stroll", params: { name: `name.${who}`, room: `room.${ctx.state.where[who]}` } }, evLine(ev, who)]);
          return report(ctx, [{ key: "room.stroll", params: { name: `name.${who}`, room: `room.${ctx.state.where[who]}` } }, evLine(ev, who)]);
        }
        const doing = [1, 2, 3, 4].map((n) => `life.${who}.${S.her[who].doing}.${n}`).filter((k) => k in castleRu);
        return report(ctx, [{ key: "room.stroll", params: { name: `name.${who}`, room: `room.${ctx.state.where[who]}` } }, ...(doing.length ? [{ key: ctx.rng.pick(doing) }] : []), { key: vary(ctx, `room.stroll.${who}`) }]);
      }
      if (what === "watch_drill") {
        busyFor(ctx, 30);
        if (interrupted()) return void (S.scene || report(ctx, []));
        hero.arousal += 6;
        const drilling = awake(S, "ingrid") && S.her.ingrid.doing === "drill";
        if (drilling) bump(S, "ingrid", 1, 3), (S.her.ingrid.desire = clamp(S.her.ingrid.desire + 10, 0, 100));
        return report(ctx, [{ key: drilling ? "room.drill.ingrid" : "room.drill" }]);
      }
      if (what === "tavern") {
        busyFor(ctx, 45);
        if (interrupted()) return void (S.scene || report(ctx, []));
        hero.coin = Math.max(0, hero.coin - 3);
        hero.name = clamp(hero.name + 0.5, 0, 100);
        return report(ctx, [{ key: `room.tavern.${ctx.rng.int(1, 4)}`, params: { name: Math.round(hero.name) } }]);
      }
      if (what === "accounts") {
        busyFor(ctx, 20);
        if (interrupted()) return void (S.scene || report(ctx, []));
        const r = ecoView(S).rates; // the household ticks every hour
        return report(ctx, [{ key: "room.accounts", params: { coin: Math.round(r.coin * 24), grain: Math.round(r.grain * 24) } }]);
      }
      if (what === "weapons") {
        busyFor(ctx, 30);
        if (interrupted()) return void (S.scene || report(ctx, []));
        hero.name = clamp(hero.name + 0.3, 0, 100);
        const there = awake(S, "ingrid") && ctx.state.where.ingrid === "armory";
        if (there) bump(S, "ingrid", 1, 3);
        else S.her.ingrid.favor = clamp(S.her.ingrid.favor + 1, -100, 100);
        return report(ctx, [{ key: vary(ctx, there ? "room.weapons.ingrid.1" : "room.weapons.1") }]);
      }
      if (what === "spar") {
        busyFor(ctx, 60);
        if (interrupted()) return void (S.scene || report(ctx, []));
        ctx.state.where.ingrid = "armory";
        bump(S, "ingrid", 2, 4);
        S.her.ingrid.grip = Math.min(2, S.her.ingrid.grip + 0.02);
        // H-04: wrestling; she wins far more often - unless he has been taking the lead from her lately (her hidden side)
        const won = ctx.rng.chance(S.firsts.ingrid_switch !== undefined ? 0.45 : 0.2);
        if (won) {
          lines.push({ key: "chamber.spar.won" });
          if (S.her.ingrid.desire >= 35 || ctx.rng.chance(0.4)) {
            return startScene(ctx, "ingrid", true, firstOk(S, "ingrid", ["sex", "fingering", "oral_her", "kiss"]), [...lines], "taken"); // 07.12 (A4): the winner takes her - plainly
          }
          return report(ctx, lines);
        }
        lines.push({ key: "chamber.spar.lost" });
        hero.arousal += 10;
        if (cool(S, "ingrid") && (S.her.ingrid.desire >= 30 || ctx.rng.chance(0.5))) return startScene(ctx, "ingrid", true, firstOk(S, "ingrid", ["facesit", "thigh_ride", "grinding", "oral_him"]), lines);
        return report(ctx, lines);
      }
    },
  });
}
