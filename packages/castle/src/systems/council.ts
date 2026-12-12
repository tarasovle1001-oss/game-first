// The council (D-11, D-12, C-1..C-8): once a week the five divide his nights and argue over the contract, complaints and the treasury.
// Votes weigh as much as power (C-3); he has a vote and one veto paid in favor; camps vote together (C-4);
// when their power in sum is high he no longer votes and only listens (C-5); when he is not there they decide without him (C-6).
import type { Ctx, ModApi } from "@tc/core";
import { advance, schedule } from "../clock";
import { clauseDef } from "../content/clauses";
import { clamp, cs, DAY, HERO, HEROINES, hourOf, rivalLead, type CastleState, type HeroineId, type Line } from "../state";
import { has, nextWish, powerOf, ruleHolder, write } from "./contract";
import { harshTalk } from "./address";
import { earn } from "./economy";
import { report } from "./heroines";
import { first } from "./duties";
import { blocked } from "./meta";
import { vary, voice } from "./voice";
import { startScene } from "./scene";

const CAMP: Record<HeroineId, HeroineId | null> = { marta: "isolde", isolde: "marta", ingrid: "lissa", lissa: "ingrid", veda: null };
const HIS_VOTE = 40, NO_VOTE_ABOVE = 260, VETO_COST = 10;
export const sumPower = (S: CastleState) => HEROINES.reduce((a, h) => a + S.her[h].power, 0);
export const tonight = (S: CastleState): HeroineId | null => S.calendar.nights[Math.floor((S.now - 6 * 60) / DAY) % 7] ?? null; // 06.12 night: past midnight it is still last evening's night

/** C-8: the nights of the contract laid out over the week; who has more nights gets the earlier days. */
export function layCalendar(S: CastleState): void {
  const order = [...HEROINES].sort((a, b) => S.contract.nights[b] - S.contract.nights[a]);
  const left = Object.fromEntries(order.map((h) => [h, S.contract.nights[h]])) as Record<HeroineId, number>;
  const nights: (HeroineId | null)[] = [];
  for (let d = 0; d < 7; d++) {
    const who = order.find((h) => left[h] > 0 && nights[nights.length - 1] !== h) ?? order.find((h) => left[h] > 0) ?? null;
    if (who) left[who] -= 1;
    nights.push(who);
  }
  S.calendar.nights = nights;
}

function agenda(ctx: Ctx): NonNullable<CastleState["council"]> {
  const S = cs(ctx.state);
  const items: NonNullable<CastleState["council"]>["items"] = [];
  const byDesire = [...HEROINES].sort((a, b) => S.her[b].desire - S.her[a].desire);
  items.push({ kind: "night", her: byDesire[0]! });
  if (ctx.rng.chance(0.5)) items.push({ kind: "night", her: byDesire[1]! }); // castle-121 (#55): a council decides more than one thing - sometimes a second night
  // castle-121 (#55): one or two lines of the contract from different heroines, not always the same single one
  const pushers = [...HEROINES].sort((a, b) => S.her[b].power - S.her[a].power).filter((h) => nextWish(S, h));
  for (const [i, p] of pushers.slice(0, 2).entries()) if (i === 0 || ctx.rng.chance(0.6)) items.push({ kind: "clause", her: p, clause: nextWish(S, p)! });
  // castle-127 (playtest 125 #104 "they barely move the contract"): access to him was never raised by anyone - the strongest asks for more: from "asks first" to "when she wants", later to "anywhere, before anyone"
  const climber = [...HEROINES].sort((a, b) => S.her[b].power - S.her[a].power).find((h) => (S.contract.access[h] === "asks" && S.her[h].power >= 18) || (S.contract.access[h] === "free" && S.her[h].power >= 30));
  if (climber && ctx.rng.chance(0.6)) items.push({ kind: "access", her: climber });
  const sour = [...HEROINES].sort((a, b) => S.her[a].mood - S.her[b].mood)[0]!;
  if (S.her[sour].mood < 0 || S.her[sour].remembered >= 3) items.push({ kind: "complaint", her: sour });
  // 08.12 (Alexey: "the council is great - and when femdom is on"): while he wears the belt, the strongest of the others asks for the key for the coming days
  const holder = ruleHolder(S, "cage");
  if (holder) { const claimant = [...HEROINES].filter((h) => h !== holder && S.her[h].doing !== "sleep").sort((a, b) => S.her[b].power - S.her[a].power)[0]; if (claimant && ctx.rng.chance(0.6)) items.push({ kind: "key", her: claimant }); }
  const poor = [...HEROINES].sort((a, b) => S.eco.hold[a] - S.eco.hold[b])[0]!;
  if (S.hero.coin >= 60 && S.eco.hold[poor] < 5) items.push({ kind: "coin", her: poor });
  // 08.12: with the switch "humiliating talk" on and their power over him high, they talk of him as if he were not in the room
  const aside = harshTalk(S) && HEROINES.reduce((x, h) => x + powerOf(S, h), 0) / HEROINES.length >= 45 ? [{ key: vary(ctx, "council.aside.1") }] : [];
  return { items, at: 0, veto: true, sway: true, lines: [{ key: "council.open" }, ...aside], canVote: sumPower(S) <= NO_VOTE_ABOVE };
}

