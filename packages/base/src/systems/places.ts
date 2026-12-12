import type { Ctx, GameState, ModApi } from "@tc/core";
import { content } from "../content";
import { HUSBAND, WIFE } from "../state";

export const HALL = "cafe.hall";
export const PHASES = ["prep", "shift", "night", "summary"] as const;
const sb = content.balance.shift;
export const TICKS_PER_SHIFT = Math.round((sb.hours * 60) / sb.minutesPerTick);
/** Minutes -> ticks, at least one. */
export const ticks = (minutes: number) => Math.max(1, Math.round(minutes / sb.minutesPerTick));
/** The doors opened this many minutes before the usual hour: the evening is that much longer. */
/** Closing time. A scene that is still going holds the doors a little longer (`hold`, set by the evening's own tick), never past the grace. */
export const ticksDone = (shift: { tick: number; closed?: boolean; early?: number; hold?: boolean } | null) => {
  if (!shift || shift.closed === true) return true;
  const end = TICKS_PER_SHIFT + Math.round((shift.early ?? 0) / sb.minutesPerTick);
  return shift.tick >= end && (!shift.hold || shift.tick >= end + Math.round(sb.closingGrace / sb.minutesPerTick));
};
/** "18:40" from a minute of the day. */
/** The day as the player reads it: the number goes up when he wakes, so the morning sums already belong to the new day (the clock itself never runs back). */
export const shownDay = (state: { time: { day: number; phase: string } }) => state.time.day + (state.time.phase === "summary" ? 1 : 0);
export const clockText = (minute: number) => {
  const m = ((minute % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

const sight = new Map(content.rooms.map((r) => [r.id, new Set([r.id, ...r.sees])]));
const linked = new Map(content.rooms.map((r) => [r.id, new Set(r.links)]));
/** True when the husband has `loc` in view: he is in it, or in a room that looks onto it. */
export const husbandSees = (state: GameState, loc: string) => sight.get(state.where[HUSBAND] ?? "")?.has(loc) ?? false;
/** True when he is in the room itself, close enough to touch. */
export const husbandIn = (state: GameState, loc: string) => state.where[HUSBAND] === loc;
/** True when he is next door: he sees nothing but may hear. */
export const husbandNextTo = (state: GameState, loc: string) => !husbandSees(state, loc) && (linked.get(state.where[HUSBAND] ?? "")?.has(loc) ?? false);

/** Moves the game on to the next phase from inside an action, the way core/advance does (never past the last phase of the day). */
export function nextPhase(ctx: Ctx) {
  const from = ctx.state.time.phase;
  const i = PHASES.indexOf(from as (typeof PHASES)[number]);
  if (i < 0 || i >= PHASES.length - 1) return;
  ctx.emit("phase:exit", { phase: from });
  ctx.emit("core:setPhase", { phase: PHASES[i + 1]!, newDay: false });
}
/** [12.12 Alexey] One day of the week the cafe stays shut (day.yaml world.dayOff): no evening shift, the day runs on into the evening at home. */
export const isDayOff = (state: { time: { day: number } }) => state.time.day % 7 === content.day.world.dayOff.weekday;
/** The minute the afternoon ends at: opening time, or on the day off the hour the evening at home begins. */
export const dayEndsAt = (state: { time: { day: number } }) => (isDayOff(state) ? content.day.world.dayOff.until : sb.opensAt) * 60;
export const inTown = (loc: string | undefined) => !!loc?.startsWith("town.");

/** Rooms from content, the cast, and the fallback "who is here" scene. */
export function registerPlaces(api: ModApi) {
  for (const r of content.rooms)
    api.locations.register({ id: r.id, zone: r.zone, nameKey: `loc.${r.id}`, links: r.links, tags: r.tags, meta: { map: r.map } });

  api.events.on("game:init", (ctx) => {
    ctx.state.where[WIFE] = "cafe.bar";
    ctx.state.where[HUSBAND] = "cafe.hall";
    ctx.state.mods.core.controllable.push(HUSBAND);
    for (const n of [1, 2, 3]) ctx.log(`log.intro.${n}`);
  });

  // Fallback scene: who shares the room with the viewer. Specific scenes outrank it.
  api.scenes.register({
    id: "base.idle",
    priority: -1000,
    match(state) {
      const at = state.where[HUSBAND];
      if (!at) return null;
      const here = Object.entries(state.where)
        .filter(([, loc]) => loc === at)
        .map(([id]) => ({ id, role: id === WIFE || id === HUSBAND ? id : "patron" }));
      return { type: "idle", location: at, participants: here };
    },
  });

  api.invariants.add("cast-placed", (s) => (s.where[WIFE] && s.where[HUSBAND] ? null : "wife or husband has no location"));
}
