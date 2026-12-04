// Castle screen, step 1. Reads the state, sends actions; keeps nothing of the game itself.
// Layout (B-25, B-29): heroines are the pictures - one big and three smaller; he is never the main picture. Map is a plan from above (R-1).
import { createEngine, createTranslator, loadGame, saveGame, type Action, type GameState } from "@tc/core";
import { castleMod, castleRu, clauseDef, cs, desireWord, favorWord, focusOrder, HERO, HEROINES, moodWord, ROOMS, type HeroineId } from "@tc/castle";
import { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";

const engine = createEngine([castleMod]);
const tr = createTranslator({ ru: [castleRu] }, "ru", "ru");
/** Params that are themselves text keys (room names) are translated on the way. */
const t = (key: string, params?: Record<string, string | number>) => tr(key, params && Object.fromEntries(Object.entries(params).map(([k, v]) => [k, typeof v === "string" && v in castleRu ? tr(v) : v])));
const SAVE = "castle_save_v3";
const clock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const label = (a: Action) => {
  const d = engine.actionDef(a.type)!;
  const got = d.describe?.(a);
  return got ? t(got.key, got.params) : t(d.labelKey);
};

const newGame = (contract: string) => engine.init((Date.now() % 100000) + 1, { contract });
function start(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE);
    if (raw) return loadGame(raw, [castleMod]).state;
  } catch {
    /* a broken or old save: start anew */
  }
  return null;
}

/** N-1: the new game screen - for now only the choice of the starting contract. */
function Start({ go }: { go: (s: GameState) => void }) {
  return (
    <div className="startscreen">
      <h1>Замок</h1>
      <p>{t("ui.start")}</p>
      {["clean", "living", "heel"].map((p) => <button key={p} className="primary" onClick={() => go(newGame(p))}>{t(`ui.start.${p}`)}</button>)}
    </div>
  );
}