/** Settles the current question. `his`: 1 for, -1 against, 0 no vote. */
function decide(ctx: Ctx, his: number, vetoed = false, bought: HeroineId | null = null): void {
  const S = cs(ctx.state), c = S.council!, item = c.items[c.at]!, her = item.her;
  let yes = S.her[her].power + 5, no = 0;
  for (const h of HEROINES) {
    if (h === her) continue;
    // C-4: a bought vote goes his way; X-3: one who trails her rival in their score votes against her
    const forIt = h === bought ? his > 0 : rivalLead(S, her, h) >= 3 ? false : CAMP[her] === h || ctx.rng.chance(clamp(0.45 + S.her[h].mood / 200 - (item.kind === "night" ? 0.2 : 0), 0.1, 0.9)); // nobody likes giving away a night
    if (forIt) yes += S.her[h].power;
    else no += S.her[h].power;
  }
  if (his > 0) yes += HIS_VOTE;
  if (his < 0) no += HIS_VOTE;
  const pass = !vetoed && yes > no;
  const params = { name: `name.${her}`, clause: item.clause ? `clause.${item.clause}` : "", yes, no };
  c.lines.push({ key: vetoed ? "council.vetoed" : pass ? `council.${item.kind}.pass` : `council.${item.kind}.fail`, params });
  if (ctx.rng.chance(0.7)) { const v = voice(ctx, her, vetoed ? "council_veto" : pass ? "council_pass" : "council_fail"); if (v) c.lines.push(v); }
  if (vetoed) (S.her[her].favor = clamp(S.her[her].favor - VETO_COST, -100, 100)), (S.her[her].mood = clamp(S.her[her].mood - 6, -100, 100)), (c.veto = false);
  else if (pass) {
    if (item.kind === "night") {
      const total = HEROINES.reduce((a, h) => a + S.contract.nights[h], 0);
      if (total >= 7) {
        const from = [...HEROINES].filter((h) => h !== her).sort((a, b) => S.contract.nights[b] - S.contract.nights[a])[0]!;
        S.contract.nights[from] -= 1;
      }
      S.contract.nights[her] += 1;
      S.contract.notes.push({ at: S.now, key: "note.council.night", params: { name: `name.${her}` } });
    } else if (item.kind === "clause") write(ctx, her, item.clause!, "council");
    else if (item.kind === "access") {
      S.contract.access[her] = S.contract.access[her] === "asks" ? "free" : "any";
      S.contract.notes.push({ at: S.now, key: `note.council.access.${S.contract.access[her]}`, params: { name: `name.${her}` } });
    }
    else if (item.kind === "key") {
      const c0 = S.contract.clauses.find((x) => x.id === "cage" && x.her !== her);
      if (c0) {
        // its term goes with the key, and so does what the belt rests on ("no touching": the cage needs it with the same holder)
        const move = (c: (typeof S.contract.clauses)[number]) => {
          for (const ag of S.agenda) if (ag.type === "clause:end" && ag.who === c.her && ag.data?.clause === c.id) ag.who = her;
          c.her = her;
        };
        for (const need of clauseDef("cage").needs ?? []) if (!has(S, her, need)) { const n = S.contract.clauses.find((x) => x.id === need); if (n) move(n); }
        move(c0);
        void S.contract.notes.push({ at: S.now, key: "note.council.key", params: { name: `name.${her}` } });
      }
    } else if (item.kind === "complaint") {
      const wish = nextWish(S, her);
      if (wish && clauseDef(wish).w <= 6) write(ctx, her, wish, "punish", 3);
      else S.her[her].favor = clamp(S.her[her].favor - 10, -100, 100);
      S.her[her].mood = clamp(S.her[her].mood + 10, -100, 100);
      S.her[her].remembered = 0;
    } else {
      earn(S, -60);
      S.eco.hold[her] += 1;
      S.her[her].favor = clamp(S.her[her].favor + 3, -100, 100);
    }
    if (his < 0) S.her[her].sway = clamp(S.her[her].sway + 1, -15, 15); // she won against his vote
  } else if (item.kind === "complaint") S.her[her].mood = clamp(S.her[her].mood - 5, -100, 100);
  c.at += 1;
  if (c.at < c.items.length) return;
  // C-8: the outcome is the calendar of the week
  layCalendar(S);
  const lines: Line[] = [...c.lines, { key: "council.calendar", params: { week: S.calendar.nights.map((h) => (h ? `name.${h}` : "-")).join(",") } }];
  // castle-140 (#48 "accounts with Marta, then the council, then the accounts went on as if nothing happened"): the council takes its hour, and the work he left is left
  const sat = S.prompt?.kind === "council" && !c.quiet;
  if (sat && S.hero.task && !S.hero.task.away) lines.push({ key: "task.council.cut" }), (S.hero.task = null);
  S.council = null;
  if (S.prompt?.kind === "council") S.prompt = null;
  if (sat) advance(ctx, 40, false);
  if (c.quiet === "away") {
    // C-6: he was not there - in the morning only the new lines of the contract; the whole story is Lissa's to tell
    S.lastCouncil = { lines: c.lines.slice(1), day: Math.floor(S.now / DAY), told: false };
    const changed = c.lines.filter((l) => l.key === "council.clause.pass" || l.key === "council.night.pass" || l.key === "council.complaint.pass" || l.key === "council.access.pass").length;
    return report(ctx, [{ key: "council.without" }, { key: changed ? "council.without.notes" : "council.without.none", params: { n: changed } }, { key: "council.lissa.hint" }]);
  }
  if (c.quiet === "under") return void (S.lastCouncil = { lines, day: Math.floor(S.now / DAY), told: true }); // he heard it all from under the table: the lines go into the scene
  report(ctx, lines);
}

