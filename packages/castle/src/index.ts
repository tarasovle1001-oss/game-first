// Castle (game 2) as a mod on the same core as test-city. Step 1 of the build: clock, castle map, heroines on schedules, scales, his own work.
import type { Mod } from "@tc/core";
import { HEROINE_DEFS } from "./content/heroines";
import { ROOMS } from "./content/rooms";
import { CASTLE_ID, cs, HERO, HEROINES, type CastleState, type HeroineId, type HeroineState } from "./state";
import { START as ECO_START } from "./content/economy";
import { registerContract, settleContract } from "./systems/contract";
import { registerEconomy } from "./systems/economy";
import { registerHero } from "./systems/hero";
import { registerHeroines } from "./systems/heroines";
import { registerScene } from "./systems/scene";
import { setFitState } from "./systems/fit";
import { tally, lineFamily } from "./systems/seen";
import { registerMeta } from "./systems/meta";
import { registerCouncil } from "./systems/council";
import { registerAlchemy } from "./systems/alchemy";
import { registerWorld } from "./systems/world";
import { registerHypno } from "./systems/hypno";
import { registerSide } from "./systems/side";
import { registerChambers } from "./systems/chambers";
import { registerRequests } from "./systems/requests";
import { registerGames } from "./systems/games";
import { registerWeather } from "./systems/weather";
import { registerLife } from "./systems/life";
import { registerDuties } from "./systems/duties";
import { registerEvents } from "./systems/events";
import { registerDiary } from "./systems/diary";
import { registerAddress } from "./systems/address";
import { startScene } from "./systems/scene";
export { EVENTS, FIXED } from "./content/events";
export { CASES } from "./systems/duties";

export * from "./state";
export { HEROINE_DEFS, slotAt } from "./content/heroines";
export { seasonOf, weatherOf } from "./systems/weather";
export { birthdayToday, busyHere } from "./systems/life";
export { MOVED, ROOMS, roomOpen, neighbours, SECRET, stepToward } from "./content/rooms";
export { TASKS } from "./content/tasks";
export { clothedFrame } from "./content/dress";
export { advance, schedule } from "./clock";
export { steps, workQuality } from "./systems/hero";
export { CLAUSES, clauseDef, PRESETS, WISHES } from "./content/clauses";
export { ACTS, actDef, clauseOf, FINISH, SHEET_ID } from "./content/acts";
export { BUILDINGS, CHAMBERS, HOLDINGS, JOBS, TITLES, UPGRADES, prestigeFor } from "./content/economy";
export { ecoView } from "./systems/economy";
export { diaryLines, diaryWeek, type DiaryEvent } from "./systems/diary";
export { addressOf, applyAddress, lineOwner, addrTier, harshTalk, tyOf } from "./systems/address";
export { CHEATS, RED_BLOCKS, SETTINGS, blocked } from "./systems/meta";
export { sumPower, tonight } from "./systems/council";
export { fx, keyHolder, POTIONS, potionLevel, recipe, SPELLS, spellLevel, toyMax } from "./systems/alchemy";
export { askCost, has, nextWish, permitOK, powerOf, ruleHolder, rulesView, strikeCost } from "./systems/contract";
export { focusOrder, moodWord, desireWord, favorWord, outfit, pictureKeys, pictureMoment } from "./view";
export { ru as castleRu } from "./locale/ru";
export { lineFamily };
export { SCRIPTS } from "./systems/scripts";
export { PIC_HAVE } from "./content/pics";

const START = 7 * 60; // day 1, 07:00

