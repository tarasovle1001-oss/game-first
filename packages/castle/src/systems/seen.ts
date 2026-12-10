// castle-128 (Alexey 10.12: "how many scenes bots reach and how often - and the same from my game, by builds; otherwise we go blind"):
// after every action, what became visible is counted in S.seen. Bots and the player count the same way; the report carries it, tools/castle-cover.ts compares.
import type { GameState } from "@tc/core";
import { cs, HEROINES } from "../state";
import { PIC_HAVE } from "../content/pics";
import { SHEET_ID } from "../content/acts";
import { hasPic, pictureKeys } from "../view";

const HER = new Set<string>(HEROINES);
/** A line key without the heroine and the variant number: "sc.fore.kissing.2" -> "sc.fore.kissing", "v.lissa.offer_act" -> "v.offer_act". */
export const lineFamily = (key: string) => key.split(".").filter((x) => !HER.has(x) && !/^\d+$/.test(x)).slice(0, 3).join(".");

export function tally(state: GameState, logFrom: number): void {
  const S = cs(state), seen = (S.seen ??= {});
  const inc = (k: string) => void (seen[k] = (seen[k] ?? 0) + 1);
  for (let i = logFrom; i < state.log.length; i++) inc(`line:${lineFamily(state.log[i]!.key)}`);
  const p = S.prompt as { kind?: string; line?: string | { key: string }; lines?: { key: string }[] } | null; // a question's own line (her words at the door, an offer) is not in the log either
  if (p) { const ks = [...(typeof p.line === "string" ? [p.line] : p.line?.key ? [p.line.key] : []), ...(p.kind === "report" ? [] : (p.lines ?? []).map((l) => l.key))], sig = `${p.kind}|${ks.join(",")}`;
    if (S.flags.seenPrompt !== sig.length * 7919 + ks.length && ks.length) { S.flags.seenPrompt = sig.length * 7919 + ks.length; for (const k of ks) inc(`line:${lineFamily(k)}`); } }
  const sc = S.scene;
  if (sc) {
    const sig = `${sc.beats}|${sc.lines.map((l) => l.key).join(",")}`; // the scene's lines are not in the log - counted when they change
    if (sc.seenLines !== sig) { sc.seenLines = sig; for (const l of sc.lines) inc(`line:${lineFamily(l.key)}`); }
    const tag = `${sc.who}:${sc.act}`;
    if (sc.seenTag !== tag && sc.act !== "talk") (sc.seenTag = tag), inc(`act:${sc.act}`), inc(`act@${sc.who}:${sc.act}`);
    if (sc.script && !sc.seenScript) (sc.seenScript = true), inc(`script:${sc.script}`);
    if (sc.end && !sc.seenEnd) (sc.seenEnd = true), inc(`end:${sc.end}`), sc.finAt && inc(`fin:${sc.finAt}`);
    const keys = pictureKeys(state, sc.who, (a) => SHEET_ID[a] ?? a);
    const hit = keys.map((k) => k.replace(/^!/, "")).find((k) => k in PIC_HAVE || k.replace(`${sc.who}_`, "") in PIC_HAVE);
    const pic = hit ? `pic:${hit.replace(`${sc.who}_`, "")}` : `picmiss:${(keys[0] ?? "").replace(/^!/, "").replace(`${sc.who}_`, "")}`;
    const want = (keys[0] ?? "").replace(/^!/, "").replace(`${sc.who}_`, "");
    if (sc.seenPic !== pic) { sc.seenPic = pic; inc(pic); if (want && !hasPic(sc.who, want)) inc(`picwant:${want}@${sc.who}`); } // the most exact frame the scene asked for and this heroine lacks
  }
  if (S.moment && S.moment.until > S.now && S.flags.seenMoment !== S.moment.until) (S.flags.seenMoment = S.moment.until), inc(`moment:${S.moment.key.replace(/^(marta|ingrid|lissa|isolde|veda)_/, "")}`);
}