/** K-0, K-9: the contract as the document they wrote themselves; its history lives in the margins. Power is seen through these pages (S-14). */
function Contract({ state, actions, act, numbers, close }: { state: GameState; actions: Action[]; act: (a: Action) => void; numbers: boolean; close: () => void }) {
  const S = cs(state), C = S.contract;
  const day = (m: number) => Math.floor(m / 1440) + 1;
  const strike = (her: string, id: string) => actions.find((a) => a.type === "castle/strike" && a.payload!.her === her && a.payload!.clause === id);
  const line = (c: (typeof C.clauses)[number], i: number) => {
    const a = strike(c.her, c.id);
    return (
      <li key={`${c.her}-${c.id}-${i}`} className={c.mode}>
        {t(`clause.${c.id}.text`, { name: `name.${c.her}` })}{c.until ? <small> ({t("ui.until", { day: day(c.until) })})</small> : null}
        {a && <button className="mini" onClick={() => act(a)} title={label(a)}>вычеркнуть ({a.payload && clauseDef(c.id).w * 4})</button>}
      </li>
    );
  };
  const acts = C.clauses.filter((c) => clauseDef(c.id).kind === "act"), rules = C.clauses.filter((c) => clauseDef(c.id).kind === "rule");
  const asks = actions.filter((a) => a.type === "castle/ask"), breather = actions.find((a) => a.type === "castle/breather");
  return (
    <div className="overlay" onClick={close}>
      <div className="parchment" onClick={(e) => e.stopPropagation()}>
        <button className="closeb" onClick={close}>{t("ui.close")}</button>
        <div className="doc">
          <h1>{t("ui.contract.title")}</h1>
          <h2>{t("ui.contract.nights")}</h2>
          <ul>{HEROINES.map((h) => <li key={h}>{C.nights[h] ? t("nights.n", { name: `name.${h}`, n: C.nights[h] }) : t("nights.0", { name: `name.${h}` })}</li>)}</ul>
          <h2>{t("ui.contract.access")}</h2>
          <ul>{HEROINES.map((h) => <li key={h}>{t(`access.${C.access[h]}`, { name: `name.${h}` })}</li>)}</ul>
          <h2>{t("ui.contract.acts")}</h2>
          {HEROINES.map((h) => (
            <div key={h} className="her">
              <h3>{t(`name.${h}`)} <small>{t(`favor.${favorWord(S.her[h].favor)}`)}{numbers ? ` - ${t("ui.favor")} ${S.her[h].favor}, ${t("ui.power")} ${S.her[h].power}` : ""}</small></h3>
              <ul>
                {acts.filter((c) => c.her === h).map(line)}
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
          {asks.map((a, i) => <button key={i} className="mini wide" onClick={() => act(a)}>{label(a)}</button>)}
        </div>
      </div>
    </div>
  );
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
  const [state, setState] = useState<GameState | null>(start);
  return state ? <Game state={state} setState={setState} /> : <Start go={setState} />;
}

function Game({ state, setState }: { state: GameState; setState: (f: GameState | null | ((s: GameState | null) => GameState | null)) => void }) {
  const [showContract, setShowContract] = useState(false);
  const [pick, setPick] = useState<HeroineId | null>(null);
  const [numbers, setNumbers] = useState(() => localStorage.getItem("castle_numbers") === "1");
  const S = cs(state);
  const actions = useMemo(() => engine.listActions(state), [state]);
  useEffect(() => {
    try { localStorage.setItem(SAVE, saveGame(state, engine)); } catch { /* no storage */ }
  }, [state]);
  const act = (a: Action) => { setPick(null); setState((s) => (s ? engine.dispatch(s, a) : s)); };
  const order = focusOrder(state);
  // a question from a heroine always takes the big picture; otherwise the one the player clicked, otherwise the focus order
  const sc = S.scene;
  const first = sc ? sc.who : S.prompt?.kind === "approach" || S.prompt?.kind === "offer" ? S.prompt.who : pick ?? order[0]!;
  const herWord = (v: number) => (v < 30 ? "cool" : v < 60 ? "warm" : v < 85 ? "hot" : "peak");
  const rest = order.filter((id) => id !== first);
  const goTo = (room: string) => { const a = actions.find((x) => x.type === "castle/go" && x.payload!.to === room); if (a) act(a); };
  const main = actions.filter((a) => !["castle/go", "castle/strike", "castle/ask", "castle/breather"].includes(a.type));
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
        <button onClick={() => setShowContract(true)}>{t("ui.contract")}</button>
        <button onClick={() => { if (confirm("Начать заново?")) { localStorage.removeItem(SAVE); setState(null); } }}>{t("ui.new")}</button>
      </header>
      <main>
        <section className="stage">
          <div className="pics">
            <Card state={state} id={first} big numbers={numbers} />
            <div className="small">{rest.slice(0, 3).map((id) => <Card key={id} state={state} id={id} numbers={numbers} onClick={() => setPick(id)} />)}</div>
          </div>
          {rest[3] && <div className="fifth" onClick={() => setPick(rest[3]!)}>{t(`name.${rest[3]}`)}: {t(`room.${state.where[rest[3]]}`)} - {t(`doing.${S.her[rest[3]].doing}`)}</div>}
          {sc && (
            <div className="scenebar">
              <b>{sc.act === "talk" ? "..." : t(`clause.${sc.act}`)}</b>
              <span>{t(`ui.scene.lead.${sc.lead}`)}</span>
              <span>{t("ui.scene.time", { minutes: S.now - sc.started })}</span>
              <span className="bar wide">{t("ui.arousal")} <em><i style={{ width: `${Math.min(100, S.hero.arousal)}%` }} className={S.hero.arousal >= 85 ? "hot" : ""} /><u /></em>{sc.phase === "edge" ? ` ${t("ui.scene.edge")}!` : ""}</span>
              <span>{t("ui.scene.her")}: {t(`her.${herWord(sc.her)}`)}{numbers ? ` (${Math.round(sc.her)})` : ""}</span>
              {sc.soft > 0 && <span className="dim">{t("ui.scene.soft")}</span>}
              {sc.others.map((o) => <span key={o}>{t("ui.scene.with", { name: `name.${o}` })}</span>)}
            </div>
          )}
          <div className="say">
            {sc && !p && sc.lines.map((l, i) => <p key={`s${i}`}>{t(l.key, l.params)}</p>)}
            {sc && p?.kind === "offer" && sc.lines.map((l, i) => <p key={`o${i}`} className="dim">{t(l.key, l.params)}</p>)}
            {p?.kind === "approach" && <p className="her">{t(`prompt.approach.${p.who}`)}{p.during ? ` ${t("prompt.during")}` : ""}</p>}
            {p?.kind === "offer" && <p className="her">{t(`offer.${p.why}.${p.who}`, { clause: `clause.${p.clause}` })}</p>}
            {p?.kind === "report" && p.lines.map((l, i) => <p key={i}>{t(l.key, l.params)}</p>)}
            {!p && !sc && S.hero.task && <p className="dim">{t("ui.task", { minutes: S.hero.task.left })}</p>}
          </div>
          <div className="acts">{main.map((a, i) => <button key={i} className={["castle/ok", "castle/answer", "castle/offer"].includes(a.type) || (a.type === "castle/scene" && ["go", "done"].includes(a.payload!.do as string)) ? "primary" : ""} onClick={() => act(a)}>{label(a)}</button>)}</div>
        </section>
        <aside>
          <CastleMap state={state} go={goTo} />
          {moves.length > 0 && <div className="go"><b>{t("ui.go")}:</b> {moves.map((a, i) => <button key={i} onClick={() => act(a)}>{label(a)}</button>)}</div>}
          <div className="log"><b>{t("ui.log")}</b>{[...state.log].reverse().slice(0, 40).map((l, i) => <p key={i}><small>д{l.day} {clock(l.minute)}</small> {t(l.key, l.params)}</p>)}</div>
        </aside>
      </main>
      {showContract && <Contract state={state} actions={actions} act={act} numbers={numbers} close={() => setShowContract(false)} />}
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
