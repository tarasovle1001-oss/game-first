// Phones: numbers exchanged with guests, texts during the day, calls, and the accidental call.
// Messages are data in state (keys, not text). Mods add their own with sendMessage() and listen to phone:* events.
import { detail } from "./glance";
import type { Ctx, ModApi, Params } from "@tc/core";
import { content } from "../content";
import { bs, clamp, HUSBAND, WIFE } from "../state";
import type { Patron } from "../state";
import { actById, isIntimate } from "./encounters";
import { changeHeroine } from "./heroine";
import { husbandSees } from "./places";

export const PHONE_PEEK = "base/phone-peek";
export const CALL_WIFE = "base/call-wife";
const P = content.phone;
const THREAD_LIMIT = 30;

export interface Message {
  day: number;
  minute: number;
  from: string; // "wife", "husband" or a patron id
  to: string;
  key: string; // translation key
  params?: Params;
  heat: number; // 0 = innocent ... 3 = leaves no doubt
  seen: boolean; // the husband has read it
}

export interface PhoneState {
  threads: Record<string, Message[]>; // her threads, by the other side: "husband" or a patron id
  expected: string[]; // guests who wrote that they are coming tonight
  peekedDay: number;
  calledTick: number; // last shift tick he called her at, -1 = not tonight
  calledAt?: number; // day * 1440 + minute of his last call in the afternoon
}

export const newPhone = (): PhoneState => ({ threads: {}, expected: [], peekedDay: 0, calledTick: -1 });

/** Adds a message to her phone. `other` is who she is talking to. */
export function sendMessage(ctx: Ctx, other: string, msg: Omit<Message, "day" | "minute" | "seen"> & { seen?: boolean }) {
  const b = bs(ctx.state);
  const thread = (b.phone.threads[other] ??= []);
  const full: Message = { day: ctx.state.time.day, minute: ctx.state.time.minute, seen: other === HUSBAND || b.mode === "open", ...msg };
  thread.push(full);
  if (thread.length > THREAD_LIMIT) thread.shift();
  ctx.emit("phone:message", { other, key: msg.key, heat: msg.heat });
}

/** A call in the afternoon: she is out on her own, or simply in another room. */
function callByDay(ctx: Ctx) {
  const b = bs(ctx.state);
  const day = b.day!;
  b.phone.calledAt = ctx.state.time.day * 1440 + ctx.state.time.minute;
  const factor = content.secrecy.styleFactor[b.husband.style];
  detail(ctx, { id: "phone_ear", who: WIFE });
  if (day.herOut) {
    // she is "with a friend": what she says depends on the marriage and on how well she lies
    if (b.mode === "open") ctx.log("log.phone.day.out.open");
    else if (b.heroine.traits.honesty >= 60) {
      b.suspicion = clamp(b.suspicion + P.callIgnored * factor);
      ctx.log("log.phone.call.ignored");
    } else {
      b.suspicion = clamp(b.suspicion + (P.callBreathless / 2) * factor);
      ctx.log("log.phone.day.out", { where: `loc.${day.cover ?? "town.square"}` });
    }
  } else if (day.her?.task === "away") ctx.log("log.phone.day.town", { where: `loc.${ctx.state.where[WIFE]}` });
  else ctx.log("log.phone.day.home");
  changeHeroine(ctx, "mood", 1, "call");
  ctx.emit("phone:call", { from: HUSBAND, busy: Boolean(day.herOut) });
}

/** What a guest writes depends on how far things have gone between them. */
function dailyText(ctx: Ctx, p: Patron) {
  const tier = p.memory.tier;
  const heat = tier >= 5 ? 3 : tier >= 3 ? 2 : 1;
  // [01.12 playtest 70: "the same come-by / come-in fifteen times"] not a line this thread has had lately, and each exchange reads as one:
  // he writes, she answers that, and "coming tonight" is its own pair
  const recent = (bs(ctx.state).phone.threads[p.id] ?? []).slice(-8).map((m) => m.key);
  const pick = (stem: string, n: number) => {
    const keys = Array.from({ length: n }, (_, i) => `${stem}.${i + 1}`);
    const fresh = keys.filter((k) => !recent.includes(k));
    const k = ctx.rng.pick(fresh.length > 0 ? fresh : keys);
    recent.push(k);
    return k;
  };
  const coming = ctx.rng.chance(P.comingTonightChance);
  const likes = p.memory.affinity >= P.replyAffinity;
  const warm = p.memory.affinity >= P.replyAffinity * 2;
  // some days he only says he is coming; otherwise a line of his own first
  if (!coming || ctx.rng.chance(0.5)) {
    sendMessage(ctx, p.id, { from: p.id, to: WIFE, key: pick(`sms.him.${heat === 3 ? "hot" : heat === 2 ? "warm" : "mild"}`, 5), heat });
    // she answers if she likes him; warmly if she likes him a lot
    if (likes) {
      sendMessage(ctx, p.id, { from: WIFE, to: p.id, key: pick(`sms.her.${warm ? (heat === 3 ? "hot" : "warm") : "polite"}`, 3), heat: warm ? heat : 1 });
      p.memory.interest = clamp(p.memory.interest + (warm ? 3 : 1));
    }
  }
  if (coming) {
    sendMessage(ctx, p.id, { from: p.id, to: WIFE, key: pick("sms.him.tonight", 3), heat: 1 });
    if (likes) sendMessage(ctx, p.id, { from: WIFE, to: p.id, key: pick(`sms.her.come${warm ? ".warm" : ""}`, 2), heat: 1 });
    bs(ctx.state).phone.expected.push(p.id);
  }
}

