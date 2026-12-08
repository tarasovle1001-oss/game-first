// 08.12 (Alexey 01:03, #37): what she calls him is written in the contract (the "names" clause, hers), and how harsh it is grows with her power over him.
// The kink switch "humiliating talk" (the red "humiliation") decides the ladder: off - soft, affectionate or joking names and no jabs; on - the names
// and her tone get harsher step by step. Without the clause she calls him as always. In her quoted words the usual address is replaced at render time.
import type { ModApi } from "@tc/core";
import { cs, HERO, HEROINES, type CastleState, type HeroineId } from "../state";
import { has, powerOf, REFUSES } from "./contract";
import { PUBLIC_ROOMS } from "../content/rooms";
import { vary } from "./voice";

/** How she calls him when nothing is written (as the texts are written). */
export const DEFAULT_ADDR: Record<HeroineId, RegExp> = {
  marta: /(?<![а-яё])милорд(?![а-яё])/gi, ingrid: /(?<![а-яё])лорд(?![а-яё])/gi, lissa: /(?<![а-яё])милорд(?![а-яё])/gi,
  isolde: /(?<![а-яё])мой лорд(?![а-яё])/gi, veda: /(?<![а-яё])родной(?![а-яё])/gi,
};
// 08.12 evening (Alexey: "softish - these are names, not how they really treat him; more steps?"): five steps, the last two much harsher
const SOFT: Record<HeroineId, string[]> = {
  marta: ["голубчик", "мой подопечный", "сокровище", "мой хороший", "мой мальчик"], ingrid: ["новобранец", "солдатик", "волчонок", "мой трофей", "мой боец"],
  lissa: ["милордик", "котик", "пупсик", "зайчик", "мой котик"], isolde: ["дорогой", "мой паж", "мой рыцарь", "мой мальчик", "любимый"],
  veda: ["солнышко", "мой хороший", "сердечко", "родненький", "мой сладкий"],
};
const HARD: Record<HeroineId, string[]> = {
  marta: ["мальчик", "должник", "имущество", "расходник", "тряпка"], ingrid: ["салага", "щенок", "трофей", "шавка", "подстилка"],
  lissa: ["котик", "игрушка", "зверушка", "сосунок", "дырочка"], isolde: ["паж", "раб", "вещь", "подставка", "ничтожество"],
  veda: ["пациент", "подопытный", "кролик", "дойка", "пробирка"],
};
/** 1..5 by her power over him (living starts around 1-2, under the heel at 4-5). */
export const addrTier = (S: CastleState, who: HeroineId): 1 | 2 | 3 | 4 | 5 => { const p = powerOf(S, who); return p >= 85 ? 5 : p >= 70 ? 4 : p >= 50 ? 3 : p >= 30 ? 2 : 1; };
/** 08.12 evening (Alexey: "на ты с какой-то ступени, на публике на вы; на последней - на ты везде, и посторонние заметят"):
 * with her "names" clause, at step 4 she says "ты" alone with him, at step 5 everywhere. */
export function tyOf(state: { where: Record<string, string | undefined> }, S: CastleState, who: HeroineId): boolean {
  if (!has(S, who, "names")) return false;
  const tier = addrTier(S, who);
  if (tier >= 5) return true;
  if (tier < 4) return false;
  const here = state.where[HERO];
  return !(here && PUBLIC_ROOMS.has(here)) && !HEROINES.some((h) => h !== who && state.where[h] === here && S.her[h].doing !== "sleep");
}
export const harshTalk = (S: CastleState): boolean => !S.settings.red.includes("humiliation");
/** What she calls him now, or null - as always (no "names" clause of hers). */
export function addressOf(S: CastleState, who: HeroineId): string | null {
  if (!has(S, who, "names")) return null;
  return (harshTalk(S) ? HARD : SOFT)[who][addrTier(S, who) - 1] ?? null;
}
/** Her usual address inside the quoted words of her line -> what she calls him now (keeps a capital letter). */
export function applyAddress(text: string, who: HeroineId, addr: string | null, ty = false): string {
  if (ty && text.includes("\"")) text = toTy(text);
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
    // 08.12 evening (Alexey: "на последней на ты, и гости это заметят - у ворот, на приёмах, охрана, слуги"): at step 5 she says "ты" in public too, and outsiders notice - a line, at most once in two days per heroine
    const here = ctx.state.where[HERO], hr = Math.floor((S.now % 1440) / 60);
    if (here && PUBLIC_ROOMS.has(here)) for (const h of HEROINES) {
      if (ctx.state.where[h] !== here || S.her[h].doing === "sleep" || !tyOf(ctx.state, S, h) || addrTier(S, h) < 5 || (S.flags[`tySeen_${h}`] ?? -1e9) > S.now - 2 * 1440 || !ctx.rng.chance(0.35)) continue;
      S.flags[`tySeen_${h}`] = S.now;
      S.missed.push({ key: vary(ctx, `ty.seen.${here === "village" ? "village" : here === "hall" && hr >= 9 && hr < 18 ? "hall" : here === "yard" || here === "guardroom" ? "guard" : "servants"}.1`), params: { name: `name.${h}` } });
    }
    // 08.12 (Alexey, question 1 "let's try"): with her power over him high, Isolde strikes out hands for herself, Marta - kisses; once, in the report
    if (hr >= 9 && hr <= 20) for (const h of HEROINES) {
      const id = REFUSES[h];
      if (!id || S.contract.refuse?.some((r) => r.her === h) || powerOf(S, h) < 60 || !ctx.rng.chance(0.04)) continue;
      (S.contract.refuse ??= []).push({ id, her: h, at: S.now });
      S.contract.notes.push({ at: S.now, key: "note.refuse", params: { name: `name.${h}`, clause: `clause.${id}` } });
      S.missed.push({ key: `refuse.${h}` });
    }
  }, 0, "address");
}