/** castle-121 (#54): without him they still sit in the hall - not in their rooms, not on their own pleasure. */
function herHall(ctx: Ctx): void {
  const S = cs(ctx.state);
  for (const h of HEROINES) if (S.her[h].doing !== "sleep" && S.her[h].awayUntil <= S.now && !(S.scene && (S.scene.who === h || S.scene.others.includes(h)))) {
    for (const sd of S.side.filter((x) => x.who.includes(h))) for (const o of sd.who) S.her[o].doing = "rest";
    S.side = S.side.filter((x) => !x.who.includes(h));
    ctx.state.where[h] = "hall"; S.her[h].doing = "council";
  }
}
/** 07.12 (#25 #33): the council sits in the great hall - he and the five are there on the map too. */
function toHall(ctx: Ctx): void {
  const S = cs(ctx.state);
  ctx.state.where[HERO] = "hall";
  for (const h of HEROINES) if (S.her[h].doing !== "sleep" && S.her[h].awayUntil <= S.now && !S.side.some((x) => x.who.includes(h))) (ctx.state.where[h] = "hall"), (S.her[h].doing = "council");
}

export function registerCouncil(api: ModApi): void {
  api.events.on("game:init", (ctx) => {
    layCalendar(cs(ctx.state));
    schedule(ctx, 3 * DAY + 19 * 60, "council"); // 08.12 (Alexey: "twice a week"): every 3-4 days
    schedule(ctx, 3 * DAY + 19 * 60 - 15, "council:call"); // castle-121 (#53): a quarter of an hour before, someone comes to remind him
  }, 5);

  api.events.on("castle:due:council", (ctx) => {
    const S = cs(ctx.state);
    if (S.promised) (S.her[S.promised].mood = clamp(S.her[S.promised].mood - 15, -100, 100)), (S.her[S.promised].favor = clamp(S.her[S.promised].favor - 10, -100, 100)), S.missed.push({ key: "promise.broken", params: { name: `name.${S.promised}` } }), (S.promised = null); // C-4: a week passed and the promise was not kept
    const nextAt = S.now + (Math.floor(S.now / DAY) % 7 === 3 ? 3 : 4) * DAY;
    schedule(ctx, nextAt, "council"); // days 4 and 7 of each week
    schedule(ctx, nextAt - 15, "council:call");
    const council = (S.council = agenda(ctx));
    // castle-121 (#53 #54): in the middle of a scene with one of them - she is needed at the council too; they wait half an hour
    if (S.scene && !S.flags.councilWaited) return void ((S.flags.councilWaited = 1), (S.council = null), schedule(ctx, S.now + 30, "council:late"));
    delete S.flags.councilWaited;
    const away = S.hero.asleep || S.hero.task?.away || !!S.scene || !!S.hero.bound;
    if (away) return void (herHall(ctx), quietCouncil(ctx, "away"));
    if (!council.canVote && !S.prompt) return void councilUnder(ctx); // C-5: their power is so high he sits under the table, and the council becomes a scene
    if (!council.canVote) return void quietCouncil(ctx, "away");
    if (S.prompt) return void ((S.council = null), schedule(ctx, S.now + 30, "council:late")); // he is in the middle of an answer: they wait half an hour
    first(ctx, "council");
    toHall(ctx);
    S.prompt = { kind: "council" };
  });
  // castle-121 (#53 "call me to the required events; I may refuse, but tell me"): Marta (or whoever is free) comes to say the council sits in a quarter of an hour
  api.events.on("castle:due:council:call", (ctx) => {
    const S = cs(ctx.state);
    if (S.hero.asleep || S.hero.bound || S.hero.task?.away) return;
    const by = (["marta", "isolde", "lissa", "veda", "ingrid"] as HeroineId[]).find((h) => S.her[h].doing !== "sleep" && !(S.scene && (S.scene.who === h || S.scene.others.includes(h)))) ?? "marta";
    if (S.scene) S.missed.push({ key: "council.call.scene", params: { name: `name.${by}`, other: `name.${S.scene.who}` }, at: S.now });
    else if (ctx.state.where[HERO] === "village") report(ctx, [{ key: vary(ctx, "council.call.far.1"), params: { name: `name.${by}` } }]); // castle-161 (#91 "she could not tell me that, I am in the village - let her send a servant")
    else report(ctx, [{ key: vary(ctx, "council.call.1"), params: { name: `name.${by}` } }]);
  });
  api.events.on("castle:due:council:late", (ctx) => {
    const S = cs(ctx.state);
    const council = (S.council = agenda(ctx));
    delete S.flags.councilWaited;
    if (S.prompt || S.scene || S.hero.asleep || S.hero.bound) (herHall(ctx), quietCouncil(ctx, "away"));
    else if (!council.canVote) councilUnder(ctx);
    else (toHall(ctx), (S.prompt = { kind: "council" }));
  });

  api.actions.register({
    id: "castle/council",
    labelKey: "act.council",
    describe: (a) => ({ key: `council.do.${a.payload!.how}` }),
    enumerate(state) {
      const S = cs(state);
      if (S.prompt?.kind !== "council" || !S.council) return [];
      const her = S.council.items[S.council.at]!.her;
      return ["yes", "no", ...(S.council.sway && !S.promised ? ["sway"] : []), ...(S.council.veto && S.her[her].favor >= VETO_COST - 100 ? ["veto"] : []), "auto"].map((how) => ({ type: "castle/council", payload: { how } }));
    },
    apply(ctx, action) {
      const S = cs(ctx.state), how = action.payload!.how as string;
      if (how === "auto") {
        // C-7: "let them decide themselves" - the rest of the council in one go
        const n = S.council!.items.length - S.council!.at;
        for (let i = 0; i < n; i++) decide(ctx, 0);
        return;
      }
      if (how === "sway") {
        // C-4: he promises a night to the strongest of the others, and she votes as he does on this question
        const c = S.council!, her = c.items[c.at]!.her;
        const to = [...HEROINES].filter((h) => h !== her).sort((a, b) => S.her[b].power - S.her[a].power)[0]!;
        S.promised = to;
        c.sway = false;
        c.lines.push({ key: "council.sway", params: { name: `name.${to}` } });
        const want = c.items[c.at]!.kind === "night" ? -1 : 1; // he usually wants to keep his nights and pass the rest
        return decide(ctx, want, false, to);
      }
      decide(ctx, how === "yes" ? 1 : how === "no" ? -1 : 0, how === "veto");
    },
  });

  // C-6: Lissa tells the council he missed - for a bit of her favor, and with her own colouring
  api.actions.register({
    id: "castle/retell",
    labelKey: "act.retell",
    enumerate(state) {
      const S = cs(state), L = S.lastCouncil, h = S.her.lissa;
      if (!L || L.told || S.prompt || S.scene || S.hero.task || S.hero.bound || Math.floor(S.now / DAY) - L.day > 3) return [];
      return state.where.lissa === state.where[HERO] && h.doing !== "sleep" && h.intent === "none" ? [{ type: "castle/retell" }] : [];
    },
    apply(ctx) {
      const S = cs(ctx.state), L = S.lastCouncil!;
      L.told = true;
      S.her.lissa.favor = clamp(S.her.lissa.favor - 3, -100, 100);
      S.her.lissa.desire = clamp(S.her.lissa.desire + 5, 0, 100);
      const lines: Line[] = [{ key: S.her.lissa.favor < 0 ? "council.lissa.owed" : "council.lissa.intro" }];
      for (const l of L.lines) {
        lines.push(l);
        const kind = l.key.split(".")[1], how = l.key.split(".")[2];
        if (["night", "clause", "complaint", "coin"].includes(kind ?? "") && ctx.rng.chance(0.7)) lines.push({ key: `council.lissa.${kind}.${how === "pass" ? "pass" : "fail"}`, params: l.params ?? {} });
      }
      lines.push({ key: "council.lissa.outro" });
      report(ctx, lines);
    },
  });

  // D-12: tonight can be given to another - the one who loses her night is paid in favor
  api.actions.register({
    id: "castle/night",
    labelKey: "act.night",
    describe: (a) => ({ key: "act.night", params: { name: `name.${a.payload!.her}` } }),
    enumerate(state) {
      const S = cs(state), owner = tonight(S);
      if (S.prompt || S.scene || S.hero.task || S.hero.bound || hourOf(S.now) >= 21 || (owner && S.her[owner].favor < 5)) return [];
      return HEROINES.filter((h) => h !== owner).map((her) => ({ type: "castle/night", payload: { her } }));
    },
    apply(ctx, a) {
      const S = cs(ctx.state), owner = tonight(S), her = a.payload!.her as HeroineId;
      if (owner) (S.her[owner].favor -= 5), (S.her[owner].mood = clamp(S.her[owner].mood - 3, -100, 100));
      S.her[her].mood = clamp(S.her[her].mood + 4, -100, 100);
      S.calendar.nights[Math.floor((S.now - 6 * 60) / DAY) % 7] = her;
      S.calendar.swapped = Math.floor(S.now / DAY);
      report(ctx, [{ key: owner ? "night.swapped" : "night.given", params: { name: `name.${her}`, other: `name.${owner ?? her}` } }]);
    },
  });

  // D-12: her night - she comes for him in the evening and does not ask whether he is busy
  api.events.on("castle:hour", (ctx) => {
    const S = cs(ctx.state);
    if (hourOf(S.now) === 20) {
      // sheet rows 3 and 40: Isolde's evening every other day, Marta's evening check every day - where written in
      const day = Math.floor(S.now / DAY);
      for (const [rule, her, every] of [["isolde_evening", "isolde", 2], ["evening_check", "marta", 1]] as const) {
        const holder = ruleHolder(S, rule);
        if (!holder || day % every !== 0 || S.her[holder].intent !== "none" || S.scene?.who === holder || tonight(S) === holder) continue;
        if (S.now - (S.flags[`last_${holder}`] ?? -1e9) < 90) continue; // 06.12 night: she has just had him - her evening is already spent
        void her;
        S.her[holder].intent = "evening";
        S.her[holder].desire = Math.max(S.her[holder].desire, 55);
        schedule(ctx, S.now + (rule === "evening_check" ? 50 : 20), "approach", holder);
      }
    }
    if (hourOf(S.now) !== 21) return;
    const who = tonight(S);
    if (!who || S.her[who].intent !== "none" || S.scene?.who === who) return;
    if (S.now - (S.flags[`last_${who}`] ?? -1e9) < 90) return; // 06.12 night: she was with him within the hour - the night itself is enough
    S.her[who].intent = "evening";
    S.her[who].desire = Math.max(S.her[who].desire, 60);
    schedule(ctx, S.now + 30, "approach", who);
  }, 0, "night");
}

