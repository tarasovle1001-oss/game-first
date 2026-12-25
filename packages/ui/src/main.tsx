import type { PointerEvent, ReactNode } from "react";
import { Component, useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { tracer, resetTracer, bs, husbandSees, cardFolder, shownDay, SET_KINKS } from "@tc/base";
import type { HeroineCard } from "@tc/base";
import { loadGame, saveGame, sceneKey, setSaveBuild } from "@tc/core";
import type { Action, GameState } from "@tc/core";
import { CheatPanel } from "./cheats";
import type { Bookmark } from "./cheats";
import { runScenario, SCENARIOS } from "@tc/mod-cheats";
import { NewGame } from "./newgame";
import { HeroinePicker, GenSwitch } from "./heroine";
import { loadHeroines, saveHeroines } from "./heroines";
import { AUTOSAVE_KEY, carryOver, downloadText, engine, game, makeGame, newSeed, readModFile, SAVE_KEY, setGame } from "./game";
import type { Lang, ModPack } from "./game";
import { canRememberPack, loadPack, packInfo, picNote, pickPack, rememberedPack, reopenPack } from "./pack";
import { useStoredFlag } from "./stored";
import { countShow, flushShows, loadShows } from "./shows";
import { actionLabel, ConsentCalc, HerCard, InspectorBlock, OutcomeCard, CoupleTab, GuestsTab, HeroineTab, Log, PhoneTab, RoomGrid, ScenePanel, StatsTab, HomeTab, TopBar, WhyTab } from "./panels";
import { ActionMenu } from "./menu";
import { KinkDialog, saveKinkProfile } from "./kinks";
import { WikiDialog } from "./wiki";
import "./style.css";

const DEFAULT_COLS = [24, 27, 28, 21];
const DEFAULT_FONT = 17;
const MIN_COL = 0.12;
type Tab = "her" | "you" | "why" | "phone" | "stats" | "home" | "none";

/** What lives behind the money in the top bar, and inside the phone, instead of in the menu. */
const MONEY_ACTS = new Set(["base/tip-share", "base/repay-debt"]);
const PHONE_ACTS = new Set(["base/call-wife", "base/phone-peek"]);
const clockOf = (s: GameState) => `${String(Math.floor(s.time.minute / 60) % 24).padStart(2, "0")}:${String(s.time.minute % 60).padStart(2, "0")}`;
const NOTES_KEY = "test-city.notes";
const BUILD = "122";
/** What the player sees: 0.milestone.fix (the third number never breaks a save). */
const VERSION = "0.2.0";
/** A build for other people (VITE_RELEASE=1): English first, the age screen, no developer drawer unless asked for (localStorage test-city.dev = 1). */
const RELEASE = import.meta.env.VITE_RELEASE === "1";
const DEV = (() => {
  try {
    return !RELEASE || localStorage.getItem("test-city.dev") === "1";
  } catch {
    return !RELEASE;
  }
})();
const LANG_KEY = "test-city.lang";
const ADULT_KEY = "test-city.adult";
setSaveBuild(BUILD);
const RESUME_KEY = "test-city.resume";
/**
 * What went wrong in this browser while playing: errors and failed promises, the last 40, with the time. They go into
 * the report file (and the crash screen offers to save it), so a tester does not have to dig in the console.
 */
const errorsSeen: string[] = [];
const noteError = (what: string) => {
  errorsSeen.push(`${new Date().toISOString().slice(11, 19)} ${what}`.slice(0, 1500));
  if (errorsSeen.length > 40) errorsSeen.shift();
};
if (typeof window !== "undefined") {
  window.addEventListener("error", (e) => noteError(`${e.message} @ ${e.filename?.split("/").pop() ?? ""}:${e.lineno}${e.error?.stack ? `\n${e.error.stack}` : ""}`));
  window.addEventListener("unhandledrejection", (e) => noteError(`promise: ${(e.reason as Error)?.stack ?? String(e.reason)}`));
  const was = console.error.bind(console);
  console.error = (...a: unknown[]) => {
    noteError(a.map((x) => (x instanceof Error ? (x.stack ?? x.message) : typeof x === "string" ? x : JSON.stringify(x))).join(" "));
    was(...a);
  };
}
/** The report file: who made it, the notes, the errors, then the moves for tools/replay.ts. Also used by the crash screen. */
const reportText = (notes: string[], journal: unknown) => {
  const head = `test-city report · build ${BUILD} · ${new Date().toISOString().slice(0, 16).replace("T", " ")} · ${typeof navigator !== "undefined" ? navigator.userAgent : ""}`;
  const errs = errorsSeen.length ? `\n\n=== errors ===\n${errorsSeen.join("\n")}` : "";
  // what the player has been shown so far, for tools/shows-report.ts (30.11)
  flushShows();
  const shows = `\n\n=== shows ===\n${JSON.stringify(loadShows())}`;
  const tail = journal ? `\n\n${JOURNAL_MARK}\n${JSON.stringify(journal)}\n` : "";
  return `${head}\n\n${notes.join("\n\n")}${errs}${shows}${tail}`;
};
const downloadReport = (notes: string[], journal: unknown) => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([reportText(notes, journal)], { type: "text/plain;charset=utf-8" }));
  a.download = `playtest-notes-${BUILD}.txt`;
  a.click();
};
const JOURNAL_KEY = "test-city.journal";
/**
 * Every move since the game started (or since a save was loaded): with it a playtest note can be played again
 * move for move by tools/replay.ts. It goes at the end of the notes file.
 */