export const castleMod: Mod = {
  id: CASTLE_ID,
  version: 18,
  initState: () =>
    ({
      now: START, nextId: 1, rivals: {}, promised: null, agenda: [], prompt: null, scene: null, seenEv: {}, firsts: {}, lordName: "", effects: {}, stash: {}, gifted: {}, key: null, side: [], council: null, calendar: { nights: [] }, missed: [], settings: { pester: 1, ecoSpeed: 1, yuri: 1, red: [], tone: 0, short: 0 },
      eco: { grain: ECO_START.grain, goods: 0, herbs: 0, essence: 0, pop: ECO_START.pop, jobs: { ...ECO_START.jobs }, b: {}, queue: null, hold: { marta: 0, ingrid: 0, lissa: 0, isolde: 0, veda: 0 }, chambers: [], title: 0, prestige: 0, earned: 0, ups: {}, runs: 0 },
      contract: { clauses: [], access: {} as never, nights: {} as never, notes: [], struck: [], term: null, breatherUntil: 0, breatherNext: 0, rewards: 0 }, flags: { hourMark: START / 60, inScene: 0, notice: 0, dayCoin: 20 }, stats: { due: 0, fired: 0 },
      hero: { arousal: 20, daysDry: 0, sens: { penis: 1, ass: 1 }, stretch: 0, stretchWork: 0, name: 30, coin: 20, size: 1, asleep: false, mana: 4, bound: null, task: null },
      her: Object.fromEntries(HEROINES.map((id) => [id, { desire: HEROINE_DEFS[id].start.desire, mood: HEROINE_DEFS[id].start.mood, favor: 0, power: 0, sway: 0, grip: 1, doing: "sleep", awayUntil: 0, intent: "none", remembered: 0 } satisfies HeroineState])) as Record<HeroineId, HeroineState>,
    }) satisfies CastleState as any,
  settle(ctx) {
    settleContract(ctx);
    // the lines of a scene beat also go to the chronicle, once
    const S = cs(ctx.state);
    if (S.scene && S.flags.sceneLogged !== ctx.state.turn) {
      S.flags.sceneLogged = ctx.state.turn;
      for (const l of S.scene.lines) ctx.log(l.key, l.params);
    }
  },
  register(api) {
    // 09.12 day (castle-121): every action and every event handler first tells the line checks which state they look at (feet, bonds, pose, lead)
    { const reg = api.actions.register.bind(api.actions), on = api.events.on.bind(api.events);
      api.actions.register = (def) => reg({ ...def, apply: (ctx, a) => { setFitState(cs(ctx.state)); const from = ctx.state.log.length; def.apply(ctx, a); tally(ctx.state, from); } });
      api.events.on = (type, h, prio, label) => on(type, (ctx, e) => { if (ctx.state.mods?.[CASTLE_ID]) setFitState(cs(ctx.state)); h(ctx, e); }, prio, label); }
    // the core wants at least one phase; the castle keeps its own clock (T-1), so there is exactly one and it is never left
    api.phases.register({ id: "castle", labelKey: "phase.castle", order: 0, canLeave: () => false });
    for (const r of ROOMS) api.locations.register({ id: r.id, zone: r.cls, nameKey: `room.${r.id}`, links: r.links, meta: { rect: r.rect, cls: r.cls, ...(r.owner ? { owner: r.owner } : {}) } });
    api.events.on("game:init", (ctx) => {
      const S = cs(ctx.state);
      ctx.state.time.minute = START;
      ctx.state.where[HERO] = "bedchamber";
      for (const id of HEROINES) {
        const slot = HEROINE_DEFS[id].schedule.filter((s) => s.from <= START / 60).pop()!;
        ctx.state.where[id] = slot.room;
        S.her[id].doing = slot.doing;
      }
    });
    registerContract(api);
    registerHeroines(api);
    registerHero(api);
    registerScene(api);
    registerEconomy(api);
    registerMeta(api);
    registerCouncil(api);
    registerAlchemy(api);
    registerWorld(api);
    registerHypno(api);
    registerSide(api);
    registerChambers(api);
    registerRequests(api);
    registerGames(api);
    registerWeather(api);
    registerLife(api);
    registerDuties(api);
    registerEvents(api, startScene);
    registerDiary(api);
    registerAddress(api);

    api.invariants.add("clock", (s) => {
      const S = cs(s);
      if (s.time.day !== Math.floor(S.now / 1440) + 1 || s.time.minute !== S.now % 1440) return `screen time ${s.time.day}/${s.time.minute} differs from the clock ${S.now}`;
      const late = S.agenda.find((a) => a.at < S.now);
      if (late) return `agenda item ${late.type} was due at ${late.at}, now ${S.now}`;
      if (S.stats.due !== S.stats.fired + S.agenda.length) return `agenda books: ${S.stats.due} scheduled, ${S.stats.fired} fired, ${S.agenda.length} waiting`;
      return null;
    });
    api.invariants.add("scales", (s) => {
      const S = cs(s);
      for (const id of HEROINES) {
        const h = S.her[id];
        if (h.desire < 0 || h.desire > 100 || Math.abs(h.mood) > 100 || Math.abs(h.favor) > 100 || h.power < 0 || h.power > 100) return `${id} scale out of range`;
        if (h.intent === "coming" && !S.agenda.some((a) => a.type === "approach" && a.who === id) && !((S.prompt?.kind === "approach" || S.prompt?.kind === "offer") && S.prompt.who === id)) return `${id} is coming but nothing is scheduled`;
      }
      if (S.hero.arousal < 0 || S.hero.name < 0 || S.hero.name > 100) return "hero scale out of range";
      return null;
    });
    api.invariants.add("always-a-move", (s, engine) => (engine.listActions(s).length === 0 ? "no actions available" : null));
  },
};
