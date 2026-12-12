// castle-155: a static check of the event table (content/events.ts) against the belt / public-room rules
import { EVENTS } from "../src/content/events";
import { ru } from "../src/locale/ru";
const PUBLIC = new Set(["hall", "gallery", "yard", "kitchen", "stairs", "guardroom", "village", "salon"]);
const R = ru as Record<string, string>;
for (const e of EVENTS) {
  const txt = (R[`ev.${e.n}`] ?? "").slice(0, 90);
  const pub = (e.rooms ?? []).filter((r) => PUBLIC.has(r));
  if (pub.length && e.act && !["sex", "vaginal", "riding"].includes(e.act)) console.log(`PUBLIC_ACT ev${e.n} ${e.who} ${e.kind} act=${e.act} rooms=${pub.join(",")} | ${txt}`);
  if (pub.length && !e.act && e.scene) console.log(`PUBLIC_SCENE ev${e.n} ${e.who} ${e.kind} rooms=${pub.join(",")} | ${txt}`);
}
