// Castle screen, step 1. Reads the state, sends actions; keeps nothing of the game itself.
// Layout (B-25, B-29): heroines are the pictures - one big and three smaller; he is never the main picture. Map is a plan from above (R-1).
import { createEngine, createTranslator, loadGame, saveGame, type Action, type GameState } from "@tc/core";
import { castleMod, castleRu, cs, desireWord, favorWord, focusOrder, HERO, HEROINES, moodWord, ROOMS, type HeroineId } from "@tc/castle";
import { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";

const engine = createEngine([castleMod]);
const tr = createTranslator({ ru: [castleRu] }, "ru", "ru");
/** Params that are themselves text keys (room names) are translated on the way. */
const t = (key: string, params?: Record<string, string | number>) => tr(key, params && Object.fromEntries(Object.entries(params).map(([k, v]) => [k, typeof v === "string" && v in castleRu ? tr(v) : v])));
const SAVE = "castle_save_v1";
const clock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const label = (a: Action) => {
  const d = engine.actionDef(a.type)!;
  const got = d.describe?.(a);
  return got ? t(got.key, got.params) : t(d.labelKey);
};

function start(): GameState {
  try {
    const raw = localStorage.getItem(SAVE);
    if (raw) return loadGame(raw, [castleMod]).state;
  } catch {
    /* a broken or old save: start anew */
  }
  return engine.init((Date.now() % 100000) + 1);
}

const CELL = 34;
function CastleMap({ state, go }: { state: GameState; go: (room: string) => void }) {
  const who = (room: string) => [HERO, ...HEROINES].filter((id) => state.where[id] === room);
  return (
    <svg className="map" viewBox={`-4 -4 ${16 * CELL + 8} ${10 * CELL + 8}`}>
      {ROOMS.map((r) => {
        const [x, y, w, h] = r.rect;
        const here = state.where[HERO] === r.id;
        return (
          <g key={r.id} className={`room ${r.cls}${here ? " here" : ""}`} onClick={() => go(r.id)}>
            <rect x={x * CELL} y={y * CELL} width={w * CELL} height={h * CELL} rx={3} />
            <text x={x * CELL + 5} y={y * CELL + 13} className="rname">{t(`room.${r.id}`)}</text>
            {who(r.id).map((id, i) => (
              <g key={id} transform={`translate(${x * CELL + 14 + (i % 4) * 22}, ${y * CELL + 30 + Math.floor(i / 4) * 22})`}>
                <circle r={9} className={`dot ${id}`} />
                <text textAnchor="middle" y={4} className="dotname">{id === HERO ? "Я" : t(`name.${id}`)[0]}</text>
              </g>
            ))}
          </g>
        );
      })}
    </svg>
  );
}

function Card({ state, id, big, numbers, onClick }: { state: GameState; id: HeroineId; big?: boolean; numbers: boolean; onClick?: () => void }) {
  const h = cs(state).her[id];
  return (
    <div className={`card ${id}${big ? " big" : ""}`} onClick={onClick}>
      <div className="pic"><span>{t(`name.${id}`)}</span>{big && <small>{t("ui.pic")}</small>}</div>
      <div className="meta">
        <b>{t(`name.${id}`)}</b> <i>{t(`role.${id}`)}</i>
        <div>{t(`room.${state.where[id]}`)} - {t(`doing.${h.doing}`)}</div>
        <div className="words">{t(`desire.${desireWord(h.desire)}`)}, {t(`mood.${moodWord(h.mood)}`)}{big ? `, ${t(`favor.${favorWord(h.favor)}`)}` : ""}</div>
        {numbers && <div className="num">желание {Math.round(h.desire)} - настроение {Math.round(h.mood)} - {t("ui.power")} {h.power} - благосклонность {h.favor}</div>}
      </div>
    </div>
  );
}

function App() {
  const [state, setState] = useState<GameState>(start);
  const [pick, setPick] = useState<HeroineId | null>(null);
  const [numbers, setNumbers] = useState(() => localStorage.getItem("castle_numbers") === "1");
  const S = cs(state);
  const actions = useMemo(() => engine.listActions(state), [state]);
  useEffect(() => {
    try { localStorage.setItem(SAVE, saveGame(state, engine)); } catch { /* no storage */ }
  }, [state]);
  const act = (a: Action) => { setPick(null); setState((s) => engine.dispatch(s, a)); };
  const order = focusOrder(state);
  // a question from a heroine always takes the big picture; otherwise the one the player clicked, otherwise the focus order
  const first = S.prompt?.kind === "approach" ? S.prompt.who : pick ?? order[0]!;
  const rest = order.filter((id) => id !== first);
  const goTo = (room: string) => { const a = actions.find((x) => x.type === "castle/go" && x.payload!.to === room); if (a) act(a); };
  const main = actions.filter((a) => a.type !== "castle/go");
  const moves = actions.filter((a) => a.type === "castle/go");
  const p = S.prompt;
  return (
    <div className="app">
      <header>
        <b>{t("ui.day", { day: state.time.day })}, {clock(state.time.minute)}</b>
        <span>{t("ui.coin")}: {S.hero.coin}</span>
        <span>{t("ui.name")}: {Math.round(S.hero.name)}</span>
        <span className="bar" title={`${Math.round(S.hero.arousal)}`}>{t("ui.arousal")} <em><i style={{ width: `${Math.min(100, S.hero.arousal)}%` }} className={S.hero.arousal > 40 ? "hot" : ""} /></em> {Math.round(S.hero.arousal)}</span>
        <span>{t("ui.dry")}: {S.hero.daysDry}</span>
        <span className="grow" />
        <label><input type="checkbox" checked={numbers} onChange={(e) => { setNumbers(e.target.checked); localStorage.setItem("castle_numbers", e.target.checked ? "1" : "0"); }} /> {t("ui.numbers")}</label>
        <button onClick={() => { if (confirm("Начать заново?")) setState(engine.init((Date.now() % 100000) + 1)); }}>{t("ui.new")}</button>
      </header>
      <main>
        <section className="stage">
          <div className="pics">
            <Card state={state} id={first} big numbers={numbers} />
            <div className="small">{rest.slice(0, 3).map((id) => <Card key={id} state={state} id={id} numbers={numbers} onClick={() => setPick(id)} />)}</div>
          </div>
          {rest[3] && <div className="fifth" onClick={() => setPick(rest[3]!)}>{t(`name.${rest[3]}`)}: {t(`room.${state.where[rest[3]]}`)} - {t(`doing.${S.her[rest[3]].doing}`)}</div>}
          <div className="say">
            {p?.kind === "approach" && <p className="her">{t(`prompt.approach.${p.who}`)}{p.during ? ` ${t("prompt.during")}` : ""}</p>}
            {p?.kind === "report" && p.lines.map((l, i) => <p key={i}>{t(l.key, l.params)}</p>)}
            {!p && S.hero.task && <p className="dim">{t("ui.task", { minutes: S.hero.task.left })}</p>}
          </div>
          <div className="acts">{main.map((a, i) => <button key={i} className={a.type === "castle/ok" || a.type === "castle/answer" ? "primary" : ""} onClick={() => act(a)}>{label(a)}</button>)}</div>
        </section>
        <aside>
          <CastleMap state={state} go={goTo} />
          {moves.length > 0 && <div className="go"><b>{t("ui.go")}:</b> {moves.map((a, i) => <button key={i} onClick={() => act(a)}>{label(a)}</button>)}</div>}
          <div className="log"><b>{t("ui.log")}</b>{[...state.log].reverse().slice(0, 40).map((l, i) => <p key={i}><small>д{l.day} {clock(l.minute)}</small> {t(l.key, l.params)}</p>)}</div>
        </aside>
      </main>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