/** C-6: the council sits without his voice; nothing is shown now except what the morning brings. */
function quietCouncil(ctx: Ctx, how: "away" | "under"): void {
  const S = cs(ctx.state), c = S.council!;
  c.quiet = how;
  c.lines = c.lines.filter((l) => l.key === "council.open" || l.key.startsWith("council.aside"));
  const n = c.items.length;
  for (let i = 0; i < n; i++) decide(ctx, 0);
  S.flags.notice = 1;
}

/** C-5, sheet rows 86 and 120: the council over him - he kneels under the table at the feet of the strongest while they decide his week. */
function councilUnder(ctx: Ctx): void {
  const S = cs(ctx.state);
  quietCouncil(ctx, "under");
  const heard = (S.lastCouncil?.lines ?? []).filter((l) => l.key !== "council.open");
  const lead = [...HEROINES].filter((h) => S.her[h].doing !== "sleep" && S.her[h].awayUntil <= S.now && !S.side.some((x) => x.who.includes(h))).sort((a, b) => S.her[b].power - S.her[a].power)[0];
  S.seenEv[86] = (S.seenEv[86] ?? 0) + 1;
  S.hero.arousal += 25;
  if (!lead || blocked(S, "two_on_one") && blocked(S, "kneel")) return report(ctx, [{ key: "council.bound" }, { key: "ev.86" }, ...heard]);
  ctx.state.where[HERO] = "hall";
  S.flags.councilScene = 1;
  startScene(ctx, lead, true, undefined, [{ key: "council.under", params: { name: `name.${lead}` } }, ...heard.slice(0, 6)]);
  const sc = S.scene!, mate = CAMP[lead];
  if (mate && S.her[mate].doing !== "sleep" && S.her[mate].awayUntil <= S.now && !S.side.some((x) => x.who.includes(mate))) sc.others.push(mate), (S.her[mate].doing = "withHim"), (ctx.state.where[mate] = "hall");
  sc.act = sc.others.length ? "g_council_under" : "kneel_serve";
}