export function registerPhone(api: ModApi) {
  // A guest she has gone some way with asks for her number on his way out.
  api.events.on("patron:left", (ctx, e) => {
    const b = bs(ctx.state);
    const p = b.patrons[e.payload!.id as string];
    if (!p || p.memory.hasNumber || e.payload!.reason !== "done") return;
    if (b.complainedOf?.day === ctx.state.time.day && b.complainedOf.patron === p.id) return; // [24.12] "he keeps grabbing me, do something" - and her number for him at closing
    // [24.12] "not again" about this man last night, "she will keep her distance from him" - and her number on a napkin for him the next evening
    if (b.retroSaid?.say === "dont" && b.retroSaid.patron === p.id && ctx.state.time.day - b.retroSaid.day <= 3) return;
    if (p.memory.tier >= P.numberAtTier && p.memory.affinity >= P.numberAffinity) {
      p.memory.hasNumber = true;
      // [24.12] (a man with a room upstairs does not ask "on his way out")
      ctx.log(Object.values(b.lodgers).some((l) => l.patron === p.id) ? "log.phone.number.lodger" : "log.phone.number", { name: `@name:${p.name}` }, husbandSees(ctx.state, "cafe.hall") || b.mode === "open" ? undefined : ["unseen"]);
      ctx.emit("phone:number", { patron: p.id });
    }
  });

  // During the day the ones who have her number write to her.
  api.events.on("phase:enter", (ctx, e) => {
    const b = bs(ctx.state);
    if (e.payload!.phase === "prep") {
      b.phone.expected = [];
      b.phone.calledTick = -1;
      const writers = Object.values(b.patrons)
        .filter((p) => p.memory.hasNumber)
        .sort((a, c) => a.id.localeCompare(c.id));
      for (const p of writers) if (ctx.rng.chance(P.textChance + p.memory.interest / 300)) dailyText(ctx, p);
      // once it is open she tells her husband who is coming
      if (b.mode === "open" && b.phone.expected.length > 0)
        sendMessage(ctx, HUSBAND, { from: WIFE, to: HUSBAND, key: "sms.wife.guest_tonight", params: { name: `@name:${b.patrons[b.phone.expected[0]!]!.name}` }, heat: 2 });
    }
  });

  // Her phone lies on the table while she is busy: he can look.
  api.actions.register({
    id: PHONE_PEEK,
    labelKey: "action.phone.peek",
    enumerate(state) {
      const b = bs(state);
      const unread = Object.entries(b.phone.threads).some(([other, t]) => other !== HUSBAND && t.some((m) => !m.seen));
      return state.time.phase === "prep" && b.mode === "hidden" && b.phone.peekedDay !== state.time.day && unread ? [{ type: PHONE_PEEK }] : [];
    },
    apply(ctx) {
      const b = bs(ctx.state);
      b.phone.peekedDay = ctx.state.time.day;
      let worst = 0;
      let count = 0;
      for (const [other, thread] of Object.entries(b.phone.threads)) {
        if (other === HUSBAND) continue;
        for (const m of thread)
          if (!m.seen) {
            m.seen = true;
            count += 1;
            worst = Math.max(worst, m.heat);
          }
      }
      const factor = content.secrecy.styleFactor[b.husband.style];
      if (worst >= 3) {
        // no reading that any other way: he knows now, she does not know that he does
        b.secretKnows = true;
        b.suspicion = 100;
        ctx.log("log.phone.peek.proof", { count });
      } else {
        b.suspicion = clamp(b.suspicion + (worst === 2 ? P.peekWarm : P.peekMild) * factor);
        ctx.log(worst === 2 ? "log.phone.peek.warm" : "log.phone.peek.mild", { count });
      }
      // she may catch him at it
      if (ctx.rng.chance(P.peekNoticedChance)) {
        b.heroine.marriage.resent = clamp(b.heroine.marriage.resent + 5);
        changeHeroine(ctx, "mood", -4, "phone");
        ctx.log("log.phone.peek.noticed");
      }
      ctx.emit("phone:peeked", { worst, count });
    },
  });

  // He calls her from another room during the shift.
  api.actions.register({
    id: CALL_WIFE,
    labelKey: "action.phone.call",
    enumerate(state) {
      const b = bs(state);
      const sh = b.shift;
      if (b.caught || b.night?.sex || state.where[HUSBAND] === state.where[WIFE]) return [];
      // in the afternoon too: wherever she is, he can ring her - not more than once an hour
      if (state.time.phase === "prep") return b.day && state.time.day * 1440 + state.time.minute - (b.phone.calledAt ?? -999) >= 60 ? [{ type: CALL_WIFE }] : [];
      if (state.time.phase !== "shift" || !sh || sh.tick - b.phone.calledTick < 30) return [];
      return [{ type: CALL_WIFE }];
    },
    apply(ctx) {
      const b = bs(ctx.state);
      if (ctx.state.time.phase === "prep") return callByDay(ctx);
      const enc = b.encounter;
      b.phone.calledTick = b.shift!.tick;
      const busy = enc && isIntimate(actById(enc.act));
      const factor = content.secrecy.styleFactor[b.husband.style];
      // the picture of the call: the phone at her ear - or, for eyes that may see it, what she is doing while it rings
      const kind = !busy ? "" : actById(enc!.act).tier >= 7 ? "sex" : ["blowjob", "deepthroat", "sixty_nine"].includes(enc!.act) ? "mouth" : "hand";
      // one picture for "busy": the phone in a wet hand and the act behind it, whether or not anyone has finished
      if (busy) detail(ctx, { id: "phone_busy", who: WIFE, tags: { busy: kind }, secret: true });
      if (!busy || b.heroine.traits.honesty < 60 || b.mode === "open") detail(ctx, { id: "phone_ear", who: WIFE });
      if (!busy) {
        ctx.log("log.phone.call.normal");
      } else if (b.mode === "open") {
        ctx.log("log.phone.call.open", { name: `@name:${b.patrons[enc.patron]!.name}` });
        b.power = clamp(b.power + 2);
      } else if (b.heroine.traits.honesty >= 60) {
        // she cannot lie on the spot: she lets it ring
        b.suspicion = clamp(b.suspicion + P.callIgnored * factor);
        ctx.log("log.phone.call.ignored");
      } else {
        b.suspicion = clamp(b.suspicion + P.callBreathless * factor);
        b.heroine.traits.honesty = clamp(b.heroine.traits.honesty - 1);
        ctx.log("log.phone.call.breathless");
      }
      ctx.emit("phone:call", { from: HUSBAND, busy: Boolean(busy) });
    },
  });

  // The accidental call: in the middle of it her phone dials him.
  api.events.on("encounter:started", (ctx, e) => {
    const b = bs(ctx.state);
    const { intimate, witnessed, patron } = e.payload as { intimate: boolean; witnessed: boolean; patron: string };
    if (!intimate || witnessed || b.mode !== "hidden" || b.dialDay === ctx.state.time.day) return;
    if (!ctx.rng.chance(P.buttDialChance)) return;
    b.dialDay = ctx.state.time.day;
    const style = b.husband.style;
    b.suspicion = clamp(b.suspicion + P.buttDial * content.secrecy.styleFactor[style]);
    ctx.log(`log.phone.buttdial.${style}`);
    if (b.shift) b.shift.interrupt = true;
    ctx.emit("phone:buttdial", { patron });
  });

  // A man who wrote that he is coming does come, early in the evening.
  api.events.on("shift:tick", (ctx, e) => {
    const b = bs(ctx.state);
    const sh = b.shift;
    if (!sh || (e.payload!.tick as number) !== P.expectedArrivesAtTick) return;
    for (const id of b.phone.expected) {
      const p = b.patrons[id];
      if (!p || sh.visits.some((v) => v.patron === id) || sh.visits.length >= content.balance.shift.seats) continue;
      ctx.emit("base:invite-arrives", { id });
    }
  });

  api.invariants.add("phone-consistent", (s) => {
    const b = bs(s);
    for (const [other, thread] of Object.entries(b.phone.threads)) {
      if (thread.length > THREAD_LIMIT) return `thread with ${other} is too long`;
      for (const m of thread) if (m.heat < 0 || m.heat > 3) return `message heat out of range in thread with ${other}`;
    }
    return null;
  });
}