type Journal = { build: string; base: { seed: number; setup?: unknown } | { save: string }; actions: Action[]; mods?: string[] };
const JOURNAL_MARK = "=== replay ===";
const BOOKMARKS_KEY = "test-city.bookmarks";
const BOOKMARKS_MAX = 4; // each is a whole save: the browser's room for the game is not endless
// Characters. The browser gives a page about five million for everything it keeps: the running game, the manual save,
// the save of the morning and the notes have to fit together, so no single one may take half of it.
const RESUME_BUDGET = 1_500_000;
const SAVE_BUDGET = 1_000_000;
/** A save with the steps back in it: the game as it is now, and as many earlier moments as fit. */
const packSave = (state: GameState, past: GameState[], budget = RESUME_BUDGET) => {
  const now = saveGame(state, engine);
  const steps: string[] = [];
  let size = now.length;
  for (let i = past.length - 1; i >= 0; i--) {
    const s = saveGame(past[i]!, engine);
    if (size + s.length > budget) break;
    size += s.length;
    steps.unshift(s);
  }
  return JSON.stringify({ resume: 1, now, past: steps });
};
/** The build a save says it was written by (either kind of save), if it says. */
const savedBuild = (json: string): string | undefined => {
  try {
    const raw = JSON.parse(json) as { build?: string; now?: string };
    return raw.build ?? (typeof raw.now === "string" ? (JSON.parse(raw.now) as { build?: string }).build : undefined);
  } catch {
    return undefined;
  }
};
/** Reads either kind: a plain save, or one with the steps back. */
const unpackSave = (json: string, mods: Parameters<typeof loadGame>[1]): { state: GameState; past: GameState[] } => {
  const raw = JSON.parse(json) as { resume?: number; now?: string; past?: string[] };
  if (raw.resume !== 1 || typeof raw.now !== "string") return { state: loadGame(json, mods).state, past: [] };
  const past: GameState[] = [];
  for (const s of raw.past ?? []) {
    try {
      past.push(loadGame(s, mods).state);
    } catch {
      past.length = 0; // a step that does not load breaks the chain before it
    }
  }
  return { state: loadGame(raw.now, mods).state, past };
};
/** Where the player left off, if the tab was closed in the middle of a game. */
const resumed = (() => {
  try {
    const json = localStorage.getItem(RESUME_KEY);
    return json ? unpackSave(json, game.mods) : null;
  } catch {
    return null;
  }
})();

