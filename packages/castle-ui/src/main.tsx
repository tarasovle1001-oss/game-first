// Castle screen, step 1. Reads the state, sends actions; keeps nothing of the game itself.
// Layout (B-25, B-29): heroines are the pictures - one big and three smaller; he is never the main picture. Map is a plan from above (R-1).
import { createEngine, createTranslator, loadGame, saveGame, setSaveBuild, type Action, type GameState } from "@tc/core";
import { addressOf, applyAddress, lineOwner, tyOf, busyHere, rulesView, toyMax, POTIONS, potionLevel, recipe, seasonOf, weatherOf, neighbours, roomOpen, SECRET, BUILDINGS, CHAMBERS, CHEATS, RED_BLOCKS, SHEET_ID, STRETCH_CM, cmStr, outfit, pictureKeys, pictureMoment, keyHolder, ruleHolder, tonight, castleMod, castleRu, clauseDef, cs, diaryWeek, ecoView, JOBS, TITLES, UPGRADES, desireWord, favorWord, focusOrder, clothedFrame, HERO, HEROINES, moodWord, ROOMS, type HeroineId } from "@tc/castle";
import { Component, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";

const engine = createEngine([castleMod]);
const tr = createTranslator({ ru: [castleRu] }, "ru", "ru");
/** Params that are themselves text keys (room names) are translated on the way. */
/** Russian numerals: "1 минуту", "3 минуты", "25 минут". */
const plural = (text: string) => text.replace(/(\d+) минут(?![а-яё])/g, (_, d: string) => { const n = +d % 100, k = n % 10; return `${d} ${n > 10 && n < 20 ? "минут" : k === 1 ? "минуту" : k >= 2 && k <= 4 ? "минуты" : "минут"}`; }).replace(/(осле )?(\d+) дней(?![а-яё])/g, (_, after: string | undefined, d: string) => { const n = +d % 100, k = n % 10; return `${after ?? ""}${d} ${after ? (k === 1 && n !== 11 ? "дня" : "дней") : n > 10 && n < 20 ? "дней" : k === 1 ? "день" : k >= 2 && k <= 4 ? "дня" : "дней"}`; }); // 07.12 night: "Уже 2 дня", "после 1 дня"
/** Params that are names of heroines also come in cases: {nameG} of whom, {nameD} to whom, {nameA} whom. */
const withCases = (params: Record<string, string | number>) => Object.fromEntries(Object.entries(params).flatMap(([k, v]) => (typeof v === "string" && `${v}.G` in castleRu ? [[k, tr(v)], [`${k}G`, tr(`${v}.G`)], [`${k}D`, tr(`${v}.D`)], [`${k}A`, tr(`${v}.A`)]] : [[k, typeof v === "string" && v in castleRu ? tr(v) : v]])));
/** 08.12 (#37): what each heroine calls him now (from the contract and her power); her usual address in her quoted words is replaced at render */
let ADDR: Partial<Record<HeroineId, string | null>> = {};
let TY: Partial<Record<HeroineId, boolean>> = {}; // 08.12: "ты" on the last steps of her names
const t = (key0: string, params?: Record<string, string | number>) => { const who0 = lineOwner(key0, params), key = who0 && `${key0}.${who0}` in castleRu ? `${key0}.${who0}` : key0; /* castle-157: a common line may carry her own version (<key>.<who>) - Marta and Isolde do not giggle */ const txt = plural(tr(key, params && withCases(params))); const who = lineOwner(key, params); return who ? applyAddress(txt, who, ADDR[who] ?? null, TY[who] ?? false) : txt; };
const SAVE = "castle_save_v18";
export const BUILD = "castle-161";
setSaveBuild(BUILD);

// ---- Playtest reports, as in test-city: F2 writes a note about this very moment; the report file carries the notes, the errors,
// a readable summary of the state, the last lines of the chronicle and every move, so that tools can replay the game (packages/castle/test/replay.ts).
const NOTES = "castle_notes", JOURNAL = "castle_journal", MARK = "=== replay ===";
type Journal = { build: string; base: { seed: number; setup: Record<string, string> }; actions: Action[] };
const stored = <T,>(key: string, def: T): T => { try { return JSON.parse(localStorage.getItem(key) ?? "null") ?? def; } catch { return def; } };
const keep = (key: string, v: unknown) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* no room: the report of this session is still in memory */ } };
const errorsSeen: string[] = [];
// ---- 09.12 (Alexey: "a dislike on the picture and a next button, to sort them out right in the game"): a disliked frame is never shown again
// in this browser, and the report lists it (file, the keys the scene asked for, the moment) so the frames can be moved out of the pack.
const BADPICS = "castle_badpics";
type BadPic = { file: string; keys: string; at: string };
let BAD = new Set(stored<BadPic[]>(BADPICS, []).map((b) => b.file));
const PIC_NOW = { at: "" }; // the current moment, written by the game screen, read when a frame is disliked
const dislikePic = (file: string, keys: string[]) => { const l = stored<BadPic[]>(BADPICS, []); if (!l.some((b) => b.file === file)) (l.push({ file, keys: keys.join(" > "), at: PIC_NOW.at }), keep(BADPICS, l)); BAD.add(file); };
const clearBadPics = () => { localStorage.removeItem(BADPICS); BAD = new Set(); };
const noteError = (what: string) => { errorsSeen.push(`${new Date().toISOString().slice(11, 19)} ${what}`.slice(0, 1500)); if (errorsSeen.length > 40) errorsSeen.shift(); };
window.addEventListener("error", (e) => noteError(`${e.message} @ ${e.filename?.split("/").pop() ?? ""}:${e.lineno}${e.error?.stack ? `\n${e.error.stack}` : ""}`));
window.addEventListener("unhandledrejection", (e) => noteError(`promise: ${(e.reason as Error)?.stack ?? String(e.reason)}`));
/** One line about where the game is right now: what a note is pinned to and what the report opens with. */
function moment(state: GameState, moves: number): string {
  const S = cs(state), h = S.hero;
  const where = S.scene ? `сцена с ${t(`name.${S.scene.who}`)}: ${S.scene.act}, фаза ${S.scene.phase}, ведёт ${S.scene.lead}, момент ${S.scene.beats}, её ${Math.round(S.scene.her)}` : S.prompt ? `вопрос: ${S.prompt.kind}${"who" in S.prompt ? ` ${S.prompt.who}` : ""}` : h.task ? `дело ${h.task.id}, осталось ${h.task.left}` : "свободен";
  return `день ${state.time.day}, ${clock(state.time.minute)}, запись ${moves} | ${t(`room.${state.where[HERO]}`)} | ${where} | он: возб ${Math.round(h.arousal)}, дней ${h.daysDry}, чувств ${h.sens.penis.toFixed(2)}/${h.sens.ass.toFixed(2)}, растяж ${h.stretch}, имя ${Math.round(h.name)}, монет ${h.coin}`;
}
const herLine = (state: GameState) => HEROINES.map((id) => { const x = cs(state).her[id]; return `${t(`name.${id}`)}: жел ${Math.round(x.desire)}, настр ${Math.round(x.mood)}, благ ${x.favor}, власть ${x.power}, ${x.doing}@${state.where[id]}${x.intent !== "none" ? `, ${x.intent}` : ""}`; }).join("\n  ");
function reportText(state: GameState | null, notes: string[], journal: Journal | null): string {
  const head = `castle report · build ${BUILD} · ${new Date().toISOString().slice(0, 16).replace("T", " ")} · ${navigator.userAgent}`;
  const parts = [head, notes.length ? `=== notes (${notes.length}) ===\n${notes.join("\n\n")}` : "=== notes ===\n(заметок нет)"];
  if (errorsSeen.length) parts.push(`=== errors ===\n${errorsSeen.join("\n")}`);
  const bad = stored<BadPic[]>(BADPICS, []);
  if (bad.length) parts.push(`=== disliked pictures (${bad.length}) ===\n${bad.map((b) => `${b.file} | ключи: ${b.keys} | ${b.at}`).join("\n")}`);
  if (state) {
    const S = cs(state), e = S.eco;
    parts.push(`=== now ===\n${moment(state, journal?.actions.length ?? 0)}\n  ${herLine(state)}`);
    parts.push(`=== contract ===\n${HEROINES.map((id) => `${t(`name.${id}`)} (доступ ${S.contract.access[id]}, ночей ${S.contract.nights[id]}): ${S.contract.clauses.filter((c) => c.her === id).map((c) => c.id + (c.until ? `(до д${Math.floor(c.until / 1440) + 1})` : "")).join(", ")}`).join("\n")}\nвычеркнуто ${S.contract.struck.length}, приписок ${S.contract.notes.length}, наград ${S.contract.rewards}`);
    parts.push(`=== household ===\nтитул ${e.title}, престиж ${e.prestige}, забегов ${e.runs}, заработано ${e.earned}, зерно ${Math.floor(e.grain)}, товар ${Math.floor(e.goods)}, травы ${Math.floor(e.herbs)}, люди ${e.pop} ${JSON.stringify(e.jobs)}, постройки ${JSON.stringify(e.b)}, участки ${JSON.stringify(e.hold)}, покои ${e.chambers.join(",") || "-"}`);
    // castle-128 (Alexey 10.12: "how many scenes I reach, by builds"): everything counted so far, and what of it fell in this build (from the snapshot taken when the build first loaded this game)
    { const all = { ...(S.seen ?? {}), ...Object.fromEntries(Object.entries(S.seenEv).map(([n, c]) => [`ev:${n}`, c])) };
      const baseKey = `castle_seen_base_${BUILD}_${journal?.base.seed ?? 0}`, base = stored<Record<string, number> | null>(baseKey, null) ?? (keep(baseKey, all), all);
      const delta = Object.fromEntries(Object.entries(all).map(([k, v]) => [k, v - (base[k] ?? 0)]).filter(([, v]) => (v as number) > 0));
      parts.push(`=== coverage ===\n${JSON.stringify({ build: BUILD, day: state.time.day, all, thisBuild: delta })}`); }
    parts.push(`=== settings ===\n${JSON.stringify(S.settings)}${S.flags.cheated ? " | ЧИТЫ ИСПОЛЬЗОВАЛИСЬ" : ""}`);
    parts.push(`=== chronicle (последние 80) ===\n${state.log.slice(-80).map((l) => `д${l.day} ${clock(l.minute)} ${t(l.key, l.params)}`).join("\n")}`);
  }
  if (journal) parts.push(`${MARK}\n${JSON.stringify(journal)}`);
  return parts.join("\n\n") + "\n";
}
const downloadReport = (text: string) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" })); a.download = `castle-notes-${BUILD}.txt`; a.click(); };