/** 08.12 (Alexey: "на ты с какой-то ступени, на публике на вы"): her quoted words switched from "вы" to "ты". Pronouns and possessives by table;
 * a verb in -ете/-ите is the present ("вы знаете" -> "ты знаешь") when its sentence has "вы", asks a question, or the verb follows "как/что/если..." -
 * otherwise an imperative ("садитесь" -> "садись"). Past plural with "вы" -> masculine. Irregulars by hand. */
const TY_WORDS: Record<string, string> = { вы: "ты", вас: "тебя", вам: "тебе", вами: "тобой", ваш: "твой", ваша: "твоя", ваше: "твоё", ваши: "твои", вашего: "твоего", вашей: "твоей", вашу: "твою", ваших: "твоих", вашим: "твоим", вашими: "твоими", вашем: "твоём", вашему: "твоему",
  сами: "сам", были: "был", могли: "мог", пришли: "пришёл", прошли: "прошёл", ушли: "ушёл", зашли: "зашёл", нашли: "нашёл", вошли: "вошёл", шли: "шёл", легли: "лёг", смогли: "смог", помогли: "помог",
  будете: "будешь", хотите: "хочешь", можете: "можешь", дадите: "дашь", видите: "видишь", едете: "едешь", идёте: "идёшь", ждёте: "ждёшь", живёте: "живёшь", берёте: "берёшь", врёте: "врёшь", поёте: "поёшь", запоёте: "запоёшь",
  дайте: "дай", ешьте: "ешь", готовы: "готов", должны: "должен", нужны: "нужен", правы: "прав", довольны: "доволен", свободны: "свободен", уверены: "уверен", заняты: "занят", рады: "рад", способны: "способен", хороши: "хорош", смешны: "смешон", милы: "мил", бледны: "бледен", красивы: "красив", счастливы: "счастлив", одни: "один", сыты: "сыт", живы: "жив", здоровы: "здоров", виноваты: "виноват", обязаны: "обязан", похожи: "похож" };
const FORMAL = /(?<![а-яё])(вы|вас|вам|вами|ваш[а-яё]*)(?![а-яё])/i;
const CONJ = /(?:^|[^а-яё])(как|что|если|когда|пока|ведь|раз|чтобы|чем|где|куда|почему|зачем|вы|ты)\s+(?:же\s+|не\s+|уже\s+|так\s+|всё\s+)*$/i;
function sentTy(sn: string): string {
  const formal = FORMAL.test(sn), ask = /\?\s*$/.test(sn);
  if (/видели бы вас/i.test(sn)) return sn.replace(/вас/, "тебя"); // the onlookers saw him: their verb stays plural
  let r = sn.replace(/(?<![а-яё])(о|об|обо|при|в)\s+вас(?![а-яё])/gi, (_w, pr: string) => `${pr} тебе`);
  r = r.replace(/(?<![а-яё])[а-яё]+(?![а-яё])/gi, (w, at: number) => {
    const lw = w.toLowerCase(), cap = (m: string) => (w[0] === w[0]!.toUpperCase() ? m[0]!.toUpperCase() + m.slice(1) : m);
    const m = TY_WORDS[lw];
    const pres = formal || ask || CONJ.test(r.slice(0, at));
    if (m !== undefined) { if (/и$|ы$/.test(lw) && !formal && !/^(ваши|сами)$/.test(lw)) return w; if (/(ете|ите|ёте)$/.test(lw) && !pres && !/^(видите)$/.test(lw)) return w; return cap(m); }
    let x: RegExpExecArray | null;
    if ((x = /^(.{2,}?)(ете|ите|ёте)(сь)?$/.exec(lw))) { const [, st, e, sj] = x as unknown as [string, string, string, string?]; return cap(pres || e !== "ите" ? st + ({ ете: "ешь", ите: "ишь", ёте: "ёшь" } as Record<string, string>)[e]! + (sj ? "ся" : "") : st + (/[аеёиоуыэюя]$/.test(st) ? "й" : "и") + (sj ? "сь" : "")); }
    if ((x = /^(.+?)([йь])те(сь)?$/.exec(lw))) return cap(x[1]! + x[2]! + (x[3] ? (x[2] === "й" ? "ся" : "ся") : ""));
    if (formal && (x = /^(.{2,}[аяеиыуоё]л)и(сь)?$/.exec(lw)) && !/^(земл|кол|корол|пол|ул|бол|мил|бел|цел|смел)/.test(lw) && !/тели$/.test(lw)) return cap(x[1]! + (x[2] ? "ся" : ""));
    return w;
  });
  return r;
}
export function toTy(text: string): string {
  return text.replace(/"[^"]*"/g, (q) => q.replace(/[^.!?…]+[.!?…]*/g, sentTy));
}
