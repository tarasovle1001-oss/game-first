// T-1..T-7: one clock in absolute minutes that only goes forward; everything that will happen sits on one agenda;
// waiting is a fast-forward to the next thing worth noticing; what is on screen never depends on the clock.
import type { Ctx } from "@tc/core";
import { cs, dayOf, minuteOf } from "./state";

/** Puts something on the timeline. Returns its id. */
export function schedule(ctx: Ctx, at: number, type: string, who?: string, data?: Record<string, string | number>): number {
  const S = cs(ctx.state);
  const id = S.nextId++;
  S.agenda.push({ id, at: Math.max(at, S.now), type, ...(who ? { who } : {}), ...(data ? { data } : {}) });
  S.stats.due += 1;
  return id;
}

/** Drops scheduled items (a cancelled plan). They count as fired so that the books of T-7 stay balanced. */
export function cancel(ctx: Ctx, match: (type: string, who?: string) => boolean): void {
  const S = cs(ctx.state);
  const keep = S.agenda.filter((a) => !match(a.type, a.who));
  S.stats.fired += S.agenda.length - keep.length;
  S.agenda = keep;
}

function setNow(ctx: Ctx, now: number): void {
  const S = cs(ctx.state);
  if (now < S.now) throw new Error(`clock went back: ${S.now} -> ${now}`);
  const before = dayOf(S.now);
  S.now = now;
  ctx.state.time.day = dayOf(now);
  ctx.state.time.minute = minuteOf(now);
  if (dayOf(now) !== before) ctx.emit("castle:midnight", { day: dayOf(now) });
}

/**
 * Moves time forward by up to `minutes`. Stops early when something asks the player a question (a prompt) and `stoppable` is set.
 * Hour marks (T-5) and due agenda items are handled one at a time, in order, each with the clock standing exactly on it.
 * Returns the minutes that really passed.
 */
export function advance(ctx: Ctx, minutes: number, stoppable = true): number {
  const S = cs(ctx.state);
  const start = S.now;
  const target = S.now + Math.max(0, Math.round(minutes));
  let guard = 0;
  while (S.now < target) {
    // 06.12 night (Alexey played: a request "passed on" cut a four-hour ride): small news stops a wait, but not a task - it waits for the task's report
    // with its own time; notice 2 (he came untouched, and the like) stops a task too
    if (stoppable && (S.prompt || S.flags.notice === 2 || (S.flags.notice === 1 && !S.hero.task && !S.flags.activity))) break;
    if (++guard > 100000) throw new Error("clock: advance does not end");
    const nextHour = (Math.floor(S.now / 60) + 1) * 60;
    const nextItem = S.agenda.reduce((m, a) => Math.min(m, a.at), Infinity);
    setNow(ctx, Math.max(S.now, Math.min(target, nextHour, nextItem)));
    fireDue(ctx);
    if (S.now % 60 === 0 && S.now / 60 > S.flags.hourMark!) {
      S.flags.hourMark = S.now / 60;
      ctx.emit("castle:hour", { hour: (S.now / 60) % 24, day: dayOf(S.now) });
      ctx.flush();
      fireDue(ctx);
    }
    for (const l of S.missed) l.at ??= S.now; // 05.12: lines that wait for the report keep the time they happened
  }
  return S.now - start;
}

function fireDue(ctx: Ctx): void {
  const S = cs(ctx.state);
  for (let n = 0; n < 1000; n++) {
    const due = S.agenda.filter((a) => a.at <= S.now).sort((a, b) => a.at - b.at || a.id - b.id)[0];
    if (!due) return;
    S.agenda = S.agenda.filter((a) => a.id !== due.id);
    S.stats.fired += 1;
    ctx.emit(`castle:due:${due.type}`, { id: due.id, ...(due.who ? { who: due.who } : {}), ...(due.data ?? {}) });
    ctx.flush();
  }
  throw new Error("clock: too many items due at one minute: " + JSON.stringify(S.agenda.filter((a) => a.at <= S.now).slice(0, 5)));
}