/** If the game itself falls over, the screen is not left blank: what happened, and the report with the notes and the moves. */
class Crash extends Component<{ children: ReactNode }, { error: Error | null }> {
  override state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  override componentDidCatch(error: Error) { noteError(`crash: ${error.stack ?? error.message}`); }
  override render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="startscreen">
        <h1>Игра упала</h1>
        <p>{String(this.state.error.message)}</p>
        <p>Сохрани отчёт и пришли его: в нём заметки, ошибка и все ходы - по ним падение можно повторить. Потом перезагрузи страницу: автосохранение на месте.</p>
        <button className="primary" onClick={() => downloadReport(reportText(null, stored<string[]>(NOTES, []), stored<Journal | null>(JOURNAL, null)))}>Сохранить отчёт</button>
        <button onClick={() => { localStorage.removeItem(SAVE); location.reload(); }}>Начать новую игру</button>
      </div>
    );
  }
}
const clock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const label = (a: Action) => {
  const d = engine.actionDef(a.type)!;
  const got = d.describe?.(a);
  return got ? t(got.key, got.params) : t(d.labelKey);
};

const RED_NAMES: Record<string, string> = { ass: "его зад", pain: "шлепки", bondage: "связывание", denial: "воздержание и пояс", humiliation: "унизительные разговоры (жёсткие прозвища и тон), колени, \"без отказа\"", feet: "ноги и поклонение", facesit: "сесть на лицо" };
const newGame = (setup: Record<string, string>) => {
  const seed = (Date.now() % 100000) + 1;
  keep(JOURNAL, { build: BUILD, base: { seed, setup }, actions: [] } satisfies Journal);
  keep(NOTES, []);
  return engine.init(seed, setup);
};
function start(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE);
    if (raw) return loadGame(raw, [castleMod]).state;
  } catch {
    /* a broken or old save: start anew */
  }
  return null;
}

/** N-1: the new game screen - the name, the red lines, the contract he starts with. Everything can be changed later in the menu. */
function Start({ go }: { go: (s: GameState) => void }) {
  const [name, setName] = useState("");
  const [red, setRed] = useState<string[]>([]);
  const [start, setStart] = useState("fresh");
  return (
    <div className="startscreen">
      <h1>Замок</h1>
      <p className="dim">18+. Все персонажи взрослые.</p>
      <p>{t("ui.name.ask")} <input value={name} onChange={(e) => setName(e.target.value)} placeholder="лорд" maxLength={24} /></p>
      <div className="redlines">
        <b>Чего в игре не будет</b> <small>(можно поменять в меню)</small>
        {Object.keys(RED_BLOCKS).map((b) => <label key={b}><input type="checkbox" checked={red.includes(b)} onChange={() => setRed(red.includes(b) ? red.filter((x) => x !== b) : [...red, b])} /> {RED_NAMES[b] ?? b}</label>)}
      </div>
      <p>{t("ui.start.body")} {["fresh", "pent", "trained"].map((k) => <button key={k} className={`mini${start === k ? " on" : ""}`} onClick={() => setStart(k)}>{t(`ui.start.${k}`)}</button>)}</p>
      <p>{t("ui.start")}</p>
      {["clean", "living", "heel"].map((p) => <button key={p} className="primary" onClick={() => go(newGame({ contract: p, name, red: red.join(","), start }))}>{t(`ui.start.${p}`)}</button>)}
    </div>
  );
}

/** W-7 and around: his potions, spells, gifts and earned scenes, kept out of the main list of actions. */
function Bag({ state, actions, act, close }: { state: GameState; actions: Action[]; act: (a: Action) => void; close: () => void }) {
  const S = cs(state);
  const group = (type: string) => actions.filter((a) => a.type === type);
  const row = (title: string, list: Action[], empty: string) => <><h2>{title}</h2>{list.length ? list.map((a, i) => <button key={i} className="mini wide" onClick={() => { act(a); close(); }}>{label(a)}</button>) : <p className="dim"><small>{empty}</small></p>}</>;
  return (
    <div className="overlay" onClick={close}>
      <div className="ledger narrow" onClick={(e) => e.stopPropagation()}>
        <button className="closeb" onClick={close}>{t("ui.close")}</button>
        <h1>{t("ui.bag")}</h1>
        <p>{t("ui.mana")}: {S.hero.mana}/10 - {t("ui.eco.herbs")}: {Math.floor(S.eco.herbs)} - {t("ui.essence")}: {S.eco.essence} - склянки: {Object.entries(S.stash).filter(([, n]) => n > 0).map(([id, n]) => `${t(`potion.${id}`)} x${n}`).join(", ") || "нет"}</p>
        <p>{t("ui.comp")}: {Object.entries(S.eco.comp ?? {}).filter(([, n]) => n > 0).map(([c, n]) => `${t(`comp.${c}`)} x${n}`).join(", ") || t("ui.comp.none")}{S.flags.herbalistDay === Math.floor(S.now / 1440) ? ` ${t("ui.herbalist")}` : ""}</p>
        <p className="dim"><small>Рецепты: зелья первого уровня - только травы; второго - травы и один компонент; третьего - ещё и эссенция Веды. Огнецвет - жар и страсть, лунник - холод и покой, кровяной корень - тело, серебряный мох - чуткость и растяжение, сонная трава - сон и правда.</small></p>
        {row("Выпить или дать", group("castle/drink"), "Склянок нет. Варить можно в лекарской Веды или в лаборатории.")}
        {row("Сварить", group("castle/brew"), "Варят в лекарской Веды или в лаборатории. Не хватает трав или компонента - зелья нет в списке. Продать склянки можно на рынке в деревне.")}
        {row("Заклинания", group("castle/cast"), "Не хватает маны.")}
        {row("Подарки", group("castle/gift"), "Подарки продают в деревне, 30 монет.")}
        {row("Сцена по твоему выбору", group("castle/reward"), S.contract.rewards ? "Она должна быть рядом и свободна." : "Даётся за выдержанный срок пункта.")}
      </div>
    </div>
  );
}

