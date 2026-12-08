// 08.12 (Alexey 01:03, #37): what she calls him is written in the contract (the "names" clause, hers), and how harsh it is grows with her power over him.
// The kink switch "humiliating talk" (the red "humiliation") decides the ladder: off - soft, affectionate or joking names and no jabs; on - the names
// and her tone get harsher step by step. Without the clause she calls him as always. In her quoted words the usual address is replaced at render time.
import type { ModApi } from "@tc/core";
import { cs, HEROINES, type CastleState, type HeroineId } from "../state";
import { has, powerOf, REFUSES } from "./contract";

/** How she calls him when nothing is written (as the texts are written). */
export const DEFAULT_ADDR: Record<HeroineId, RegExp> = {
  marta: /(?<![а-яё])милорд(?![а-яё])/gi, ingrid: /(?<![а-яё])лорд(?![а-яё])/gi, lissa: /(?<![а-яё])милорд(?![а-яё])/gi,
  isolde: /(?<![а-яё])мой лорд(?![а-яё])/gi, veda: /(?<![а-яё])родной(?![а-яё])/gi,
};
const SOFT: Record<HeroineId, [string, string, string]> = {
  marta: ["голубчик", "мой подопечный", "сокровище"], ingrid: ["новобранец", "солдатик", "мой трофей"], lissa: ["милордик", "котик", "пупсик"],
  isolde: ["дорогой", "мой паж", "мой рыцарь"], veda: ["солнышко", "мой хороший", "сердечко"],
};
const HARD: Record<HeroineId, [string, string, string]> = {
  marta: ["мальчик", "должник", "имущество"], ingrid: ["салага", "трофей", "щенок"], lissa: ["котик", "игрушка", "зверушка"],
  isolde: ["паж", "раб", "вещь"], veda: ["пациент", "подопытный", "кролик"],
};
/** 1..3 by her power over him (living starts around 1, under the heel around 3). */
export const addrTier = (S: CastleState, who: HeroineId): 1 | 2 | 3 => { const p = powerOf(S, who); return p >= 75 ? 3 : p >= 45 ? 2 : 1; };
export const harshTalk = (S: CastleState): boolean => !S.settings.red.includes("humiliation");
/** What she calls him now, or null - as always (no "names" clause of hers). */
export function addressOf(S: CastleState, who: HeroineId): string | null {
  if (!has(S, who, "names")) return null;
  return (harshTalk(S) ? HARD : SOFT)[who][addrTier(S, who) - 1] ?? null;
}
/** Her usual address inside the quoted words of her line -> what she calls him now (keeps a capital letter). */
export function applyAddress(text: string, who: HeroineId, addr: string | null): string {
  if (!addr || !text.includes("\"")) return text;
  // 08.12 night ("очень пыльный игрушка"): a feminine or neuter name after a masculine adjective stays as written - the line was written for "милорд"
  const notMasc = /(?:а|я|о|е|ь)$/.test(addr) && !/^(?:мальчик|котик|пупсик)$/.test(addr);
  return text.replace(/"[^"]*"/g, (q) => q.replace(DEFAULT_ADDR[who], (m, at: number, all: string) => (notMasc && /(?:[а-яё]{3,}(?:ый|ий|ой)|(?<![а-яё])(?:мой|твой|наш))\s$/i.test(all.slice(Math.max(0, at - 20), at)) ? m : m[0] === m[0]!.toUpperCase() ? addr[0]!.toUpperCase() + addr.slice(1) : addr)));
}
/** Which heroine a line belongs to: its {name} param, or her id in the key. */
export function lineOwner(key: string, params?: Record<string, unknown>): HeroineId | null {
  const n = typeof params?.name === "string" ? (params.name as string).match(/^name\.(\w+)$/)?.[1] : undefined;
  if (n && (HEROINES as readonly string[]).includes(n)) return n as HeroineId;
  const k = key.match(/(?:^|\.)(marta|ingrid|lissa|isolde|veda)(?:\.|$)/)?.[1];
  return (k as HeroineId) ?? null;
}

export function registerAddress(api: ModApi): void {
  // a new name is told once, in the report, when it changes (she wrote the clause, or her power grew past a step)
  api.events.on("castle:hour", (ctx) => {
    const S = cs(ctx.state);
    for (const h of HEROINES) {
      const a = addressOf(S, h), was = S.flags[`addrSeen_${h}`] ?? 0, code = a ? addrTier(S, h) + (harshTalk(S) ? 10 : 0) : 0;
      if (code === was) continue;
      S.flags[`addrSeen_${h}`] = code;
      if (a) S.missed.push({ key: code > 10 && code > was ? `addr.new.harsh` : "addr.new", params: { name: `name.${h}`, addr: a } });
    }
    // 08.12 (Alexey, question 1 "let's try"): with her power over him high, Isolde strikes out hands for herself, Marta - kisses; once, in the report
    const hr = Math.floor((S.now % 1440) / 60);
    if (hr >= 9 && hr <= 20) for (const h of HEROINES) {
      const id = REFUSES[h];
      if (!id || S.contract.refuse?.some((r) => r.her === h) || powerOf(S, h) < 60 || !ctx.rng.chance(0.04)) continue;
      (S.contract.refuse ??= []).push({ id, her: h, at: S.now });
      S.contract.notes.push({ at: S.now, key: "note.refuse", params: { name: `name.${h}`, clause: `clause.${id}` } });
      S.missed.push({ key: `refuse.${h}` });
    }
  }, 0, "address");
}
