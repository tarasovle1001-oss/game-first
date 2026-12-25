// [25.12 Alexey] Ways back. She slides by herself; what the husband does can win a little of her back each day - never more than
// the day's cap (play.yaml: back). No new buttons: it rides on what he already can do (a date, an evening together, making her
// come himself, a firm "no", stepping in for her, a present).
import type { Ctx, ModApi } from "@tc/core";
import { content } from "../content";
import { bs, clamp } from "../state";

const B = content.play.back;
type Kind = "fidelity" | "power" | "openness";
export function winBack(ctx: Ctx, what: string) {
  const gain = B[what];
  const cap = B.cap!;
  if (!gain) return;
  const b = bs(ctx.state);
  const h = b.heroine;
  const today = ctx.state.time.day;
  if (b.backDay?.day !== today) b.backDay = { day: today, fidelity: 0, power: 0, openness: 0 };
  const d = b.backDay;
  let any = false;
  for (const k of ["fidelity", "power", "openness"] as Kind[]) {
    const step = Math.min(gain[k] ?? 0, Math.max(0, (cap[k] ?? 0) - d[k]));
    if (step <= 0) continue;
    d[k] += step;
    any = true;
    if (k === "fidelity") h.traits.fidelity = clamp(h.traits.fidelity + step);
    else if (k === "openness") h.traits.openness = clamp(h.traits.openness - step);
    else b.power = clamp(b.power - step);
  }
  // said once a day, in her head: the player who watches everything sees that it worked
  if (any && !d.said) {
    d.said = true;
    // not the thought she had the last time
    const b2 = bs(ctx.state) as unknown as { backThought?: number };
    // [25.12] "he said his word and I did not feel like arguing" is for the times he did say it ("not again", "no"), not for a night in bed
    const roll = ctx.rng.int(1, 4);
    const spoke = what === "firm" || what === "protect";
    let n = spoke ? 4 : roll === 4 ? 1 : roll;
    if (!spoke && n === b2.backThought) n = (n % 3) + 1;
    b2.backThought = n;
    ctx.log(`thought.back.${n}`, undefined, ["unseen", "thought"]);
  }
}

export function registerBack(api: ModApi) {
  api.events.on("sunday:date", (ctx) => winBack(ctx, "date"));
  api.events.on("couple:evening", (ctx) => winBack(ctx, "evening"));
  api.events.on("husband:act", (ctx, e) => {
    if (e.payload!.came && !["faked", "finished_herself"].includes(String(e.payload!.outcome))) winBack(ctx, "cameHer");
  });
  api.events.on("her:answered", (ctx, e) => {
    if (e.payload!.kind === "retro" && e.payload!.say === "dont") winBack(ctx, "firm");
    if (e.payload!.kind === "harassed" && e.payload!.say === "protect") winBack(ctx, "protect");
  });
  api.events.on("couple:permit", (ctx, e) => {
    if (e.payload!.say === "no" && e.payload!.patron) winBack(ctx, "firm");
  });
  api.events.on("bought", (ctx, e) => {
    if (e.payload!.kind === "gift") winBack(ctx, "gift");
  });
}