/** 05.12 (Alexey: "herbs - nothing is clear; one window like the household, only from that room"): the apothecary - what herbs are for, what each potion needs, brewing and selling. Opens in Veda's infirmary and the laboratory. */
function Apothecary({ state, actions, act, close }: { state: GameState; actions: Action[]; act: (a: Action) => void; close: () => void }) {
  const S = cs(state), lvl = potionLevel(S), comp = S.eco.comp ?? {};
  const brew = (id: string) => actions.find((a) => a.type === "castle/brew" && a.payload!.id === id);
  return (
    <div className="overlay" onClick={close}>
      <div className="ledger" onClick={(e) => e.stopPropagation()}>
        <button className="closeb" onClick={close}>{t("ui.close")}</button>
        <h1>{t("ui.apo")} <small>{t("ui.apo.level", { n: lvl })}</small></h1>
        <div className="res">
          <span>{t("ui.eco.herbs")}: <b>{Math.floor(S.eco.herbs)}</b></span>
          {Object.keys(comp).length ? Object.entries(comp).map(([c, n]) => <span key={c}>{t(`comp.${c}`)}: <b>{n}</b></span>) : <span className="dim">{t("ui.comp.none")}</span>}
          <span>{t("ui.essence")}: <b>{S.eco.essence}</b></span>
          <span>{t("ui.apo.stash")}: <b>{Object.values(S.stash).reduce((a, n) => a + n, 0)}</b></span>
        </div>
        <details className="howto dark" open={!S.flags.stat_brews}><summary>{t("ui.apo.how")}</summary>{[1, 2, 3, 4, 5].map((n) => <p key={n}>{t(`ui.apo.how.${n}`)}</p>)}</details>
        <div className="cols">
          {[1, 2, 3].map((L) => (
            <div key={L}>
              <h2>{t("ui.apo.tier", { n: L })} {L > lvl && <small>{t(`ui.apo.locked.${L}`)}</small>}</h2>
              {POTIONS.filter((x) => x.level === L).map((x) => {
                const r = recipe(x.id), a = brew(x.id);
                return (
                  <p key={x.id} className={L > lvl ? "dim" : ""}>
                    <b>{t(`potion.${x.id}`)}</b>{x.her ? <small> ({t("ui.apo.forher")})</small> : null} {a && <button className="mini" onClick={() => act(a)}>{t("ui.apo.brew")}</button>}
                    <br /><small>{t(`potion.${x.id}.drunk`, { name: "ui.she" })}</small>
                    <br /><small className="dim">{t("ui.apo.needs", { herbs: r.herbs })}{r.comp ? `, ${t(`comp.${r.comp}`)}` : ""}{r.essence ? `, ${t("ui.essence").toLowerCase()}` : ""}{S.stash[x.id] ? ` - ${t("ui.apo.have", { n: S.stash[x.id]! })}` : ""}</small>
                  </p>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** K-0, K-9: the contract as the document they wrote themselves; its history lives in the margins. Power is seen through these pages (S-14). */
function Contract({ state, actions, act, numbers, close }: { state: GameState; actions: Action[]; act: (a: Action) => void; numbers: boolean; close: () => void }) {
  const S = cs(state), C = S.contract, C0 = S.calendar.nights;
  const day = (m: number) => Math.floor(m / 1440) + 1;
  const strike = (her: string, id: string) => actions.find((a) => a.type === "castle/strike" && a.payload!.her === her && a.payload!.clause === id);
  const line = (c: (typeof C.clauses)[number], i: number) => {
    const a = strike(c.her, c.id);
    return (
      <li key={`${c.her}-${c.id}-${i}`} className={c.mode}>
        {t(`clause.${c.id}.text`, { name: `name.${c.her}` })}{c.until ? <small> ({t("ui.until", { day: day(c.until) })})</small> : null}
        {a && <button className="mini" onClick={() => act(a)} title={label(a)}>{t("ui.contract.strike", { n: Math.max(4, clauseDef(c.id).w * 4) })}</button>}
      </li>
    );
  };
  const acts = C.clauses.filter((c) => clauseDef(c.id).kind === "act"), rules = C.clauses.filter((c) => clauseDef(c.id).kind === "rule");
  const asks = actions.filter((a) => a.type === "castle/ask" || a.type === "castle/night"), breather = actions.find((a) => a.type === "castle/breather");
  return (
    <div className="overlay" onClick={close}>
      <div className="parchment" onClick={(e) => e.stopPropagation()}>
        <button className="closeb" onClick={close}>{t("ui.close")}</button>
        <div className="doc">
          <h1>{t("ui.contract.title")}</h1>
          <details className="howto"><summary>{t("ui.contract.how")}</summary>{[1, 2, 3, 4, 5, 6].map((n) => <p key={n}>{t(`ui.contract.how.${n}`)}</p>)}</details>
          <h2>{t("ui.contract.nights")}</h2>
          <ul>{HEROINES.map((h) => <li key={h}>{C.nights[h] ? t("nights.n", { name: `name.${h}`, n: C.nights[h] }) : t("nights.0", { name: `name.${h}` })}</li>)}</ul>
          <p className="dim">{t("ui.week")}: {C0.map((h, i) => <span key={i} className={i === Math.floor(S.now / 1440) % 7 ? "today" : ""}>{h ? t(`name.${h}`) : "-"}{i < 6 ? " · " : ""}</span>)}</p>
          <h2>{t("ui.contract.access")}</h2>
          <ul>{HEROINES.map((h) => <li key={h}>{t(`access.${C.access[h]}`, { name: `name.${h}` })}</li>)}</ul>
          <h2>{t("ui.contract.acts")}</h2>
          <p className="dim">{t("ui.contract.basic")}</p>
          {HEROINES.map((h) => (
            <div key={h} className="her">
              <h3>{t(`name.${h}`)} <small>{t(`favor.${favorWord(S.her[h].favor)}`)}{numbers ? ` - ${t("ui.favor")} ${S.her[h].favor}, ${t("ui.power")} ${S.her[h].power}` : ""}</small></h3>
              <ul>
                {acts.filter((c) => c.her === h).map(line)}
                {(C.refuse ?? []).filter((r) => r.her === h).map((r) => <li key={"r" + r.id} className="dim">{t("ui.contract.refuse", { clause: `clause.${r.id}` })}</li>)}
                {C.struck.filter((x) => x.her === h).map((x, i) => <li key={`s${i}`} className="struck">{t(`clause.${x.id}.text`, { name: `name.${h}` })}</li>)}
              </ul>
            </div>
          ))}
          <h2>{t("ui.contract.rules")}</h2>
          {rules.length ? <ul>{rules.map(line)}</ul> : <p className="dim">{t("ui.contract.none")}</p>}
          {C.breatherUntil > S.now && <p className="dim">{t("ui.breather", { time: `д${day(C.breatherUntil)} ${clock(C.breatherUntil % 1440)}` })}</p>}
          {C.rewards > 0 && <p className="dim">{t("ui.rewards", { n: C.rewards })}</p>}
        </div>
        <div className="margin">
          <h2>{t("ui.contract.margin")}</h2>
          {[...C.notes].reverse().map((n, i) => <p key={i}><small>д{day(n.at)}</small> {t(n.key, n.params)}</p>)}
          {(asks.length > 0 || breather) && <h2>{t("ui.contract.ways")}</h2>}
          {breather && <button onClick={() => act(breather)}>{label(breather)}</button>}
          {asks.filter((a) => a.type !== "castle/ask").map((a, i) => <button key={i} className="mini wide" onClick={() => act(a)}>{label(a)}</button>)}
          {asks.some((a) => a.type === "castle/ask") && <p><small>{t("ui.contract.ask")}</small></p>}
          {HEROINES.map((h) => { const mine = asks.filter((a) => a.type === "castle/ask" && a.payload!.her === h); return mine.length ? <details key={h} className="askbox"><summary>{t(`name.${h}`)} ({mine.length})</summary>{mine.map((a, i) => <button key={i} className="mini wide" onClick={() => act(a)}>{t(`clause.${a.payload!.clause}`)}{(clauseDef(a.payload!.clause as string).w < 0 ? 30 : 0) ? ` - ${t("ui.contract.cost", { cost: (clauseDef(a.payload!.clause as string).w < 0 ? 30 : 0) })}` : ""}</button>)}</details> : null; })}
        </div>
      </div>
    </div>
  );
}

const CELL = 34;
type Rect = [number, number, number, number];
/** Where two rooms meet: the middle of their shared wall and whether it runs across (horizontal) or not; null when they do not touch. */
function doorAt(a: Rect, b: Rect): { x: number; y: number; across: boolean } | null {
  const [ax, ay, aw, ah] = a, [bx, by, bw, bh] = b;
  const ox = [Math.max(ax, bx), Math.min(ax + aw, bx + bw)], oy = [Math.max(ay, by), Math.min(ay + ah, by + bh)];
  if ((ay + ah === by || by + bh === ay) && ox[1]! - ox[0]! > 0) return { x: (ox[0]! + ox[1]!) / 2, y: ay + ah === by ? by : ay, across: true };
  if ((ax + aw === bx || bx + bw === ax) && oy[1]! - oy[0]! > 0) return { x: ax + aw === bx ? bx : ax, y: (oy[0]! + oy[1]!) / 2, across: false };
  return null;
}
const centre = (r: Rect) => [(r[0] + r[2] / 2) * CELL, (r[1] + r[3] / 2) * CELL] as const;

/** R-1: the plan of the castle. Doors between rooms that connect; a road or a path where they do not touch; secret passages dashed once built. Only the rooms next door can be clicked (Alexey 05.12). */
function CastleMap({ state, go }: { state: GameState; go: (room: string) => void }) {
  const S = cs(state), ch = S.eco.chambers, at = state.where[HERO]!;
  const who = (room: string) => [HERO, ...HEROINES].filter((id) => state.where[id] === room);
  const open = ROOMS.filter((r) => roomOpen(ch, r.id));
  const near = new Set(neighbours(ch, at).map((n) => n.to));
  const pairs: [typeof ROOMS[number], typeof ROOMS[number]][] = [];
  for (const a of open) for (const id of a.links) { const b = open.find((x) => x.id === id); if (b && a.id < b.id && !pairs.some(([p, q]) => p.id === a.id && q.id === b.id)) pairs.push([a, b]); }
  return (
    <svg className="map" viewBox={`-4 -4 ${16 * CELL + 8} ${10 * CELL + 8}`}>
      {open.map((r) => {
        const [x, y, w, h] = r.rect;
        const here = at === r.id;
        const cls = `room ${r.cls}${here ? " here" : near.has(r.id) ? " near" : " far"}`;
        return (
          <g key={r.id} className={cls} onClick={() => !here && go(r.id)}>
            <rect x={x * CELL} y={y * CELL} width={w * CELL} height={h * CELL} rx={3} />
            {w === 1 ? <text x={x * CELL + 12} y={y * CELL + 6} className="rname" transform={`rotate(90 ${x * CELL + 12} ${y * CELL + 6})`}>{t(`room.${r.id}`)}</text> : <text x={x * CELL + 5} y={y * CELL + 13} className="rname">{t(`room.${r.id}`)}</text>}
            {ROOMS[S.flags.cat ?? -1]?.id === r.id && <text x={(x + w) * CELL - 6} y={y * CELL + 13} textAnchor="end" className="cat">🐈</text>}
            {who(r.id).map((id, i) => (
              <g key={id} transform={`translate(${x * CELL + 14 + (i % 4) * 22}, ${y * CELL + 30 + Math.floor(i / 4) * 22})`}>
                <circle r={9} className={`dot ${id}`} />
                <text textAnchor="middle" y={4} className="dotname">{id === HERO ? "Я" : t(`name.${id}`)[0]}</text>
              </g>
            ))}
          </g>
        );
      })}
      {pairs.map(([a, b]) => {
        const d = doorAt(a.rect, b.rect);
        if (d) return d.across ? <rect key={a.id + b.id} className="door" x={d.x * CELL - 7} y={d.y * CELL - 2.5} width={14} height={5} /> : <rect key={a.id + b.id} className="door" x={d.x * CELL - 2.5} y={d.y * CELL - 7} width={5} height={14} />;
        const [x1, y1] = centre(a.rect), [x2, y2] = centre(b.rect);
        return <line key={a.id + b.id} className="path" x1={x1} y1={y1} x2={x2} y2={y2} />;
      })}
      {ch.includes("passages") && open.flatMap((r) => SECRET.filter((q) => q.includes(r.id)).map((q) => (q[0] === r.id ? q[1] : q[0])).filter((to) => roomOpen(ch, to)).map((to, k) => (
        <text key={`s${r.id}${to}`} className="secret" x={(r.rect[0] + r.rect[2]) * CELL - 4} y={(r.rect[1] + r.rect[3]) * CELL - 5 - k * 11} textAnchor="end">{"\u2726 " + t(`room.${to}`)}</text>
      )))}
    </svg>
  );
}

/** Which frames of a key the pack has: `<key>.png`, `<key>~2..6.png`, `<key>~cum.png`, `<key>~cum2.png` (after he came), `<key>~hot.png`, `<key>~hot2.png` (he is close, 80+). Probed once per key in the background. */
const FRAMES = new Map<string, { main: string[]; cum: string[]; hot: string[] } | null>();
/** 09.12 night: a frame missing in `pack` is looked for in `pack_new` (the new scenes waiting for Alexey's move into the pack): the src of each found frame. */
const SRC = new Map<string, string>();
const DIRS = ["pack", "pack_new"];
const probing = new Set<string>();
function probeKey(key: string, done: () => void): void {
  if (FRAMES.has(key) || probing.has(key)) return;
  probing.add(key);
  const names = [key, ...[2, 3, 4, 5, 6].map((n) => `${key}~${n}`), `${key}~cum`, `${key}~cum2`, `${key}~hot`, `${key}~hot2`];
  const ok: Record<string, boolean> = {};
  let left = names.length;
  const tryDir = (n: string, d: number) => {
    const img = new Image();
    img.onload = () => ((ok[n] = true), SRC.set(n, `${DIRS[d]}/${n}.png`), --left || fin());
    img.onerror = () => (d + 1 < DIRS.length ? tryDir(n, d + 1) : ((ok[n] = false), --left || fin()));
    img.src = `${DIRS[d]}/${n}.png`;
  };
  for (const n of names) tryDir(n, 0);
  function fin() {
    const main = names.slice(0, 6).filter((n) => ok[n]), cum = names.slice(6, 8).filter((n) => ok[n]), hot = names.slice(8).filter((n) => ok[n]);
    FRAMES.set(key, main.length || cum.length || hot.length ? { main, cum, hot } : null);
    probing.delete(key);
    done();
  }
}

/** A picture from the pack folder next to the game, for the first key that has frames; otherwise nothing (the coloured card shows through). B-7: in a long scene the frame changes with `tick`; after he came the finish frames go first. */
/** 07.12 (#82 "zoom on the pictures"): a picture opens full screen by the corner button or a double click; any click closes it. */
function ZoomImg({ src, file, onBad, onNext, count }: { src: string; file?: string; onBad?: () => void; onNext?: () => void; count?: string }) {
  const [big, setBig] = useState(false);
  return (
    <>
      <img className="packpic" src={src} alt="" title={file} onDoubleClick={(e) => (e.stopPropagation(), setBig(true))} />
      <span className="picbtns" onClick={(e) => e.stopPropagation()}>
        {onBad && <button title={`не то - больше не показывать (${file})`} onClick={onBad}>👎</button>}
        {onNext && <button title="следующая картинка" onClick={onNext}>▶{count ? <small> {count}</small> : null}</button>}
        <button className="zb" title={t("ui.zoom")} onClick={() => setBig(true)}>⤢</button>
      </span>
      {big && <div className="piczoom" onClick={(e) => (e.stopPropagation(), setBig(false))}><img src={src} alt="" /></div>}
    </>
  );
}
/** 07.12 (#65): whose line it is - her colour at the edge, as on her card. */
const whoCls = (l: { params?: Record<string, unknown> }) => { const n = l.params?.name; return typeof n === "string" && /^name\.(marta|ingrid|lissa|isolde|veda)$/.test(n) ? `who who-${n.slice(5)}` : undefined; };

function Pic({ keys, tick = 0, cum = false, hot = false, nude = false }: { keys: string[]; tick?: number; cum?: boolean; hot?: boolean; nude?: boolean }) {
  const [, bump] = useState(0);
  const [shift, setShift] = useState(0);
  const asked = keys, sig = keys.join("|");
  useEffect(() => setShift(0), [sig]); // a new moment starts from the frame the game picks
  // castle-142: once undressed, frames where she is dressed are left out - unless nothing else is left for this moment
  const dressOk = (l: string[]) => l.filter((n) => !BAD.has(n) && !(nude && clothedFrame(n)));
  // castle-145 (night audit 12.12: "undressed - and the act's only frames show her dressed"): first every key strictly by dress; the dressed frames only when no key of this moment has a fitting one
  let lax = false;
  const good = (l: string[]) => (lax ? l.filter((n) => !BAD.has(n)) : dressOk(l));
  const clean = (f: { main: string[]; cum: string[]; hot: string[] } | null | undefined) => { if (!f) return null; const g = { main: good(f.main), cum: good(f.cum), hot: good(f.hot) }; return g.main.length || g.cum.length || g.hot.length ? g : null; };
  let pool: string[] = [], lead = 0; // pool: every frame the scene could show here; the first `lead` are the ones it picks from by itself
  // a key marked "!" is a finish picture of its own (cum_cup, flood_mouth, night_sleep_cleanup): when it has frames, they are shown as they are
  const pin = keys[0]?.startsWith("!") ? keys[0].slice(1) : undefined;
  if (pin) { probeKey(pin, () => bump((x) => x + 1)); if (!FRAMES.has(pin)) return null; const pf = clean(FRAMES.get(pin)); if (pf) { const l = cum && pf.cum.length ? pf.cum : pf.main.length ? pf.main : pf.hot.length ? pf.hot : pf.cum; /* castle-156 (audit CUM_BEFORE): a pinned opening picture (corridor_pin) shows its finish frames only after he came */ pool = [...l]; lead = l.length; } keys = keys.slice(1); }
  for (const k of keys) probeKey(k, () => bump((x) => x + 1));
  if (!pool.length && keys.some((k) => !FRAMES.has(k))) { for (const k of keys) { if (!FRAMES.has(k)) return null; if (clean(FRAMES.get(k))) break; } } // still probing a more specific key
  // castle-140 (playtest 128 #2 "it says oil massage, the frame shows him coming"): a key that has only finish frames is not shown before he comes
  const pick = () => keys.map((k) => ({ k, f: clean(FRAMES.get(k)) })).filter((x): x is { k: string; f: NonNullable<ReturnType<typeof clean>> } => !!x.f && (cum || x.f.main.length > 0 || x.f.hot.length > 0));
  let fk = pick();
  if (nude && !fk.some((x) => !/_(nude|work)$/.test(x.k))) (lax = true), (fk = pick()); // castle-145: her act dressed beats a standing portrait
  if (cum && nude && !lax && !fk.some((x) => x.f.cum.length) && keys.some((k) => FRAMES.get(k)?.cum.length)) (lax = true), (fk = pick()); // castle-156 (audit: Veda's toy - he came, and no naked finish frame): a dressed finish beats no finish
  const found = fk.map((x) => x.f);
  // castle-145 (night audit: "her fist, the peak frame shows her plain handjob"): the peak frames only of this same act (with or without "_n"), never of the next key in line
  const act0 = fk[0] ? fk[0].k.replace(/_(n|gift)$/, "") : "";
  if (!pool.length) {
    if (!found.length) return null;
    // 09.12 night: after he came (or near the peak) the first key that has finish (peak) frames wins - a variant without its own ~cum gives way to the act's frame
    const f = (cum && found.find((x) => x.cum.length)) || (hot && fk.find((x) => x.f.hot.length && x.k.replace(/_(n|gift)$/, "") === act0)?.f) || found[0]!;
    const list = cum && f.cum.length ? f.cum : hot && f.hot.length ? f.hot : f.main.length ? f.main : f.hot.length ? f.hot : f.cum;
    pool = [...list]; lead = list.length;
  }
  // "next" walks on through the other frames of the same moment: the rest of this key, then the frames of the more general keys behind it
  for (const f of found) for (const n of [...f.main, ...(cum ? f.cum : []), ...(hot ? f.hot : [])]) if (!pool.includes(n)) pool.push(n);
  const i = shift ? ((tick % lead) + shift) % pool.length : tick % lead;
  const name = pool[i]!;
  const bad = () => { dislikePic(name, asked); bump((x) => x + 1); };
  return <ZoomImg key={name} src={SRC.get(name) ?? `pack/${name}.png`} file={name} onBad={bad} onNext={pool.length > 1 ? () => setShift((x) => x + 1) : undefined} count={pool.length > 1 ? `${i + 1}/${pool.length}` : undefined} />;
}

const isPrimary = (a: Action) => ["castle/ok", "castle/answer", "castle/offer", "castle/council", "castle/walkin", "castle/bound", "castle/case", "castle/game", "castle/continue"].includes(a.type) && !(a.type === "castle/continue" && a.payload!.how === "drop") || (a.type === "castle/solo" && a.payload!.do === "cum") || (a.type === "castle/scene" && ["go", "done"].includes(a.payload!.do as string));
/** castle-123 (Alexey 09.12: "like Google Calendar, in our style"): Marta's diary as a week - days across, hours down, the nights and councils as blocks. */
const CAL_FROM = 6, CAL_TO = 24, CAL_H = 28;
function WeekCal({ state }: { state: GameState }) {
  const S = cs(state), week = diaryWeek(S), now = S.now % 1440;
  const top = (m: number) => ((Math.max(m, CAL_FROM * 60) - CAL_FROM * 60) / 60) * CAL_H;
  return (
    <div className="wcal">
      <div className="wcal-head"><div className="wcal-gut" />{week.map((d) => <div key={d.day} className={`wcal-day${d.today ? " today" : ""}`}><small>{d.today ? "сегодня" : d.day === week[0]!.day + 1 ? "завтра" : ""}</small><b>{d.day}</b><small>день</small></div>)}</div>
      <div className="wcal-all"><div className="wcal-gut"><small>весь день</small></div>{week.map((d) => <div key={d.day} className="wcal-col">{d.events.filter((e) => e.allDay).map((e, i) => <div key={i} className={`wcal-chip k-${e.kind}${e.who ? ` w-${e.who}` : ""}`}>{e.title}</div>)}</div>)}</div>
      <div className="wcal-body" style={{ height: (CAL_TO - CAL_FROM) * CAL_H }}>
        <div className="wcal-gut">{Array.from({ length: CAL_TO - CAL_FROM }, (_, i) => <span key={i} style={{ top: i * CAL_H }}>{String(CAL_FROM + i).padStart(2, "0")}:00</span>)}</div>
        {week.map((d) => (
          <div key={d.day} className={`wcal-col${d.today ? " today" : ""}`}>
            {Array.from({ length: CAL_TO - CAL_FROM }, (_, i) => <i key={i} style={{ top: i * CAL_H }} />)}
            {d.events.filter((e) => !e.allDay && e.to > CAL_FROM * 60).map((e, i) => <div key={i} className={`wcal-ev k-${e.kind}${e.who ? ` w-${e.who}` : ""}`} style={{ top: top(e.from), height: Math.max(CAL_H, top(e.to) - top(e.from)) - 2 }}><b>{e.title}</b><small>{clock(e.from)}-{clock(e.to % 1440)}</small></div>)}
            {d.today && now >= CAL_FROM * 60 && <div className="wcal-now" style={{ top: top(now) }} />}
          </div>
        ))}
      </div>
    </div>
  );
}

/** 05.12 (Alexey: "like Wayward's debug - what it moved"): every number that changed with the last action, hero and heroines. */
// ---- 06.12 (Alexey: "as in those games, I want to see in debug what changed for her this tick and from which actions"): the engine tracer
// snapshots the numbers before every action / event / labelled handler and books the change to it (nested calls are subtracted, so each change counts once).
const TRACKED = ["desire", "mood", "favor", "power", "grip"] as const;
const STAT_RU: Record<string, string> = { desire: "жел", mood: "настр", favor: "благ", power: "власть", grip: "хватка", arousal: "возб", stretch: "растяж" };
const SRC_RU: Record<string, string> = {
  action: "твой ход", "castle:hour": "час", "castle:hour|drift": "час: её день", "castle:hour|patience": "ждала у двери", "castle:hour|life": "мелочи дня", "castle:hour|castle": "замок",
  "castle:hour|notes": "записка", "castle:hour|roam": "встреча", "castle:hour|body": "твоё тело", "castle:hour|guests": "гости", "castle:hour|veda_check": "осмотр Веды",
  "castle:hour|night": "вечерний визит", "castle:hour|weather": "погода", "castle:hour|requests": "просьба", "castle:hour|effects": "зелья и чары", "castle:hour|mercy": "милость",
  "castle:hour|side": "между собой", "castle:hour|eco": "хозяйство", "castle:due:approach": "пришла к тебе", "castle:due:back": "вернулась", "castle:due:clause:end": "пункт кончился",
  "castle:due:council": "совет", "castle:due:council:late": "совет", "castle:due:feast": "пир", "castle:due:side:end": "её дела", "castle:due:term:end": "срок контракта",
  "castle:due:unbind": "развязали", "castle:due:built": "постройка", "castle:eco:tick": "хозяйство", "castle:midnight": "полночь",
};
type Causes = Record<string, Record<string, Record<string, number>>>; // who -> stat -> source -> delta
const snapNums = (st: GameState): Record<string, number> => {
  const S = cs(st), out: Record<string, number> = { "hero.arousal": S.hero.arousal, "hero.stretch": S.hero.stretch };
  for (const h of HEROINES) for (const k of TRACKED) out[`${h}.${k}`] = S.her[h][k];
  return out;
};
let causes: Causes = {};
const frames: { src: string; snap: Record<string, number>; child: Record<string, number> }[] = [];
engine.setTracer({
  before(ctx, src) { frames.push({ src, snap: snapNums(ctx.state), child: {} }); },
  after(ctx, src) {
    const f = frames.pop();
    if (!f || f.src !== src) return;
    const now = snapNums(ctx.state), parent = frames[frames.length - 1];
    for (const key in now) {
      const total = now[key]! - f.snap[key]!, own = total - (f.child[key] ?? 0);
      if (parent) parent.child[key] = (parent.child[key] ?? 0) + total;
      if (Math.abs(own) < 0.05) continue;
      const [who, stat] = key.split(".") as [string, string];
      ((causes[who] ??= {})[stat] ??= {})[src] = (causes[who][stat][src] ?? 0) + own;
    }
  },
});
const r1 = (v: number) => { const x = Math.round(v * 10) / 10; return `${x > 0 ? "+" : ""}${x}`; };
function causeLines(c: Causes, actLabel: string): string[] {
  const out: string[] = [];
  for (const who of ["hero", ...HEROINES]) {
    const stats = c[who];
    if (!stats) continue;
    const parts: string[] = [];
    for (const [stat, srcs] of Object.entries(stats)) {
      const sum = Object.values(srcs).reduce((a, b) => a + b, 0);
      const list = Object.entries(srcs).filter(([, v]) => Math.abs(v) >= 0.1).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
        .map(([s, v]) => `${s === "action" ? actLabel : SRC_RU[s] ?? s} ${r1(v)}`);
      if (list.length) parts.push(`${STAT_RU[stat] ?? stat} ${r1(sum)} (${list.join(", ")})`);
    }
    if (parts.length) out.push(`${who === "hero" ? "Ты" : t(`name.${who}`)}: ${parts.join("; ")}`);
  }
  return out;
}

/** 07.12 (#86 "a hover on a potion or spell should say what it does"): the description of a lasting effect. */
function fxDesc(id: string): string {
  const base = /^([a-z_]+?)_(marta|ingrid|lissa|isolde|veda)$/.exec(id)?.[1] ?? id;
  for (const k of [`fxdesc.${id}`, `fxdesc.${base}`, `potion.${base}.drunk`, `spell.${base}.cast`]) if (k in castleRu && !castleRu[k]!.includes("{")) return t(k);
  return "";
}

/** 06.12: the name of a lasting effect - own fx.* names first; potions and spells by their names; "<id>_<her>" for what was given to her. Never a log line. */
function fxName(id: string): string {
  const m = /^([a-z_]+?)_(marta|ingrid|lissa|isolde|veda)$/.exec(id);
  if (m) return `fx.${m[1]}` in castleRu ? t(`fx.${m[1]}`, { name: `name.${m[2]}` }) : `${t(`potion.${m[1]}`)} (${t(`name.${m[2]}`)})`;
  if (`fx.${id}` in castleRu) return t(`fx.${id}`);
  if (`potion.${id}` in castleRu) return t(`potion.${id}`);
  if (`spell.${id}` in castleRu && !t(`spell.${id}`).includes("{")) return t(`spell.${id}`);
  return id;
}

/** 06.12 (Alexey: "the block where it says he is hard, how much he takes and so on could be better"): everything about him in one place, folded by the player. */
function HimPanel({ S, sc }: { S: ReturnType<typeof cs>; sc: boolean }) {
  const [open, setOpen] = useState(() => localStorage.getItem("castle_him") !== "0");
  const h = S.hero, hard = hardness(S), cap = toyMax(S), need = 4 + h.stretch;
  const fxs = Object.entries(S.effects).filter(([, until]) => until > S.now).sort((a, b) => a[1] - b[1]);
  const left = (until: number) => { const m = until - S.now; return m >= 60 ? t("ui.him.left", { h: Math.round(m / 60) }) : t("ui.him.left.m", { m }); };
  const on = [
    ruleHolder(S, "cage") && t("ui.wear.cage", { name: `name.${keyHolder(S)}` }), ruleHolder(S, "wear_toy") && t("ui.wear.toy"),
    ruleHolder(S, "collar") && t("ui.wear.collar", { name: `name.${ruleHolder(S, "collar")}` }), (S.hero.bound || (sc && S.scene?.bound)) && t("ui.wear.bound"),
  ].filter(Boolean) as string[];
  const tags = [h.arousal >= 70 && t("ui.wear.leak"), !sc && h.arousal >= 50 && h.arousal < 70 && hard !== "caged" && t("ui.wear.bulge")].filter(Boolean) as string[];
  return (
    <details className="him" open={open} onToggle={(e) => { const o = (e.target as HTMLDetailsElement).open; if (o !== open) (setOpen(o), localStorage.setItem("castle_him", o ? "1" : "0")); }}>
      <summary>{t("ui.him")}: {t(`ui.hard.${hard}`).replace(/[()]/g, "")}{h.size !== 1 ? `, ${t(`ui.wear.size${h.size}`)}` : ""}, {t("ui.him.dry", { days: h.daysDry })}{h.stretch > 0 ? `, ${t("ui.wear.stretch", { cm: cmStr(STRETCH_CM[h.stretch]!) })}` : ""}{tags.length ? ` - ${tags.join(", ")}` : ""}</summary>
      <div className="himrows">
        <p><b>{t("ui.him.body")}:</b> {t(`ui.hard.${hard}`).replace(/[()]/g, "")}, {t("ui.arousal").toLowerCase()} {Math.round(h.arousal)}{h.size !== 1 ? `, ${t(`ui.wear.size${h.size}`)}` : ""}; {t("ui.him.dry", { days: h.daysDry })}; {t("ui.him.sens", { front: Math.round(h.sens.penis * 10) / 10, back: Math.round(h.sens.ass * 10) / 10 })}</p>
        <p title={t("ui.him.how")}><b>{t("ui.him.take")}:</b> {h.stretch > 0 ? `${STRETCH_CM[h.stretch]} см` : t("ui.him.take.none")}
          {h.stretch < STRETCH_CM.length - 1 && <> - {h.stretch >= cap ? t("ui.him.cap", { cm: cmStr(STRETCH_CM[cap]!) }) : <>{t("ui.him.next", { cm: cmStr(STRETCH_CM[h.stretch + 1]!), done: Math.floor(h.stretchWork * 2) / 2, need })} <span className="prog"><i style={{ width: `${Math.min(100, (h.stretchWork / need) * 100)}%` }} /></span></>}</>}
          {" "}<details className="how"><summary>{t("ui.him.how.q")}</summary><small>{t("ui.him.how")}</small></details></p>
        <p><b>{t("ui.him.on")}:</b> {on.length ? on.join(", ") : t("ui.him.nothing")}</p>
        {rulesView(S).map((r, i) => <p key={`r${i}`}>{i === 0 && <b>{t("ui.rules", { n: rulesView(S).length })}: </b>}{t(r.key, r.params as Record<string, string>)}</p>) /* castle-128 (#94): rules and spells in one block */}
        <p><b>{t("ui.him.fx")}:</b> {fxs.length ? fxs.map(([id, until], i) => <span key={id} className="fxtip" title={fxDesc(id)}>{i ? ", " : ""}{fxName(id)} ({left(until)})</span>) : t("ui.him.nothing")}</p>
      </div>
    </details>
  );
}

function diffOf(a: GameState, b: GameState): string[] {
  const A = cs(a), B = cs(b), out: string[] = [];
  const d = (label: string, x: number, y: number) => { const v = Math.round((y - x) * 10) / 10; if (Math.abs(v) >= 0.1) out.push(`${label} ${v > 0 ? "+" : ""}${v}`); };
  out.push(`время +${b.time.day * 1440 + b.time.minute - (a.time.day * 1440 + a.time.minute)} мин`);
  d("возб", A.hero.arousal, B.hero.arousal); d("казна", A.hero.coin, B.hero.coin); d("имя", A.hero.name, B.hero.name); d("мана", A.hero.mana, B.hero.mana); d("дней", A.hero.daysDry, B.hero.daysDry);
  d("чувств. перед", A.hero.sens.penis, B.hero.sens.penis); d("чувств. зад", A.hero.sens.ass, B.hero.sens.ass); d("растяж", A.hero.stretch, B.hero.stretch); d("травы", A.eco.herbs ?? 0, B.eco.herbs ?? 0); d("эссенция", A.eco.essence, B.eco.essence);
  for (const h of HEROINES) {
    const x = A.her[h], y = B.her[h], n = t(`name.${h}`), before = out.length;
    d(`${n}: жел`, x.desire, y.desire); d(`${n}: настр`, x.mood, y.mood); d(`${n}: благ`, x.favor, y.favor); d(`${n}: власть`, x.power, y.power); d(`${n}: хватка`, x.grip, y.grip);
    if (out.length === before && x.doing !== y.doing) out.push(`${n}: ${x.doing} -> ${y.doing}`);
  }
  if (A.contract.clauses.length !== B.contract.clauses.length) out.push(`пунктов контракта ${A.contract.clauses.length} -> ${B.contract.clauses.length}`);
  return out;
}

/** 05.12 (Alexey: arousal, erection and orgasm felt unrelated): his erection by arousal, soft after he came, locked in the cage. */
function hardness(S: ReturnType<typeof cs>): string {
  if (ruleHolder(S, "cage")) return "caged";
  if (S.scene && S.scene.soft > 0) return "soft";
  const a = S.hero.arousal;
  return a >= 85 ? "close" : a >= 50 ? "hard" : a >= 25 ? "half" : "down";
}

/** What is on her mind right now (Alexey 05.12: thoughts by state): mind.<her>.<desire word>.<n>, or mind.<her>.cross.<n> when she is in a bad mood; the variant changes every hour. */
function mind(state: GameState, id: HeroineId): string | null {
  const S = cs(state), h = S.her[id];
  if (S.scene && (S.scene.who === id || S.scene.others.includes(id))) return null; // in a scene with him her lines speak for her
  const topic = h.mood < -8 ? "cross" : h.doing === "sleep" ? "sleep" : desireWord(h.desire);
  const keys: string[] = [];
  for (let n = 1; n <= 6 && `mind.${id}.${topic}.${n}` in castleRu; n++) keys.push(`mind.${id}.${topic}.${n}`);
  return keys.length ? keys[Math.floor(S.now / 60) % keys.length]! : null;
}

function Card({ state, id, big, numbers, onClick }: { state: GameState; id: HeroineId; big?: boolean; numbers: boolean; onClick?: () => void }) {
  const h = cs(state).her[id];
  const side = cs(state).side.find((x) => x.who.includes(id)); // B-27: her own scene, shown like any other
  return (
    <div className={`card ${id}${big ? " big" : ""}${side ? " hot" : ""}`} onClick={onClick}>
      <div className="pic" ref={() => { PIC_NOW.at = moment(state, 0).replace(/, запись 0/, ""); }}><span>{t(`name.${id}`)}</span>{big && <small>{t("ui.pic")}</small>}<Pic keys={pictureKeys(state, id, (a) => SHEET_ID[a] ?? a)} {...pictureMoment(state, id)} /></div>
      <div className="meta">
        <b>{t(`name.${id}`)}</b> <i>{t(`role.${id}`)}</i>
        <div>{t(`room.${state.where[id]}`)} - {t(`doing.${h.doing}`)}, {t(`wear.${outfit(state, id)}`)}</div>
        {side && <div className="sidetext">{t(side.ev ? `ev.${side.ev}` : side.v && side.v > 1 && `side.${side.kind}.${side.v}` in castleRu ? `side.${side.kind}.${side.v}` : `side.${side.kind}`, { name: `name.${side.who[0]}`, other: `name.${side.who[1] ?? ""}` })}</div>}
        <div className="words">{t(`desire.${desireWord(h.desire)}`)}, {t(`mood.${moodWord(h.mood)}`)}{big ? `, ${t(`favor.${favorWord(h.favor)}`)}` : ""}</div>
        {big && !side && mind(state, id) && <div className="mind">{t(mind(state, id)!, { name: `name.${id}` })}</div>}
        {(numbers || (cs(state).effects[`truth_${id}`] ?? 0) > cs(state).now) && <div className="num">желание {Math.round(h.desire)} - настроение {Math.round(h.mood)} - {t("ui.power")} {h.power} - благосклонность {h.favor}</div>}
      </div>
    </div>
  );
}

/** The household: an incremental sub-game on its own screen (E-1..E-14). All of it is plain actions of the game. */
function Economy({ state, actions, act, close }: { state: GameState; actions: Action[]; act: (a: Action) => void; close: () => void }) {
  const S = cs(state), e = S.eco, v = ecoView(S);
  const find = (test: (p: Record<string, unknown>) => boolean) => actions.find((a) => a.type === "castle/eco" && test(a.payload!));
  const btn = (a: Action | undefined, text: string) => <button className="mini" disabled={!a} onClick={() => a && act(a)}>{text}</button>;
  const rate = (n: number) => `${n >= 0 ? "+" : ""}${n.toFixed(1)} ${t("ui.eco.perhour")}`;
  const titleName = t(`eco.title.${["none", "baron", "count"][e.title]}`);
  const next = TITLES[e.title];
  return (
    <div className="overlay" onClick={close}>
      <div className="ledger" onClick={(ev) => ev.stopPropagation()}>
        <button className="closeb" onClick={close}>{t("ui.close")}</button>
        <h1>{t("ui.eco")} <small>{t("ui.eco.title", { title: titleName })}</small></h1>
        <div className="res">
          <span>{t("ui.coin")}: <b>{S.hero.coin}</b> <i>{rate(v.rates.coin)}</i></span>
          <span>{t("ui.eco.grain")}: <b>{Math.floor(e.grain)}</b> / {v.caps.grain} <i>{rate(v.rates.grain)}</i></span>
          {e.title >= 1 && <span>{t("ui.eco.goods")}: <b>{Math.floor(e.goods)}</b> / {v.caps.goods} <i>{rate(v.rates.goods)}</i></span>}
          <span>{t("ui.eco.herbs")}: <b>{Math.floor(e.herbs)}</b></span>
          <span>{t("ui.essence")}: <b>{e.essence}</b></span>
          <span>{t("ui.eco.pop")}: <b>{e.pop}</b> / {v.caps.pop}, {t("ui.eco.idle")} {v.idle}</span>
          {btn(find((p) => p.do === "sell" && p.what === "grain"), t("eco.do.sell.grain"))}
          {btn(find((p) => p.do === "sell" && p.what === "goods"), t("eco.do.sell.goods"))}
        </div>
        <details className="howto dark"><summary>{t("ui.eco.how")}</summary>{[1, 2, 3, 4, 5].map((n) => <p key={n}>{t(`ui.eco.how.${n}`)}</p>)}</details>
        <div className="cols">
          <div>
            <h2>{t("ui.eco.jobs")}</h2>
            {JOBS.filter((j) => j.layer <= e.title).map((j) => (
              <p key={j.id}>{btn(find((p) => p.do === "job" && p.job === j.id && p.d === -1), "-")} <b>{e.jobs[j.id]}</b> {btn(find((p) => p.do === "job" && p.job === j.id && p.d === 1), "+")} {t(`eco.job.${j.id}`)}</p>
            ))}
            <h2>{t("ui.eco.build")} <small>{t("ui.eco.levels", { n: v.levels, max: v.caps.levels })}</small></h2>
            {e.queue && <p className="dim">{t("ui.eco.building", { what: `eco.b.${e.queue.id}`, time: `д${Math.floor(e.queue.until / 1440) + 1} ${clock(e.queue.until % 1440)}` })}</p>}
            {BUILDINGS.filter((b) => b.layer <= e.title).map((b) => (
              <p key={b.id}><b>{t(`eco.b.${b.id}`)}</b> {t("ui.eco.level", { n: e.b[b.id] ?? 0 })}/{b.max} {btn(find((p) => p.do === "build" && p.id === b.id), t("eco.do.build", { cost: b.cost }))}<br /><small>{t(`eco.b.${b.id}.d`)}</small></p>
            ))}
          </div>
          <div>
            <h2>{t("ui.eco.hold")}</h2>
            {HEROINES.map((h) => (
              <p key={h}><b>{t(`eco.hold.${h}`)}</b> {t("ui.eco.level", { n: e.hold[h] })}/5 {btn(find((p) => p.do === "invest" && p.her === h), t("eco.do.invest", { cost: 40 * (e.hold[h] + 1) }))}<br /><small>{t(`eco.hold.${h}.d`)} - {t(`favor.${favorWord(S.her[h].favor)}`)}</small></p>
            ))}
            <h2>{t("ui.eco.chambers")}</h2>
            {CHAMBERS.map((c) => (
              <p key={c.id}><b>{t(`eco.chamber.${c.id}`)}</b> {e.chambers.includes(c.id) ? <i>{t("ui.eco.built")}</i> : <>{btn(find((p) => p.do === "chamber" && p.id === c.id), t("eco.do.chamber"))} <small>{c.goods ? t("ui.eco.need2", { coin: c.coin, goods: c.goods }) : t("ui.eco.need", { coin: c.coin })}</small></>}<br /><small>{t(`eco.chamber.${c.id}.d`)}</small></p>
            ))}
          </div>
          <div>
            <h2>{t("ui.eco.prestige")}</h2>
            <p>{t("ui.eco.have", { n: e.prestige, gain: v.gain })}</p>
            {next && <p>{t("ui.eco.next", { title: `eco.title.${next.id}`, n: next.prestige })} {btn(find((p) => p.do === "title"), t("eco.do.title"))}</p>}
            {UPGRADES.map((u) => <p key={u.id}><b>{t(`eco.up.${u.id}`)}</b> {e.ups[u.id] ?? 0}/{u.max} {btn(find((p) => p.do === "upgrade" && p.id === u.id), `${t("eco.do.upgrade")} (${u.cost})`)}<br /><small>{t(`eco.up.${u.id}.d`)}</small></p>)}
            <p>{btn(find((p) => p.do === "reset"), t("eco.do.reset", { gain: v.gain }))}</p>
            <p className="dim"><small>{t("ui.eco.resetnote")}</small></p>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Notes and the report, settings, cheats: everything a tester needs, in one place. */
function Menu({ state, send, notes, addNote, report, undo, canUndo, close, newGame }: { state: GameState; send: (a: Action) => void; notes: string[]; addNote: () => void; report: () => string; undo: () => void; canUndo: boolean; close: () => void; newGame: () => void }) {
  const S = cs(state);
  const [copied, setCopied] = useState(false);
  const [, setBadN] = useState(0);
  const set = (key: string, value: number) => send({ type: "castle/setting", payload: { key, value } });
  const opt = (key: "pester" | "ecoSpeed" | "yuri" | "tone" | "short", values: number[], names: string[]) => values.map((v, i) => <button key={v} className={`mini${S.settings[key] === v ? " on" : ""}`} onClick={() => set(key, v)}>{names[i]}</button>);
  const RED: Record<string, string> = { ass: "его зад", pain: "шлепки", bondage: "связывание", denial: "воздержание и пояс", humiliation: "унизительные разговоры (жёсткие прозвища и тон), колени, \"без отказа\"", feet: "ноги и поклонение", facesit: "сесть на лицо" };
  const CH: Record<string, string> = { coin: "+500 монет", favor: "благосклонность +20 всем", mood: "настроение +20 всем", arousal0: "возбуждение 0", arousal80: "возбуждение 80", dry3: "+3 дня без оргазма", prestige: "+3 престижа", goods: "+50 товара", stretch: "растянутость +1", hour: "прошёл час", chambers: "все покои сразу" };
  return (
    <div className="overlay" onClick={close}>
      <div className="ledger" onClick={(e) => e.stopPropagation()}>
        <button className="closeb" onClick={close}>{t("ui.close")}</button>
        <h1>Меню <small>сборка {BUILD}</small></h1>
        <div className="cols">
          <div>
            <h2>Отчёт для разработки</h2>
            <p>Заметил баг, стало скучно или что-то понравилось - жми F2 и пиши пару слов. Заметка запомнит этот самый момент. В конце сохрани отчёт и пришли файл: в нём заметки, ошибки, состояние, хроника и все ходы.</p>
            <p><button onClick={addNote}>Заметка (F2)</button> <button className="primary" onClick={() => downloadReport(report())}>Сохранить отчёт</button> <button onClick={() => { void navigator.clipboard?.writeText(report()).then(() => setCopied(true)); }}>{copied ? "Скопировано" : "Скопировать текстом"}</button></p>
            <p><small>Картинки: 👎 на кадре - больше не показывать (попадёт в отчёт), ▶ - следующая. Скрыто кадров: {stored<BadPic[]>(BADPICS, []).length}</small> <button className="mini" onClick={() => { if (confirm("Вернуть все скрытые картинки?")) (clearBadPics(), setBadN((n) => n + 1)); }}>вернуть все</button></p>
            <p><button disabled={!canUndo} onClick={undo}>Шаг назад</button> <small>до 100 ходов (кнопка есть и вверху)</small> <button onClick={newGame}>Новая игра</button></p>
            <h2>{t("ui.rivals")}</h2>
            {Object.keys(S.rivals).length ? Object.entries(S.rivals).sort((a, b) => b[1] - a[1]).map(([k, n]) => { const [a, b] = k.split(":"); return <p key={k}><small>{t(`name.${a}`)} обошла {t(`name.${b}`)}: {n}</small></p>; }) : <p><small>{t("ui.rivals.none")}</small></p>}
            <h2>{t("ui.firsts")}</h2>
            {Object.entries(S.firsts).sort((a, b) => a[1] - b[1]).map(([id, at]) => t(`first.${id}`) && <p key={id}><small>д{Math.floor(at / 1440) + 1} {clock(at % 1440)} - {t(`first.${id}`)}</small></p>)}
            <h2>Заметки ({notes.length})</h2>
            {notes.slice(-6).reverse().map((n, i) => <p key={i}><small>{n}</small></p>)}
          </div>
          <div>
            <h2>Настройки</h2>
            <p>Как часто пристают: {opt("pester", [0.5, 1, 2], ["реже", "обычно", "чаще"])}</p>
            <p>Скорость хозяйства: {opt("ecoSpeed", [1, 2, 4], ["x1", "x2", "x4"])}</p>
            <p>Сцены между героинями: {opt("yuri", [1, 0], ["да", "нет"])}</p>
            <p>Тон: {opt("tone", [-1, 0, 1], ["мягче", "обычно", "строже"])}</p>
            <p>Тексты: {opt("short", [0, 1], ["полные", "короче"])}</p>
            <h2>Красные линии <small>выключенное не предлагают и не делают</small></h2>
            {Object.keys(RED_BLOCKS).map((b) => <p key={b}><label><input type="checkbox" checked={!S.settings.red.includes(b)} onChange={() => send({ type: "castle/setting", payload: { red: b } })} /> {RED[b] ?? b}</label></p>)}
          </div>
          <div>
            <h2>Читы <small>попадают в отчёт</small></h2>
            <p>{CHEATS.map((c) => <button key={c} className="mini" onClick={() => send({ type: "castle/cheat", payload: { do: c } })}>{CH[c] ?? c}</button>)}</p>
            <h2>Позвать прямо сейчас</h2>
            <p>{HEROINES.map((h) => <button key={h} className="mini" onClick={() => send({ type: "castle/cheat", payload: { do: "call", who: h } })}>{t(`name.${h}`)}</button>)}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function App() {
  const [state, setState] = useState<GameState | null>(start);
  return state ? <Game state={state} setState={setState} /> : <Start go={setState} />;
}

function Game({ state, setState }: { state: GameState; setState: (f: GameState | null | ((s: GameState | null) => GameState | null)) => void }) {
  ADDR = Object.fromEntries(HEROINES.map((h) => [h, addressOf(cs(state), h)]));
  TY = Object.fromEntries(HEROINES.map((h) => [h, tyOf(state, cs(state), h)]));
  const [showContract, setShowContract] = useState(false);
  const [showEco, setShowEco] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [showBag, setShowBag] = useState(false);
  const [showApo, setShowApo] = useState(false);
  const [notes, setNotes] = useState<string[]>(() => stored<string[]>(NOTES, []));
  const journal = useRef<Journal | null>(stored<Journal | null>(JOURNAL, null));
  const past = useRef<GameState[]>([]);
  useEffect(() => { const k = `castle_seen_base_${BUILD}_${journal.current?.base.seed ?? 0}`, S = cs(state); if (localStorage.getItem(k) === null) keep(k, { ...(S.seen ?? {}), ...Object.fromEntries(Object.entries(S.seenEv).map(([n, c]) => [`ev:${n}`, c])) }); }, [journal.current?.base.seed]); // castle-128: what this build starts from, for "this build" in the coverage
  const [pick, setPick] = useState<HeroineId | null>(null);
  const [numbers, setNumbers] = useState(() => localStorage.getItem("castle_numbers") === "1");
  const [debug, setDebug] = useState(() => localStorage.getItem("castle_debug") === "1");
  // 06.12 (Alexey: "the text is still very small, found no setting"): the size of everything, two buttons in the header, remembered
  const [zoom, setZoom] = useState(() => Number(localStorage.getItem("castle_zoom")) || 1.2);
  useEffect(() => { const st = document.documentElement.style as CSSStyleDeclaration & { zoom: string }; st.zoom = String(zoom); st.setProperty("--z", String(zoom)); localStorage.setItem("castle_zoom", String(zoom)); }, [zoom]);
  // 06.12 (Alexey: "as now + drag the width"): the border between the text and the pictures is dragged with the mouse, the share of the pictures is remembered
  const [split, setSplit] = useState(() => Number(localStorage.getItem("castle_split")) || 44);
  const drag = (e: { preventDefault(): void; currentTarget: HTMLElement }) => {
    e.preventDefault();
    const box = e.currentTarget.parentElement!; // the clicks and the box are in the same (zoomed) units
    const move = (ev: MouseEvent) => { const r = box.getBoundingClientRect(); setSplit(Math.min(70, Math.max(20, Math.round(((r.right - ev.clientX) / r.width) * 1000) / 10))); };
    const up = () => { window.removeEventListener("mousemove", move); window.removeEventListener("mouseup", up); document.body.classList.remove("dragging"); };
    document.body.classList.add("dragging");
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
  };
  useEffect(() => { localStorage.setItem("castle_split", String(split)); }, [split]);
  const [todoOpen, setTodoOpen] = useState(() => localStorage.getItem("castle_todo") !== "0"); // open until he closes it himself; never opens on its own again
  const [diff, setDiff] = useState<string[]>([]);
  const [why, setWhy] = useState<string[]>([]);
  const S = cs(state);
  const actions = useMemo(() => engine.listActions(state), [state]);
  useEffect(() => {
    try { localStorage.setItem(SAVE, saveGame(state, engine)); } catch { /* no storage */ }
    document.querySelector(".stage")?.scrollTo({ top: 0 }); // 06.12 night: after a click the new text is at the top - the stage no longer stays scrolled down past it
  }, [state]);
  const act = (a: Action) => {
    if (a.type !== "castle/eco") setPick(null);
    causes = {};
    frames.length = 0;
    const next = engine.dispatch(state, a);
    setDiff(diffOf(state, next));
    setWhy(causeLines(causes, `"${label(a)}"`));
    past.current = [...past.current.slice(-99), state];
    if (journal.current) (journal.current.actions.push(a), keep(JOURNAL, journal.current));
    setState(next);
  };
  const undo = () => {
    const prev = past.current.pop();
    if (!prev) return;
    if (journal.current) (journal.current.actions.pop(), keep(JOURNAL, journal.current));
    setState(prev);
  };
  const addNote = () => {
    const text = window.prompt("Заметка к этому моменту:");
    if (!text) return;
    const last = "\n" + state.log.slice(-12).map((l) => `    д${l.day} ${clock(l.minute)} ${t(l.key, l.params)}`).join("\n"); // 06.12: twelve lines with their time, not three
    const next = [...notes, `[${BUILD}] ${moment(state, journal.current?.actions.length ?? 0)}\n  ${herLine(state)}\n  перед этим: ${last}\n  ${text}`];
    setNotes(next);
    keep(NOTES, next);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "F2") { e.preventDefault(); addNote(); } if (e.key === "Escape") { setShowContract(false); setShowEco(false); setShowMenu(false); setShowBag(false); setShowApo(false); setPick(null); } }; // 06.12 night: Esc closes any window
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  // castle-123 (Alexey 09.12: "time and 'next' on the keys 1 2 3 4, not only the mouse"): 1-9 press the buttons in their order, Space or Enter - the main one
  const keysRef = useRef<{ main: Action[]; act: (a: Action) => void; blocked: boolean }>({ main: [], act: () => {}, blocked: false });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = keysRef.current;
      if (k.blocked || e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const n = /^[1-9]$/.test(e.key) ? +e.key : 0;
      const a = n ? k.main[n - 1] : e.key === " " || e.key === "Enter" ? k.main.find(isPrimary) ?? k.main[0] : undefined;
      if (!a) return;
      e.preventDefault();
      k.act(a);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const order = focusOrder(state);
  // a question from a heroine always takes the big picture; otherwise the one the player clicked, otherwise the focus order
  const sc = S.scene;
  const first = sc ? sc.who : S.prompt?.kind === "approach" || S.prompt?.kind === "offer" || S.prompt?.kind === "hypno" ? S.prompt.who : pick ?? order[0]!;
  const herWord = (v: number) => (v < 30 ? "cool" : v < 60 ? "warm" : v < 85 ? "hot" : "peak");
  const rest = order.filter((id) => id !== first);
  // castle-161 (playtest 160 #104 "click the room I want - he walks there by the shortest way, secret passages included"): the cheapest path by minutes, walked door by door until something stops him
  const goTo = (room: string) => {
    const chambers = S.eco.chambers, from = state.where[HERO]!;
    const dist = new Map<string, number>([[from, 0]]), prev = new Map<string, string>(), todo = [from];
    while (todo.length) {
      todo.sort((p, q) => dist.get(p)! - dist.get(q)!);
      const cur = todo.shift()!;
      for (const n of neighbours(chambers, cur)) { const d = dist.get(cur)! + n.minutes; if (d < (dist.get(n.to) ?? Infinity)) dist.set(n.to, d), prev.set(n.to, cur), todo.push(n.to); }
    }
    if (!prev.has(room)) return;
    const path: string[] = []; for (let r: string | undefined = room; r && r !== from; r = prev.get(r)) path.unshift(r);
    let st = state, done = 0, last: Action | null = null;
    causes = {}; frames.length = 0;
    for (const step of path) {
      const a = engine.listActions(st).find((x) => x.type === "castle/go" && x.payload!.to === step);
      if (!a) break;
      const next = engine.dispatch(st, a);
      if (journal.current) journal.current.actions.push(a);
      st = next; done += 1; last = a;
      const N = cs(next);
      if (N.prompt || N.scene || next.where[HERO] !== step) break; // someone stopped him on the way
    }
    if (!done) return;
    if (journal.current) keep(JOURNAL, journal.current);
    setPick(null);
    setDiff(diffOf(state, st));
    setWhy(causeLines(causes, `"${label(last!)}"`));
    past.current = [...past.current.slice(-99), state];
    setState(st);
  };
  const main = actions.filter((a) => !["castle/go", "castle/strike", "castle/ask", "castle/breather", "castle/eco", "castle/brew", "castle/drink", "castle/cast", "castle/gift", "castle/reward", "castle/night"].includes(a.type));
  const p = S.prompt;
  keysRef.current = { main, act, blocked: showMenu || showContract || showEco || showBag || showApo };
  return (
    <div className="app">
      <header>
        <button className="menub" onClick={() => setShowMenu(true)}>☰ Меню</button>
        <span className="zoom" title="Размер текста">{t("ui.text")} <button onClick={() => setZoom((z) => Math.max(0.8, Math.round((z - 0.1) * 10) / 10))}>А-</button> <button onClick={() => setZoom((z) => Math.min(2, Math.round((z + 0.1) * 10) / 10))}>А+</button> <small>{Math.round(zoom * 100)}%</small></span>
        <b>{t("ui.day", { day: state.time.day })}, {clock(state.time.minute)}</b>
        {S.lordName && <span>{S.lordName}</span>}
        <span>{t("ui.coin")}: {S.hero.coin}</span>
        <span>{t("ui.name")}: {Math.round(S.hero.name)}</span>
        <span className="bar" title={`${Math.round(S.hero.arousal)}`}>{t("ui.arousal")} <em><i style={{ width: `${Math.min(100, S.hero.arousal)}%` }} className={S.hero.arousal > 40 ? "hot" : ""} /></em> {Math.round(S.hero.arousal)} <small>{t(`ui.hard.${hardness(S)}`)}</small></span>
        <span>{t("ui.dry")}: {S.hero.daysDry}</span>
        <span>{t("ui.mana")}: {S.hero.mana}</span>
        <span className="grow" />
        <label><input type="checkbox" checked={numbers} onChange={(e) => { setNumbers(e.target.checked); localStorage.setItem("castle_numbers", e.target.checked ? "1" : "0"); }} /> {t("ui.numbers")}</label>
        <label title="что изменилось после последнего действия"><input type="checkbox" checked={debug} onChange={(e) => { setDebug(e.target.checked); localStorage.setItem("castle_debug", e.target.checked ? "1" : "0"); }} /> отладка</label>
        <button onClick={undo} disabled={!past.current.length} title="до 100 ходов">{t("ui.undo")}</button>
        <button onClick={addNote} title="F2">Заметка{notes.length ? ` (${notes.length})` : ""}</button>
        <button onClick={() => setShowBag(true)}>{t("ui.bag")}</button>
        {(state.where[HERO] === "infirmary" || state.where[HERO] === "laboratory") && <button className="primary" onClick={() => setShowApo(true)}>{t("ui.apo")}</button>}
        <button onClick={() => setShowEco(true)}>{t("ui.eco")}</button>
        <button onClick={() => setShowContract(true)}>{t("ui.contract")}</button>
        <div className="sub">
        {S.hero.bound && <span className="warn">{t("ui.bound")}</span>}
        {Object.entries(S.effects).filter(([, until]) => until > S.now).map(([id, until]) => <span key={id} className="dim" title={`до д${Math.floor(until / 1440) + 1} ${clock(until % 1440)}`}>{fxName(id)}</span>)}
        {S.request && !S.request.done && S.request.until > S.now && <span className="warn" title={t(`request.ask.${S.request.who}.${S.request.id}`)}>{t("ui.request")} {t(`name.${S.request.who}.G`)}: {t(`ui.request.${S.request.who}.${S.request.id}`)}</span>}
        <span className="dim">{t(`season.name.${seasonOf(S.now)}`)}, {t(`weather.name.${weatherOf(S)}`)}</span>
        <span className="dim" title={tonight(S) ? t("ui.tonight.how", { name: `name.${tonight(S)}` }) : ""}>{tonight(S) ? t("ui.tonight", { name: `name.${tonight(S)}` }) : t("ui.tonight.none")}</span>
        </div>
      </header>
      <main>
        <section className="stage">
          {sc ? <div className="him short">{t("ui.him")}{S.scene?.frozen ? ` (${t("ui.him.frozen")})` : S.scene?.watch ? ` (${t("ui.him.sleepy")})` : S.scene?.bound ? ` (${t("ui.wear.bound")})` : ""}: {t(`ui.hard.${hardness(S)}`).replace(/[()]/g, "")}, {t("ui.him.dry", { days: S.hero.daysDry })}{S.hero.stretch > 0 ? `, ${t("ui.wear.stretch", { cm: cmStr(STRETCH_CM[S.hero.stretch]!) })}` : ""}</div> : <HimPanel S={S} sc={false} />}
          {sc && (
            <div className="scenebar">
              <b>{sc.openPic ? t(`ui.fore.${sc.openPic}` in castleRu ? `ui.fore.${sc.openPic}` : "ui.fore") : sc.act === "talk" ? "..." : t(`act.${sc.act}`)}</b>{/* castle-140 (#15 #19 "it says 69 already, the frame shows him groping her"): the first moments are named as what they are */}
              <span>{t(`ui.scene.lead.${sc.lead}`)}</span>
              <span>{t("ui.scene.time", { minutes: S.now - sc.started })}</span>
              <span className="bar wide">{t("ui.arousal")} <em><i style={{ width: `${Math.min(100, S.hero.arousal)}%` }} className={S.hero.arousal >= 85 ? "hot" : ""} /><u /></em>{sc.phase === "edge" ? ` ${t("ui.scene.edge")}!` : ""} <small>{t(`ui.hard.${hardness(S)}`)}</small></span>
              <span>{t("ui.scene.her")}: {t(`her.${herWord(sc.her)}`)}{numbers ? ` (${Math.round(sc.her)})` : ""}</span>
              {sc.soft > 0 && <span className="dim">{t("ui.scene.soft")}</span>}
              {sc.others.map((o) => <span key={o}>{t("ui.scene.with", { name: `name.${o}` })}</span>)}
              {sc.wager && <span className="warn">{t("ui.scene.wager", { a: `name.${sc.wager.a}`, b: `name.${sc.wager.b}`, x: sc.wager.pts[0], y: sc.wager.pts[1] })}{sc.wager.turn === 0 ? " <" : " >"}</span>}
            </div>
          )}
          <div className="say">
            {sc && !p && sc.lines.map((l, i) => <p key={`s${i}`} className={whoCls(l)}>{t(l.key, l.params)}</p>)}
            {sc && p?.kind === "offer" && sc.lines.map((l, i) => <p key={`o${i}`} className="dim">{t(l.key, l.params)}</p>)}
            {p?.kind === "hypno" && <p className="her">{t("prompt.hypno", { name: `name.${p.who}` })}</p>}
            {p?.kind === "approach" && p.caught && <p>{t("prompt.caught", { name: `name.${p.who}` })}</p>}
            {p?.kind === "approach" && p.waited && !p.caught && <p className="dim">{t("prompt.waited", { name: `name.${p.who}` })}</p>}
            {p?.kind === "approach" && p.from && <p className="dim">{t(p.from, { name: `name.${p.who}`, other: `name.${p.fromOther ?? p.who}` })}</p>}
            {p?.kind === "approach" && <p className="her">{t(p.line ?? `prompt.approach.${p.who}`)}{p.during ? ` ${t(`prompt.during.${p.during}` in castleRu ? `prompt.during.${p.during}` : "prompt.during")}` : ""}</p>}
            {p?.kind === "offer" && <p className="her">{t(p.line ?? `offer.${p.why}.${p.who}`, { clause: `clause.${p.clause}`, name: `name.${p.who}` })}</p>}
            {p?.kind === "walkin" && (() => {
              const sd = S.side.find((x) => x.who[0] === p.who[0]);
              return <><p className="dim">{t("walkin.ask")}</p>{sd && <p className="her">{t(sd.ev ? `ev.${sd.ev}` : sd.v && sd.v > 1 && `side.${sd.kind}.${sd.v}` in castleRu ? `side.${sd.kind}.${sd.v}` : `side.${sd.kind}`, { name: `name.${sd.who[0]}`, other: `name.${sd.who[1] ?? ""}` })}</p>}</>;
            })()}
            {p?.kind === "case" && <p className="her">{t(`case.${p.id}.ask`)}</p>}
            {p?.kind === "game" && <p className="her">{t(`game.${p.id}.ask`)}</p>}
            {p?.kind === "council" && S.council && (() => {
              const item = S.council.items[S.council.at]!;
              return <>{S.council.lines.map((l, i) => <p key={i} className={i ? "" : "dim"}>{t(l.key, l.params)}</p>)}<p className="her">{t(`council.ask.${item.kind}`, { name: `name.${item.her}`, clause: item.clause ? `clause.${item.clause}` : "" })}</p></>;
            })()}
            {p?.kind === "talk" && p.lines.map((l, i) => <p key={`t${i}`} className={i === 0 && p.done.length ? "dim" : ""}>{t(l.key, l.params)}</p>)}
            {/* 07.12 (A5 #70 #39): when a report spans time, every line has its time; news of their lives is told apart from what is asked of him */}
            {p?.kind === "report" && p.lines.some((l) => l.key === "diary.day") && <><p>{t(p.lines[0]!.key, p.lines[0]!.params)}</p><WeekCal state={state} /></>}
            {p?.kind === "report" && !p.lines.some((l) => l.key === "diary.day") && (() => { const timed = p.lines.some((l) => l.at !== undefined && l.at < S.now); return p.lines.map((l, i) => <p key={i} className={/^(arc|news|life)\./.test(l.key) ? "news" : /^request\.(ask|via)/.test(l.key) ? "ask" : whoCls(l)}>{timed ? <small className="when">{clock((l.at ?? S.now) % 1440)} </small> : null}{/^(arc|news)\./.test(l.key) ? t("ui.news") + " " : /^request\.ask/.test(l.key) ? t("ui.ask") + " " : ""}{t(l.key, l.params)}</p>); })()}
            {p?.kind === "solo" && <>{p.lines.map((l, i) => <p key={i}>{t(l.key, l.params)}</p>)}<div className="scenebar"><b>{t(`act.relieve.${p.how}`)}</b><span className="bar wide">{t("ui.arousal")} <em><i style={{ width: `${Math.min(100, S.hero.arousal)}%` }} className={S.hero.arousal >= 85 ? "hot" : ""} /><u /></em> <small>{t(`ui.hard.${hardness(S)}`)}</small></span></div></>}
            {!p && !sc && S.hero.task && <p className="dim">{t("ui.task", { minutes: S.hero.task.left })}</p>}
            {!p && !sc && (() => {
              // 06.12 (Alexey: "they do not exist outside sex"): who is here and what she is doing - a line that changes every hour, not a report
              const here = HEROINES.filter((h) => busyHere(S, state.where, h));
              if (!here.length) return null;
              const hour = Math.floor(S.now / 60);
              return <div className="here">{here.map((h, i) => {
                const keys = [1, 2, 3, 4].map((n) => `life.${h}.${S.her[h].doing}.${n}`).filter((k) => k in castleRu);
                const key = keys.length ? keys[(hour + i) % keys.length]! : `life.${h}.any.1`;
                return <p key={h}>{t(key)}{S.her[h].mood < -8 ? ` ${t("life.cross")}` : ""}</p>;
              })}</div>;
            })()}
          </div>
          {debug && diff.length > 0 && <div className="debug">{diff.map((d, i) => <span key={i}>{d}</span>)}
            {why.length > 0 && <div className="why"><b>{t("ui.why")}</b>{why.map((w, i) => <p key={i}>{w}</p>)}</div>}</div>}
          <div className="acts">{main.map((a, i) => <button key={i} className={isPrimary(a) ? "primary" : ""} onClick={() => act(a)}>{i < 9 && <kbd>{i + 1}</kbd>}{label(a)}</button>)}</div>
          {!p && !sc && <details className="todo" open={todoOpen} onToggle={(e) => { const o = (e.target as HTMLDetailsElement).open; if (o !== todoOpen) (setTodoOpen(o), localStorage.setItem("castle_todo", o ? "1" : "0")); }}><summary>{t("ui.todo")}</summary>
            {S.request && !S.request.done && S.request.until > S.now && <p className="warn">{t("ui.todo.request", { name: `name.${S.request.who}` })} {t(`ui.request.${S.request.who}.${S.request.id}`)}</p>}
            {[1, 2, 3, 4, 5, 6].map((n) => <p key={n}>{t(`ui.todo.${n}`)}</p>)}
          </details>}
          <div className="mapbox">
            <CastleMap state={state} go={goTo} />
            <div className="log"><b>{t("ui.log")}</b>{[...state.log].reverse().slice(0, 40).map((l, i) => <p key={i}><small>д{l.day} {clock(l.minute)}</small> {t(l.key, l.params)}</p>)}</div>
          </div>
        </section>
        <div className="splitter" onMouseDown={drag} onDoubleClick={() => setSplit(44)} title="Потяни, чтобы поменять ширину. Двойной щелчок - как было" />
        <aside className="gallery" style={{ flexBasis: `${split}%` }}>
          <Card state={state} id={first} big numbers={numbers} />
          <div className="small">{rest.slice(0, 4).map((id) => <Card key={id} state={state} id={id} numbers={numbers} onClick={() => setPick(id)} />)}</div>
        </aside>
      </main>
      {showMenu && <Menu state={state} send={act} notes={notes} addNote={addNote} report={() => reportText(state, notes, journal.current)} undo={undo} canUndo={past.current.length > 0} close={() => setShowMenu(false)} newGame={() => { if (confirm("Начать заново?")) { localStorage.removeItem(SAVE); setState(null); } }} />}
      {showApo && <Apothecary state={state} actions={actions} act={act} close={() => setShowApo(false)} />}
      {showBag && <Bag state={state} actions={actions} act={act} close={() => setShowBag(false)} />}
      {showEco && <Economy state={state} actions={actions} act={act} close={() => setShowEco(false)} />}
      {showContract && <Contract state={state} actions={actions} act={act} numbers={numbers} close={() => setShowContract(false)} />}
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<Crash><App /></Crash>);