// The UI only reads state and dispatches actions. No game rules live here.
function App() {
  const [state, setState] = useState<GameState>(() => resumed?.state ?? engine.init(newSeed()));
  const [journal, setJournalState] = useState<Journal | null>(() => {
    try {
      const j = JSON.parse(localStorage.getItem(JOURNAL_KEY) ?? "null") as Journal | null;
      // only the journal of the game being resumed: same number of moves on top of its base
      return resumed && j && Array.isArray(j.actions) ? j : null;
    } catch {
      return null;
    }
  });
  const setJournal = (j: Journal | null) => {
    setJournalState(j);
    try {
      if (j) localStorage.setItem(JOURNAL_KEY, JSON.stringify(j));
      else localStorage.removeItem(JOURNAL_KEY);
    } catch {
      /* no room: the notes go without it */
    }
  };
  const [extra, setExtra] = useState<ModPack[]>([]);
  const [lang, setLangState] = useState<Lang>(() => {
    try {
      const l = localStorage.getItem(LANG_KEY);
      return l === "ru" || l === "en" ? l : RELEASE ? "en" : "ru";
    } catch {
      return RELEASE ? "en" : "ru";
    }
  });
  const setLang = (l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem(LANG_KEY, l);
    } catch {
      /* not remembered */
    }
  };
  const [adult, setAdult] = useStoredFlag(ADULT_KEY);
  const [welcomed, setWelcomed] = useStoredFlag("test-city.welcomed");
  const [rescueOpen, setRescueOpen] = useState(false);
  const [debug, setDebug] = useState(false);
  // transparent: everything is shown; immersive: only what the husband could know. Remembered between visits.
  const [transparent, setTransparent] = useStoredFlag("test-city.transparent");
  // watch: the pictures and the lines of what happens follow her everywhere, but her thoughts and the numbers stay closed
  const [watch, setWatch] = useStoredFlag("test-city.watch");
  // the inspector: what the last action changed, under the scene. Remembered between visits.
  const [inspector, setInspector] = useStoredFlag("test-city.inspector");
  const [lastWhat, setLastWhat] = useState("");
  // the look of the screen, remembered between visits: column widths (in shares) and the size of the text
  const [look, setLookState] = useState<{ cols: number[]; font: number }>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("test-city.look") ?? "null") as { cols?: number[]; font?: number } | null;
      if (saved && Array.isArray(saved.cols) && saved.cols.length === 4 && typeof saved.font === "number") return { cols: saved.cols, font: saved.font };
    } catch {
      /* nothing saved, or not ours */
    }
    return { cols: DEFAULT_COLS, font: DEFAULT_FONT };
  });
  const setLook = (next: { cols: number[]; font: number }) => {
    setLookState(next);
    try {
      localStorage.setItem("test-city.look", JSON.stringify(next));
    } catch {
      /* no storage: lasts for this visit */
    }
  };
  useEffect(() => {
    document.documentElement.style.fontSize = `${look.font}px`;
  }, [look.font]);
  // drag the line between two columns: what one gains the other loses
  const drag = (i: number) => (down: PointerEvent<HTMLDivElement>) => {
    down.preventDefault();
    const width = (down.currentTarget.parentElement!.parentElement as HTMLElement).clientWidth;
    const total = look.cols.reduce((a, c) => a + c, 0);
    const start = down.clientX;
    const from = look.cols;
    const move = (e: globalThis.PointerEvent) => {
      const shift = ((e.clientX - start) / width) * total;
      const min = total * MIN_COL;
      const d = Math.max(min - from[i]!, Math.min(from[i + 1]! - min, shift));
      const cols = [...from];
      cols[i] = from[i]! + d;
      cols[i + 1] = from[i + 1]! - d;
      setLook({ cols, font: look.font });
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  const split = (i: number) => <div className="splitter" onPointerDown={drag(i)} onDoubleClick={() => setLook({ cols: DEFAULT_COLS, font: look.font })} title={t("ui.split.hint")} />;
  const [menu, setMenu] = useState(false);
  const [packCount, setPackCount] = useState(0);
  const packInput = useRef<HTMLInputElement | null>(null);
  // the pack folder is remembered by the browser: read at once when it lets us, otherwise on the first click (it asks once)
  const [packWait, setPackWait] = useState<string | null>(null); // name of a remembered folder that still needs a click
  const [packBusy, setPackBusy] = useState<number | null>(null); // files read so far while a folder is loading
  const takePack = async (run: (onCount: (n: number) => void) => Promise<number | null>) => {
    setPackBusy(0);
    const n = await run(setPackBusy);
    setPackBusy(null);
    if (n !== null) {
      setPackCount(n);
      setPackWait(null);
    }
    return n;
  };
  useEffect(() => {
    void rememberedPack().then((r) => {
      if (!r) return;
      if (r.ready) void takePack((c) => reopenPack(false, c));
      else setPackWait(r.name);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!packWait) return;
    const once = () => void takePack((c) => reopenPack(true, c));
    window.addEventListener("pointerdown", once, { once: true });
    return () => window.removeEventListener("pointerdown", once);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [packWait]);
  const [setupOpen, setSetupOpen] = useState(!resumed);
  // the heroine picked on the first new-game screen: undefined = not yet, null = the default one
  const [chosen, setChosen] = useState<HeroineCard | null | undefined>(undefined); // the first thing a player sees, unless there is a game to come back to
  const [tab, setTab] = useState<Tab>("none");
  // playtest notes: one keypress, and the moment is written down with everything needed to find it again
  const [notes, setNotes] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(NOTES_KEY) ?? "[]") as string[];
    } catch {
      return [];
    }
  });
  const addNote = () => {
    const text = window.prompt(t("ui.note.ask"));
    if (!text) return;
    const b = bs(state);
    const h = b.heroine;
    const line = `[${BUILD}] день ${shownDay(state)}, ${clockOf(state)}, ${t(`base.phase.${state.time.phase}`)} | после: ${lastWhat || "-"} | она: энергия ${Math.round(h.energy)}, настроение ${Math.round(h.mood)}, возбуждение ${Math.round(h.arousal)}, открытость ${Math.round(h.traits.openness)}, верность ${Math.round(h.traits.fidelity)}, неудовл. ${Math.round(h.frustration)} | деньги ${b.money}, долг ${b.debt}, репутация ${Math.round(b.reputation)} | seed ${state.seed}, ход ${state.turn}${journal ? `, запись ${journal.actions.length}` : ""}\n${picNote(h.card ? cardFolder(h.card) : undefined).map((l) => `  ${l}\n`).join("")}  ${text}`;
    const next = [...notes, line];
    setNotes(next);
    try {
      localStorage.setItem(NOTES_KEY, JSON.stringify(next));
    } catch {
      /* the note is still on screen for this session */
    }
  };
  // the moves go after the notes and the errors, on one line: tools/replay.ts reads them, a person can stop reading at the marker
  const saveNotes = () => downloadReport(notes, journal);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "F2") {
        e.preventDefault();
        addNote();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [kinksOpen, setKinksOpen] = useState(false);
  const [wikiOpen, setWikiOpen] = useState(false);
  const [moneyOpen, setMoneyOpen] = useState(false);
  const [error, setError] = useState("");
  // the last few states, to step back from a misclick: states are immutable, so keeping them costs little
  const [past, setPast] = useState<GameState[]>(() => resumed?.past ?? []);
  const UNDO_DEPTH = 20;
  const undo = () => {
    const prev = past[past.length - 1];
    if (!prev) return;
    setPast(past.slice(0, -1));
    setState(prev);
    if (journal) setJournal({ ...journal, actions: journal.actions.slice(0, Math.max(0, journal.actions.length - 1)) });
    setLastWhat(t("ui.undo"));
  };
  // every step is kept: close the tab at any moment and come back to the same one, steps back included
  useEffect(() => {
    if (setupOpen && state.turn === 0) return; // nothing chosen yet
    try {
      localStorage.setItem(RESUME_KEY, packSave(state, past));
    } catch {
      try {
        localStorage.setItem(RESUME_KEY, packSave(state, []));
      } catch {
        /* storage may be full or unavailable; the game goes on */
      }
    }
  }, [state, past, setupOpen]);
  // test starts: a new game, played up to the moment by the scenario's own moves (cheats panel)
  const startScenario = (id: string, own: { preset?: string; mode?: string }) =>
    guard(() => {
      const sc = SCENARIOS.find((x) => x.id === id)!;
      const run = runScenario(engine, sc, own);
      setPast([]);
      setState(run.state);
      setJournal({ build: BUILD, base: { seed: run.seed, setup: run.setup }, actions: run.actions });
      setSetupOpen(false);
      setLastWhat(t(`cheats.scenario.${id}`));
      if (!run.ok) throw new Error(t("cheats.scenario.failed", { why: run.problem ?? "?" }));
    });
  // bookmarks: this exact moment, to come back to as many times as needed
  const [bookmarks, setBookmarksState] = useState<Bookmark[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(BOOKMARKS_KEY) ?? "[]") as Bookmark[];
    } catch {
      return [];
    }
  });
  const setBookmarks = (list: Bookmark[]) =>
    guard(() => {
      localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(list)); // throws when there is no room: said on screen, nothing is lost
      setBookmarksState(list);
    });
  const addBookmark = () =>
    setBookmarks([...bookmarks, { id: Date.now(), label: `${t("ui.day.short", { day: shownDay(state) })} ${clockOf(state)} · ${t(`base.phase.${state.time.phase}`)}${lastWhat ? ` · ${lastWhat}` : ""}`, save: saveGame(state, engine), journal }].slice(-BOOKMARKS_MAX));
  const goBookmark = (bm: Bookmark) =>
    guard(() => {
      setPast([]);
      setState(loadGame(bm.save, game.mods).state);
      setJournal((bm.journal as Journal | null) ?? null);
      setLastWhat(bm.label);
    });
  const delBookmark = (id: number) => setBookmarks(bookmarks.filter((x) => x.id !== id));
  const saveInput = useRef<HTMLInputElement>(null);
  const modInput = useRef<HTMLInputElement>(null);
  const t = useMemo(() => game.translator(lang), [lang, extra]);

  const guard = (fn: () => void) => {
    try {
      fn();
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const act = (a: Action) =>
    guard(() => {
      // with the inspector on, every change is put down to the event that made it
      resetTracer();
      engine.setTracer(inspector ? tracer : null);
      const next = engine.dispatch(state, a);
      // a new day has started: keep a copy, in case the tab gets closed
      if (next.time.day !== state.time.day) {
        try {
          localStorage.setItem(AUTOSAVE_KEY, saveGame(next, engine));
        } catch {
          /* storage may be unavailable when opened from a file; the game goes on */
        }
      }
      setPast([...past, state].slice(-UNDO_DEPTH));
      setState(next);
      countShow(next, BUILD);
      if (journal) setJournal({ ...journal, actions: [...journal.actions, a] });
      setLastWhat(actionLabel(a, t, lang));
    });
  const load = (json: string | null) =>
    json &&
    guard(() => {
      const got = unpackSave(json, game.mods);
      setPast(got.past.slice(-UNDO_DEPTH));
      setState(got.state);
      // a save from another build: say so (it may play differently, or not at all), but load it
      const from = savedBuild(json);
      if (from && from !== BUILD) window.setTimeout(() => setError(t("ui.save.otherBuild", { from, now: BUILD })), 0);
      // from here the moves are counted on top of the loaded game (big saves are left out: the notes would not fit)
      setJournal(json.length < 400_000 ? { build: BUILD, base: { save: saveGame(got.state, engine) }, actions: [] } : null);
    });
  const addMod = (source: string) =>
    guard(() => {
      const pack = readModFile(source);
      const packs = [...extra.filter((p) => p.mod.id !== pack.mod.id), pack];
      const next = makeGame(packs);
      const moved = carryOver(state, game, next);
      setGame(next);
      setExtra(packs);
      setState(moved);
      if (journal) setJournal({ ...journal, mods: [...new Set([...(journal.mods ?? []), pack.mod.id])] });
    });
  const readFile = (input: HTMLInputElement | null, use: (text: string) => void) => {
    const file = input?.files?.[0];
    if (file) void file.text().then(use);
    if (input) input.value = "";
  };

  // keys that do not belong to the action menu: undo, the inspector, the cheat drawer
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "F8") setInspector(!inspector);
      else if (e.key === "F9" && DEV) setDebug(!debug);
      else if (e.target instanceof HTMLInputElement) return;
      else if (e.key === "Backspace" || (e.key.toLowerCase() === "z" && (e.ctrlKey || e.metaKey))) undo();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // watching everything: the picture follows her wherever she is, whether he could see it or not
  const scene = engine.currentScene(transparent || watch ? { ...state, mods: { ...state.mods, base: { ...bs(state), viewAll: true } } } : state);
  const problems = engine.checkInvariants(state);
  // where he last saw her himself: the map shows that, faintly, while she is out of his sight
  const seenAt = useRef<string | undefined>(state.where["wife"]);
  if (state.where["wife"] === state.where["husband"] || husbandSees(state, state.where["wife"] ?? "")) seenAt.current = state.where["wife"];
  const common = { state, t, lang, open: transparent, guess: seenAt.current };
  const unread = Object.values(bs(state).phone.threads).flat().filter((m) => !m.seen).length;
  const moneyActs = engine.listActions(state).filter((a) => MONEY_ACTS.has(a.type));
  const phoneActs = engine.listActions(state).filter((a) => PHONE_ACTS.has(a.type));
  const b = bs(state);
  // nothing to press and no dialog open: the game cannot go on by itself
  const stuck = !setupOpen && engine.listActions(state).length === 0;

  return (
    <div className="app">
      <header>
        <TopBar {...common} onMoney={() => setMoneyOpen(true)} />
        <button className="phone-btn" title={t("ui.tab.phone")} onClick={() => setPhoneOpen(true)}>
          <span className="phone-ico" />
          {unread > 0 && <span className="phone-badge">{unread}</span>}
        </button>
        <div className="tools">
          <button disabled={past.length === 0} title={t("ui.undo.hint")} onClick={undo}>
            {t("ui.undo")} {past.length > 0 ? past.length : ""}
          </button>
          <span className="fontsize" title={t("ui.font.hint")}>
            <button disabled={look.font <= 13} onClick={() => setLook({ ...look, font: look.font - 1 })}>
              A-
            </button>
            <button disabled={look.font >= 24} onClick={() => setLook({ ...look, font: look.font + 1 })}>
              A+
            </button>
          </span>
          <button className={transparent ? "on" : ""} title={t("ui.transparent.hint")} onClick={() => setTransparent(!transparent)}>
            {t("ui.transparent")}
          </button>
          <button className={watch || transparent ? "on" : ""} disabled={transparent} title={t("ui.watch.hint")} onClick={() => setWatch(!watch)}>
            {t("ui.watch")}
          </button>
          <button className={inspector ? "on" : ""} title={t("ui.inspector.hint")} onClick={() => setInspector(!inspector)}>
            {t("ui.inspector")}
          </button>
          {DEV && (
            <button className={debug ? "on" : ""} title={t("ui.cheats.key")} onClick={() => setDebug(!debug)}>
              {t("ui.debug")}
            </button>
          )}
          {(packBusy !== null || packWait) && <span className="muted small">{packBusy !== null ? t("ui.pack.reading", { n: packBusy }) : t("ui.pack.wait", { name: packWait ?? "" })}</span>}
          <button onClick={addNote} title={t("ui.note.hint")}>
            {t("ui.note")}
            {notes.length > 0 ? ` ${notes.length}` : ""}
          </button>
          {notes.length > 0 && (
            <button onClick={saveNotes} title={t("ui.note.save.hint")}>
              ⭳
            </button>
          )}
          <button onClick={() => setWikiOpen(true)} title={lang === "ru" ? "Справка: что на что влияет" : "Guide: what moves what"}>
            ?
          </button>
          <button onClick={() => setLang(lang === "en" ? "ru" : "en")}>{lang === "en" ? "RU" : "EN"}</button>
          <span className="muted small ver" title={`build ${BUILD}`}>{VERSION}</span>
          <button className={menu ? "on" : ""} onClick={() => setMenu(!menu)}>
            {t("ui.menu")}
          </button>
        </div>
        {menu && (
          <div className="menu" onClick={() => setMenu(false)}>
            <button onClick={() => setSetupOpen(true)}>{t("ui.new")}</button>
            <button onClick={() => setKinksOpen(true)}>{t("ui.kinks.menu")}</button>
            <button onClick={() => setRescueOpen(true)}>{lang === "ru" ? "Застрял? Спасательный круг" : "Stuck? Rescue"}</button>
            <button onClick={() => setWikiOpen(true)}>{lang === "ru" ? "Справка" : "Guide"}</button>
            <button
              onClick={() =>
                guard(() => {
                  try {
                    localStorage.setItem(SAVE_KEY, packSave(state, past, SAVE_BUDGET));
                  } catch {
                    localStorage.setItem(SAVE_KEY, packSave(state, [])); // no room for the steps back: the game itself still fits
                  }
                })
              }
            >
              {t("ui.save")}
            </button>
            <button onClick={() => load(localStorage.getItem(SAVE_KEY))}>{t("ui.load")}</button>
            <button onClick={() => load(localStorage.getItem(AUTOSAVE_KEY))}>{t("ui.load.auto")}</button>
            <button onClick={() => downloadText(`test-city-day${state.time.day}.json`, saveGame(state, engine))}>{t("ui.save.file")}</button>
            <button onClick={() => saveInput.current?.click()}>{t("ui.load.file")}</button>
            <button onClick={() => modInput.current?.click()}>{t("ui.mod.add")}</button>
            <button onClick={() => (canRememberPack() ? void takePack(pickPack) : packInput.current?.click())}>{t("ui.pack.add")}</button>
            <GenSwitch t={t} />
            {packBusy !== null && <div className="muted small">{t("ui.pack.reading", { n: packBusy })}</div>}
            {packWait && packBusy === null && <div className="muted small">{t("ui.pack.wait", { name: packWait })}</div>}
            {packCount > 0 && packBusy === null && <div className="muted small">{t("ui.pack.loaded", { name: packInfo().name, n: packInfo().keys, files: packCount })}</div>}
            <div className="muted small">
              {t("ui.mods")}: {game.packs.map((p) => `${p.mod.id} v${p.mod.version}`).join(", ")}
            </div>
          </div>
        )}
        <input ref={saveInput} type="file" accept=".json" hidden onChange={(e) => readFile(e.target, load)} />
        <input ref={modInput} type="file" accept=".js" hidden onChange={(e) => readFile(e.target, addMod)} />
        <input
          ref={(el) => {
            packInput.current = el;
            el?.setAttribute("webkitdirectory", "");
          }}
          type="file"
          multiple
          hidden
          onChange={(e) => e.target.files && setPackCount(loadPack(e.target.files))}
        />
      </header>

      {setupOpen && chosen === undefined && <HeroinePicker t={t} onPick={setChosen} onCancel={state.turn > 0 ? () => setSetupOpen(false) : undefined} />}
      {setupOpen && chosen !== undefined && (
        <NewGame
          t={t}
          seed={newSeed()}
          card={chosen}
          onKeep={(setup) => {
            if (!chosen) return;
            const list = loadHeroines().map((c) => (c.id === chosen.id ? { ...c, setup: Object.keys(setup).length ? setup : undefined } : c));
            saveHeroines(list);
          }}
          onCancel={() => setChosen(undefined)}
          onStart={(seed, setup) => {
            guard(() => {
              setPast([]);
              setState(engine.init(seed, { base: setup as never }));
              setJournal({ build: BUILD, base: { seed, setup }, actions: [] });
            });
            setSetupOpen(false);
            setChosen(undefined);
          }}
        />
      )}

      {(error || problems.length > 0) && <pre className="error">{[error, ...problems].filter(Boolean).join("\n")}</pre>}

      <div className="layout" style={{ gridTemplateColumns: look.cols.map((c) => `minmax(0, ${c}fr)`).join(" ") }}>
        <aside className="col-story">
          {split(0)}
          <Log {...common} debug={transparent} watch={watch} />
        </aside>

        <section className="col-house">
          {split(1)}
          <details className="fold" open>
            <summary className="cap">{t("ui.house")}</summary>
            <RoomGrid {...common} onAct={act} />
          </details>
          <HerCard {...common} />
          {(b.shift || Object.keys(b.lodgers).length > 0) && (
            <div className="house-guests">
              <GuestsTab {...common} onAct={act} />
              {b.shift && <div className="muted small today">{t("ui.today.line", { n: b.shift.served, tips: b.shift.tips })}</div>}
            </div>
          )}
        </section>

        <section className="col-focus">
          {split(2)}
          {<ScenePanel {...common} scene={scene} watch={watch} />}
          <OutcomeCard {...common} />
          {inspector && <InspectorBlock {...common} prev={past[past.length - 1] ?? null} what={lastWhat} />}
          {inspector && <ConsentCalc {...common} />}
          <div className="tabs">
            {(["her", "why", "stats", "home"] as Tab[]).map((k) => (
              <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(tab === k ? "none" : k)}>
                {t(`ui.tab.${k}`)}
              </button>
            ))}
          </div>
          {tab !== "none" && (
            <div className="tab-body">
              {tab === "her" && (
                <>
                  <HeroineTab {...common} />
                  <CoupleTab {...common} />
                </>
              )}
              {tab === "stats" && <StatsTab {...common} />}
              {tab === "home" && <HomeTab {...common} />}
              {tab === "you" && <CoupleTab {...common} />}
              {tab === "why" && <WhyTab {...common} debug={transparent} />}
              {tab === "phone" && <PhoneTab {...common} debug={transparent} />}
            </div>
          )}
          {debug && (
            <p className="muted small mono">
              scene {scene ? sceneKey(scene) : "-"} · seed {state.seed} · turn {state.turn}
              {b.encounter && ` · encounter ${b.encounter.act}@${b.encounter.loc} with ${b.encounter.patron}`}
            </p>
          )}
        </section>

        <aside className="col-actions">
          <ActionMenu state={state} t={t} lang={lang} act={act} open={transparent} />
        </aside>
      </div>
      {debug && <CheatPanel {...common} onAct={act} onClose={() => setDebug(false)} onScenario={startScenario} bookmarks={bookmarks} onBookmarkAdd={addBookmark} onBookmarkGo={goBookmark} onBookmarkDel={delBookmark} />}
      {moneyOpen && (
        <div className="overlay" onClick={() => setMoneyOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>{t("ui.money.title")}</h3>
            <p className="muted small">{t("ui.money.now", { money: bs(state).money, debt: bs(state).debt, purse: bs(state).purse })}</p>
            {moneyActs.length === 0 && <p className="muted">{t("ui.money.none")}</p>}
            <div className="stack">
              {moneyActs.map((a, i) => (
                <button key={i} onClick={() => act(a)}>
                  {actionLabel(a, t, lang)}
                </button>
              ))}
            </div>
            <button className="quiet" onClick={() => setMoneyOpen(false)}>
              {t("ui.close")}
            </button>
          </div>
        </div>
      )}
      {wikiOpen && <WikiDialog lang={lang} onClose={() => setWikiOpen(false)} />}
      {(rescueOpen || stuck) && (
        // the lifebuoy: a game with nothing to press, or anything else that feels stuck - step back, reload from the autosave, or send the report
        <div className="overlay" onClick={() => setRescueOpen(false)}>
          <div className="dialog rescue" onClick={(e) => e.stopPropagation()}>
            <h3>{stuck ? (lang === "ru" ? "Игра застряла: нажать нечего" : "The game is stuck: nothing to press") : lang === "ru" ? "Спасательный круг" : "Rescue"}</h3>
            <p className="muted small">{lang === "ru" ? "Шаг назад возвращает до 20 ходов. Отчёт - файл с заметками, ошибками и всеми ходами: пришли его автору." : "Step back returns up to 20 moves. The report is a file with your notes, the errors and every move: send it to the author."}</p>
            <button disabled={past.length === 0} onClick={() => { undo(); setRescueOpen(false); }}>{lang === "ru" ? `Шаг назад (${past.length})` : `Step back (${past.length})`}</button>
            <button onClick={() => { load(localStorage.getItem(AUTOSAVE_KEY)); setRescueOpen(false); }}>{lang === "ru" ? "Загрузить утро этого дня" : "Load this morning"}</button>
            <button onClick={() => downloadText(`test-city-day${state.time.day}.json`, saveGame(state, engine))}>{lang === "ru" ? "Сохранить игру в файл" : "Save the game to a file"}</button>
            <button onClick={saveNotes}>{lang === "ru" ? "Сохранить отчёт" : "Save the report"}</button>
            <button onClick={() => { setRescueOpen(false); setSetupOpen(true); }}>{lang === "ru" ? "Новая игра" : "New game"}</button>
            {!stuck && <button onClick={() => setRescueOpen(false)}>{lang === "ru" ? "Закрыть" : "Close"}</button>}
          </div>
        </div>
      )}
      {RELEASE && adult && !welcomed && (
        // the first minute of a tester: what the game is, what to press, where the pictures and the help are
        <div className="overlay agegate">
          <div className="dialog" style={{ textAlign: "left" }}>
            <h2>{lang === "ru" ? "Как играть" : "How to play"}</h2>
            {(lang === "ru"
              ? [
                  "Ты с женой держишь кафе с номерами наверху. День: подготовка (закупка, уборка, время с ней) -> вечерняя смена (гости, заказы, что происходит между ней и ними) -> ночь дома.",
                  "Справа - что можно сделать сейчас. Цифры и буквы на кнопках - горячие клавиши, Enter - следующая часть дня. Посередине карта: нажми на комнату, чтобы перейти.",
                  "Картинки: Меню -> \"Загрузить пак картинок (папка)\" -> папка pack рядом с игрой. Без пака игра работает со схемами.",
                  "\"Прозрачно\" вверху показывает всё, включая то, что за твоей спиной. Выключи - увидишь только то, что видит муж. Что показывать, а что нет - Меню -> \"Что показывать\".",
                  "\"?\" - справка по всем цифрам. \"Назад\" (Backspace) - шаг назад. Застрял - Меню -> \"Застрял? Спасательный круг\".",
                  "Заметил баг или стало скучно - F2, напиши пару слов. В конце нажми стрелку рядом с \"Заметка\" и пришли файл.",
                ]
              : [
                  "You and your wife run a cafe with rooms upstairs. A day: preparation (supplies, cleaning, time with her) -> the evening shift (guests, orders, what happens between her and them) -> the night at home.",
                  "On the right is what you can do now. Digits and letters on the buttons are hotkeys, Enter moves to the next part of the day. In the middle is the map: click a room to go there.",
                  "Pictures: Menu -> \"Load image pack (folder)\" -> the pack folder next to the game. Without it the game runs with schematic figures.",
                  "\"Transparent\" in the top bar shows everything, including what happens behind your back. Turn it off to see only what the husband sees. What is shown at all: Menu -> \"What to show\".",
                  "\"?\" is the guide to every number. \"Back\" (Backspace) steps back. Stuck: Menu -> \"Stuck? Rescue\".",
                  "Found a bug or got bored: press F2 and type a few words. At the end press the arrow next to \"Note\" and send the file back.",
                ]
            ).map((x, i) => (
              <p key={i} className="small">{x}</p>
            ))}
            <button className="primary" onClick={() => setWelcomed(true)}>{lang === "ru" ? "Понятно, играть" : "Got it, play"}</button>{" "}
            <button onClick={() => setLang(lang === "en" ? "ru" : "en")}>{lang === "en" ? "RU" : "EN"}</button>
          </div>
        </div>
      )}
      {RELEASE && !adult && (
        <div className="overlay agegate">
          <div className="dialog">
            <h2>test-city · {VERSION}</h2>
            <p>This game is for adults only. It contains explicit sexual content, including infidelity and dominance themes. All characters are adults (18+).</p>
            <p className="muted small">Игра только для взрослых: откровенные сексуальные сцены, включая измену и доминирование. Все персонажи совершеннолетние.</p>
            <p className="muted small">Pre-alpha test build. Please do not redistribute. · Тестовая сборка, не распространять.</p>
            <button className="primary" onClick={() => setAdult(true)}>I am 18 or older · Мне есть 18</button>{" "}
            <button onClick={() => (location.href = "about:blank")}>Leave · Выйти</button>
          </div>
        </div>
      )}
      {kinksOpen && (
        <KinkDialog
          t={t}
          off={bs(state).kinks ?? []}
          onCancel={() => setKinksOpen(false)}
          onDone={(off) => {
            saveKinkProfile(off);
            act({ type: SET_KINKS, payload: { off } });
            setKinksOpen(false);
          }}
        />
      )}
      {phoneOpen && (
        <div className="overlay" onClick={() => setPhoneOpen(false)}>
          <div className="modal phone" onClick={(e) => e.stopPropagation()}>
            <div className="phone-top">{clockOf(state)}</div>
            <div className="phone-apps">
              {(["messages", "calls", "social", "camera", "bank", "notes"] as const).map((app) => (
                <div key={app} className={`phone-app${app === "messages" || app === "calls" ? "" : " soon"}`} title={app === "messages" || app === "calls" ? undefined : t("ui.phone.soon")}>
                  <span className="phone-app-ico">{t(`ui.phone.app.${app}`).slice(0, 1)}</span>
                  <span>{t(`ui.phone.app.${app}`)}</span>
                  {app === "messages" && unread > 0 && <span className="phone-badge">{unread}</span>}
                </div>
              ))}
            </div>
            <div className="phone-body">
              {phoneActs.map((a, i) => (
                <button key={i} onClick={() => act(a)}>
                  {actionLabel(a, t, lang)}
                </button>
              ))}
              {phoneActs.length === 0 && <div className="muted small">{t("ui.phone.none")}</div>}
              <PhoneTab {...common} debug={transparent} />
            </div>
            <button className="quiet" onClick={() => setPhoneOpen(false)}>
              {t("ui.close")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** If the game itself falls over, the screen is not left blank: what happened, and the report with the notes and the moves. */
class Crash extends Component<{ children: ReactNode }, { err: Error | null }> {
  override state = { err: null as Error | null };
  static getDerivedStateFromError(err: Error) {
    return { err };
  }
  override componentDidCatch(err: Error) {
    noteError(`crash: ${err.stack ?? err.message}`);
  }
  override render() {
    if (!this.state.err) return this.props.children;
    const stored = <T,>(k: string, d: T): T => {
      try {
        return (JSON.parse(localStorage.getItem(k) ?? "null") as T) ?? d;
      } catch {
        return d;
      }
    };
    return (
      <div style={{ padding: 24, maxWidth: 720, margin: "40px auto", lineHeight: 1.5 }}>
        <h2>Игра упала / The game crashed</h2>
        <p>Сохрани отчёт и пришли его: в нём заметки, ошибка и все ходы - по ним падение можно повторить. Потом перезагрузи страницу: продолжить можно с автосейва.</p>
        <p>Save the report and send it: it has the notes, the error and every move, so the crash can be replayed. Then reload the page: the autosave lets you go on.</p>
        <button onClick={() => downloadReport(stored<string[]>(NOTES_KEY, []), stored<unknown>(JOURNAL_KEY, null))}>Сохранить отчёт / Save report</button>{" "}
        <button onClick={() => location.reload()}>Перезагрузить / Reload</button>
        <p>Если после перезагрузки падает снова / If it crashes again after a reload:</p>
        <button
          onClick={() => {
            // drop the last move from the autosave: the game comes back one step earlier
            try {
              const raw = JSON.parse(localStorage.getItem(RESUME_KEY) ?? "null") as { resume?: number; now?: string; past?: string[] } | null;
              if (raw?.resume === 1 && raw.past && raw.past.length > 0) localStorage.setItem(RESUME_KEY, JSON.stringify({ resume: 1, now: raw.past[raw.past.length - 1], past: raw.past.slice(0, -1) }));
              else localStorage.removeItem(RESUME_KEY);
            } catch {
              localStorage.removeItem(RESUME_KEY);
            }
            location.reload();
          }}
        >
          Шаг назад и перезагрузить / Step back and reload
        </button>{" "}
        <button
          onClick={() => {
            localStorage.removeItem(RESUME_KEY);
            location.reload();
          }}
        >
          Начать заново (сохранения в меню останутся) / Start over (menu saves are kept)
        </button>
        <pre className="error" style={{ whiteSpace: "pre-wrap", marginTop: 16 }}>{String(this.state.err.stack ?? this.state.err.message).slice(0, 2000)}</pre>
      </div>
    );
  }
}

createRoot(document.getElementById("root")!).render(
  <Crash>
    <App />
  </Crash>,
);
