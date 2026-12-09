// 07.12 (playtest 77, #61 "a calendar of plans would help; Marta is barely seen"): Marta keeps the lord's diary - what the week holds, day by day.
// It is a sandbox: nothing forces him to keep to it. Asking her gives her a little attention (once a day).
import type { Ctx, ModApi } from "@tc/core";
import { advance } from "../clock";
import { TASKS } from "../content/tasks";
import { ru } from "../locale/ru";
import { clamp, cs, DAY, HERO, HEROINES, type CastleState, type Line } from "../state";
import { BIRTHDAY } from "./life";
import { report } from "./heroines";

const R = ru as Record<string, string>;
const name = (h: string) => R[`name.${h}`] ?? h;
const nameG = (h: string) => R[`name.${h}.G`] ?? name(h);

/** What the next `n` days hold: one line per day. */
export function diaryLines(S: CastleState, n = 7): Line[] {
  const out: Line[] = [];
  const today = Math.floor(S.now / DAY);
  for (let d = today; d < today + n; d++) {
    const day = d + 1, items: string[] = [];
    const night = S.calendar.nights[d % 7];
    items.push(night ? R["diary.night"]!.replace("{name}", name(night)) : R["diary.night.free"]!);
    for (const t of TASKS) if (t.every && day % t.every === 0) items.push(R[`diary.task.${t.id}`] ?? t.id);
    if (day % 7 === 0 || day % 7 === 4) items.push(R["diary.council"]!);
    if (d % 7 === 3) items.push(R["diary.fair"]!);
    for (const h of HEROINES) if (d % 84 === BIRTHDAY[h]) items.push(R["diary.birthday"]!.replace("{name}", name(h)));
    const t = S.contract.term;
    if (t && Math.floor(t.until / DAY) === d) items.push(R["diary.term"]!.replace("{name}", nameG(t.by)));
    if (S.request && S.request.day === d && !S.request.done) items.push(R["diary.request"]!.replace("{name}", nameG(S.request.who)));
    out.push({ key: "diary.day", params: { day, when: d === today ? R["diary.today"]! : d === today + 1 ? R["diary.tomorrow"]! : "", list: items.join("; ") } });
  }
  return out;
}

/** castle-123 (Alexey 09.12: "like Google Calendar, in our style"): the same week as data - for a grid of days and hours on the screen.
 * from/to are minutes of the day; allDay goes to the strip above the hours. */
export type DiaryEvent = { title: string; from: number; to: number; kind: string; who?: string; allDay?: boolean };
export function diaryWeek(S: CastleState, n = 7): { day: number; today: boolean; events: DiaryEvent[] }[] {
  const out: { day: number; today: boolean; events: DiaryEvent[] }[] = [];
  const today = Math.floor(S.now / DAY);
  for (let d = today; d < today + n; d++) {
    const day = d + 1, ev: DiaryEvent[] = [];
    for (const t of TASKS) if (t.every && day % t.every === 0 && t.hours) ev.push({ title: (R[`diary.task.${t.id}`] ?? t.id).replace(/\s*\d+-\d+.*$/, "").replace(/ в зале$/, ""), from: t.hours[0] * 60, to: t.hours[1] * 60, kind: t.id === "hunt" || t.id === "tourney" ? "ingrid" : t.id });
    if (day % 7 === 0 || day % 7 === 4) ev.push({ title: R["cal.council"] ?? "совет пятерых", from: 19 * 60, to: 20 * 60, kind: "council" });
    if (d % 7 === 3) ev.push({ title: R["cal.fair"] ?? "ярмарка в деревне", from: 10 * 60, to: 18 * 60, kind: "fair" });
    const night = S.calendar.nights[d % 7];
    ev.push({ title: night ? (R["cal.night"] ?? "ночь - {name}").replace("{name}", name(night)) : R["cal.night.free"] ?? "ночь свободна", from: 21 * 60, to: 24 * 60, kind: night ? "night" : "free", ...(night ? { who: night } : {}) });
    for (const h of HEROINES) if (d % 84 === BIRTHDAY[h]) ev.push({ title: R["diary.birthday"]!.replace("{name}", name(h)), from: 0, to: 0, kind: "birthday", who: h, allDay: true });
    const t = S.contract.term;
    if (t && Math.floor(t.until / DAY) === d) ev.push({ title: R["diary.term"]!.replace("{name}", nameG(t.by)), from: t.until % DAY, to: t.until % DAY + 30, kind: "term", who: t.by, allDay: true });
    if (S.request && S.request.day === d && !S.request.done) ev.push({ title: R["diary.request"]!.replace("{name}", nameG(S.request.who)), from: 0, to: 0, kind: "request", who: S.request.who, allDay: true });
    out.push({ day, today: d === today, events: ev });
  }
  return out;
}

export function registerDiary(api: ModApi): void {
  api.actions.register({
    id: "castle/diary",
    labelKey: "act.diary",
    enumerate(state) {
      const S = cs(state);
      if (S.prompt || S.scene || S.hero.task || S.hero.bound) return [];
      const marta = S.her.marta;
      return state.where.marta === state.where[HERO] && marta.doing !== "sleep" && marta.awayUntil <= S.now ? [{ type: "castle/diary" }] : [];
    },
    apply(ctx: Ctx) {
      const S = cs(ctx.state), day = Math.floor(S.now / DAY);
      advance(ctx, 5);
      if (S.prompt) return;
      const lines: Line[] = [{ key: `diary.open.${ctx.rng.int(1, 3)}` }, ...diaryLines(S)];
      if (S.flags.diaryDay !== day) (S.flags.diaryDay = day), (S.her.marta.mood = clamp(S.her.marta.mood + 2, -100, 100)), (S.her.marta.desire = clamp(S.her.marta.desire + 3, 0, 100));
      report(ctx, lines);
    },
  });
}
