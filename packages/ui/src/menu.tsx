// The right-hand column: everything he can do, as one menu with breadcrumbs.
// Root = what the phase offers; "her" = talk, touch, ask, by section; a group = one kind of action with many targets.
// Items are cards with a hotkey, a title and (where the texts have one) a line of explanation.
import { useEffect, useRef, useState } from "react";
import { isDayOff, HEAR, CAUGHT_STOP, CAUGHT_WATCH, REACT_APPROVE, REACT_STOP, REACT, DEAL, WISH, ALLOW, PERMIT, STANCE, DARE, ABOUT, PROMISE, PRESS, ANSWER, BED, TALK, TELL, bs, content, WAIT, PREP_WAIT, NIGHT_WAIT, STRIP, WIFE, HUSBAND, renderLog, toyForHim, shownCm, ALONE_DO, aloneNow } from "@tc/base";
import { CORE_ADVANCE, CORE_MOVE } from "@tc/core";
import type { Action, GameState } from "@tc/core";
import { engine } from "./game";
import type { Lang, T } from "./game";
import { actionLabel } from "./panels";

type Path = { at: "root" } | { at: "her"; sec: string | null } | { at: "group"; type: string };

const SECTION: Record<string, string> = {
  "base/night-act": "sex", "base/upstairs": "sex", "base/night-self": "sex", "base/night-decline": "sex",
  [STRIP]: "ask", "base/ask-outfit": "ask", "base/outfit-back": "ask",
  [TELL]: "allow", [ALLOW]: "allow", "base/directive": "want", "base/order": "ask", [WISH]: "want", [DARE]: "dare",
  "base/give": "ask", "base/cage": "ask", "base/kiss-after": "touch", "base/send-up": "dare", "base/shop-together": "chat",
  [ABOUT]: "about", [STANCE]: "about", [PROMISE]: "about", [PRESS]: "sex", "base/together": "chat",
};
// things that take the whole column until he answers, and things happening in front of him that he may answer
const REST = "base/rest";
const SITUATION = new Set<string>([ANSWER, PERMIT, DEAL, HEAR, CAUGHT_STOP, CAUGHT_WATCH, "base/watch", "base/look-react", "base/bath-answer", "base/hole"]);
const URGENT = new Set<string>([REACT_STOP, REACT_APPROVE, REACT, "base/door"]);
/** "May and may not", one kind of thing at a time. */
const ALLOW_GROUPS: [string, string[]][] = [
  ["touch", ["flirt", "hands_on_her", "kiss", "lap"]],
  ["sex", ["her_hand", "her_mouth", "his_mouth", "sex", "anal"]],
  ["cum", ["cum_mouth", "cum_face", "cum_body", "cum_inside"]],
];
/** Shown behind the money in the top bar and inside the phone, not here. */
const ELSEWHERE = new Set(["base/tip-share", "base/repay-debt", "base/call-wife", "base/phone-peek", "base/serve"]); // (an order is taken under the guest in the list)
const CLOTHES = new Set(["top", "skirt", "panties_aside", "panties_off", "naked"]);
const SECTIONS = ["chat", "touch", "sex", "ask", "want", "dare", "allow", "about"] as const;
const LETTERS = ["q", "w", "e", "r", "t", "y", "u", "i", "o", "p", "a", "s", "d", "f", "g", "h", "j", "k", "l"];
const sectionOf = (a: Action) => (a.type === TALK ? (a.payload?.group as string) : a.type === "base/night-act" && a.payload?.act === "kiss" ? "touch" : SECTION[a.type]);

/** "Clean up (60 min)" -> the title and "60m" for the right edge of the card. */
const splitDuration = (label: string): [string, string] => {
  const m = /^(.*?)\s*\((\d+)\s*(мин|min|ч|h)\.?\)\s*$/.exec(label);
  return m ? [m[1]!, `${m[2]}${m[3] === "ч" || m[3] === "h" ? "h" : "m"}`] : [label, ""];
};

const clip = (s: string, n = 64) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

function Item({ hot, title, sub, right, mark, onClick, tone, disabled }: { hot?: string; title: string; sub?: string; right?: string; mark?: string; onClick?: () => void; tone?: string; disabled?: boolean }) {
  return (
    <button className={`mitem${tone ? ` ${tone}` : ""}`} disabled={disabled} onClick={onClick}>
      {hot && <kbd>{hot}</kbd>}
      <span className="mi-body">
        <span className="mi-title">
          {title}
          {mark && <span className="mi-mark"> {mark}</span>}
        </span>
        {sub && <span className="mi-sub">{sub}</span>}
      </span>
      {right && <span className="mi-right">{right}</span>}
    </button>
  );
}

export function ActionMenu({ state, t, lang, act, open = false }: { state: GameState; t: T; lang: Lang; act(a: Action): void; open?: boolean }) {
  const [path, setPath] = useState<Path>({ at: "root" });
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  // where the menu stood on each step: stepping back in time puts it back there too
  const trail = useRef(new Map<number, Path>());
  const lastTurn = useRef(state.turn);
  useEffect(() => {
    if (state.turn < lastTurn.current) {
      const was = trail.current.get(state.turn);
      if (was) setPath(was);
      for (const k of [...trail.current.keys()]) if (k > state.turn) trail.current.delete(k);
    }
    lastTurn.current = state.turn;
  }, [state.turn]);
  // a new phase starts from the top of the menu: a section opened hours ago is not what he is doing now
  // ...and so does walking somewhere else
  const lastPhase = useRef(`${state.time.day}:${state.time.phase}:${state.where[HUSBAND]}`);
  useEffect(() => {
    const now = `${state.time.day}:${state.time.phase}:${state.where[HUSBAND]}`;
    if (now !== lastPhase.current && state.turn >= lastTurn.current) setPath({ at: "root" });
    lastPhase.current = now;
  }, [state.time.day, state.time.phase, state.where[HUSBAND]]);
  trail.current.set(state.turn, path);
  const b = bs(state);
  const phase = state.time.phase;
  const phaseKey = phase === "prep" && isDayOff(state) ? "dayoff" : phase; // [24.12] a day off is not "get the place ready to open"
  const all = engine.listActions(state).filter((a) => !ELSEWHERE.has(a.type));
  const isWait = (a: Action) => a.type === WAIT || a.type === PREP_WAIT || a.type === NIGHT_WAIT;
  // [01.12] watching everything: the waits come from the transparent view (what she does out of his sight is a scene too: 1/5/15, stops on a change)
  const waits = open ? engine.listActions({ ...state, mods: { ...state.mods, base: { ...b, viewAll: true } } }).filter(isWait) : all.filter(isWait);
  const advance = all.find((a) => a.type === CORE_ADVANCE);
  const bed = all.filter((a) => a.type === BED);
  // a company at the door is answered before anything else, like any question put to him
  // the company in the back room cannot be passed over: at the door and when they call for a round, it is the only thing on the screen
  const atDoor = (a: Action) => a.type === "base/group" && ["accept", "decline", "ignore", "send_her", "self"].includes(a.payload?.do as string);
  const answers = all.filter((a) => SITUATION.has(a.type) || atDoor(a));
  const urgent = all.filter((a) => URGENT.has(a.type));
  const withHer = all.filter((a) => sectionOf(a) !== undefined);
  const herSecs = SECTIONS.filter((g) => withHer.some((a) => sectionOf(a) === g));
  const herName = b.heroine.name ?? t("role.wife");
  const herNear = state.where[WIFE] === state.where[HUSBAND];
  // [01.12 playtest 70] working the floor is a row of durations like waiting, not a folder to open
  const works = all.filter((a) => a.type === "base/work");
  // [02.12 playtest 76] sleeping too: an hour, until something wakes him, till ten, till noon - one row
  const sleeps = all.filter((a) => a.type === "base/sleep");
  const other = all.filter((a) => a.type !== "base/work" && a.type !== "base/sleep" && !isWait(a) && a.type !== CORE_ADVANCE && a.type !== CORE_MOVE && a.type !== BED && a.type !== REST && !SITUATION.has(a.type) && !atDoor(a) && !URGENT.has(a.type) && sectionOf(a) === undefined);
  const rest = all.filter((a) => a.type === REST);
  const groups = [...other.reduce((map, a) => map.set(a.type, [...(map.get(a.type) ?? []), a]), new Map<string, Action[]>())];
  const direct = groups.filter(([, list]) => list.length < 3).flatMap(([, list]) => list);
  const folders = groups.filter(([, list]) => list.length >= 3);

  // where the menu really is: a section or a group that has just emptied falls back a level
  const here: Path =
    path.at === "her" ? (withHer.length === 0 ? { at: "root" } : path.sec && !herSecs.includes(path.sec as never) ? { at: "her", sec: null } : path) : path.at === "group" ? (folders.some(([type]) => type === path.type) ? path : { at: "root" }) : path;
  const back = () => setPath(here.at === "her" && here.sec ? { at: "her", sec: null } : { at: "root" });

  const label = (a: Action) => actionLabel(a, t, lang);
  // an explanation under the title, where the texts have one for this very action
  const hintOf = (a: Action): string | undefined => {
    const d = engine.actionDef(a.type)!.describe?.(a);
    const key = `${d?.key ?? engine.actionDef(a.type)!.labelKey}.hint`;
    const s = t(key);
    return s === key ? undefined : s;
  };
  const markOf = (a: Action): string | undefined => (a.type === WISH && b.wishes?.includes(a.payload?.id as string) ? t("ui.said.today") : undefined);

  // what the digits mean right now, top to bottom on the screen
  const sceneActs = bed.filter((a) => !a.payload?.to && !CLOTHES.has(a.payload?.do as string));
  // the long list of what they can do: the plain things, then folded blocks (content: intimacy.bedroom.menu)
  const MENU = content.intimacy.bedroom.menu;
  const groupIds = Object.keys(MENU.groups);
  const groupOf = (actId: string) => (MENU.main.includes(actId) ? null : (groupIds.find((g) => MENU.groups[g]!.includes(actId)) ?? groupIds[groupIds.length - 1]!));
  const switchAll = bed.filter((a) => a.payload?.to);
  const switchMain = switchAll.filter((a) => groupOf(a.payload!.to as string) === null);
  const sceneSwitch = [...switchMain, ...switchAll.filter((a) => openGroup !== null && groupOf(a.payload!.to as string) === openGroup)];
  const sceneClothes = bed.filter((a) => !a.payload?.to && CLOTHES.has(a.payload?.do as string));
  // "sex" is a long list: the plain things on top, the rest folded under "more"
  const isMore = (a: Action) => a.type === "base/night-act" && groupOf(a.payload?.act as string) !== null;
  const inSec = here.at === "her" && here.sec ? withHer.filter((a) => sectionOf(a) === here.sec && a.type !== TELL && a.type !== ALLOW) : [];
  const folded = here.at === "her" && here.sec === "sex" ? inSec.filter(isMore) : [];
  const listed: Action[] =
    answers.length > 0
      ? answers
      : bed.length > 0
        ? [...sceneActs, ...sceneSwitch, ...sceneClothes]
        : here.at === "her" && here.sec
          ? [...inSec.filter((a) => !folded.includes(a)), ...folded.filter((a) => groupOf(a.payload!.act as string) === openGroup)]
          : here.at === "group"
            ? (folders.find(([type]) => type === here.type)?.[1] ?? [])
            : [];
  const digitsFree = answers.length === 0 && bed.length === 0 && here.at === "root";
  // she is a room away and the door is right there: one card walks over
  const goToHer = !herNear ? all.find((a) => a.type === CORE_MOVE && a.actor === HUSBAND && a.payload?.to === state.where[WIFE]) : undefined;
  // root cards that take a letter: her, then the plain actions, then the folders
  const rootCards: (() => void)[] = [];
  // the stage after comes first on the screen, so it takes the first letters
  if (b.night?.rest) {
    for (const a of rest) rootCards.push(() => act(a));
    if (rest.length > 0 && herSecs.includes("sex")) rootCards.push(() => setPath({ at: "her", sec: "sex" }));
  }
  if (withHer.length > 0) rootCards.push(() => setPath({ at: "her", sec: null }));
  else if (goToHer) rootCards.push(() => act(goToHer));
  for (const a of direct) rootCards.push(() => act(a));
  for (const [type] of folders) rootCards.push(() => setPath({ at: "group", type }));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.ctrlKey || e.metaKey || e.altKey) return;
      const n = Number(e.key);
      const letter = LETTERS.indexOf(e.key.toLowerCase());
      if (e.key === "Escape" && here.at !== "root" && answers.length === 0 && bed.length === 0) back();
      else if (e.key === "Enter" && advance && answers.length === 0) act(advance);
      else if (n >= 1 && n <= 9) {
        if (digitsFree) {
          if (n <= waits.length) act(waits[n - 1]!);
        } else if (here.at === "her" && !here.sec && answers.length === 0 && bed.length === 0) {
          if (n <= herSecs.length) setPath({ at: "her", sec: herSecs[n - 1]! });
        } else if (n <= listed.length) act(listed[n - 1]!);
      } else if (letter >= 0 && digitsFree && letter < rootCards.length) rootCards[letter]!();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const num = (i: number) => (i < 9 ? String(i + 1) : undefined);
  const item = (a: Action, i: number, tone?: string) => {
    const [title, dur] = splitDuration(label(a));
    return <Item key={i} hot={num(i)} title={title} sub={hintOf(a)} right={dur} mark={markOf(a)} tone={tone} onClick={() => act(a)} />;
  };
  const crumbs = (...parts: string[]) => (
    <div className="crumbs2">
      <button className="crumb" onClick={() => setPath({ at: "root" })}>
        {t(`base.phase.${phaseKey}`)}
      </button>
      {parts.map((p, i) => (
        <span key={i}>
          <span className="sep">›</span>
          {i === parts.length - 1 ? <b>{p}</b> : <button className="crumb" onClick={back}>{p}</button>}
        </span>
      ))}
    </div>
  );
  const tail = (deep: boolean) => (
    <>
      <Item title={t("ui.menu.back")} hot="Esc" tone="quiet" onClick={back} />
      {deep && <Item title={t("ui.menu.never")} tone="quiet" onClick={() => setPath({ at: "root" })} />}
    </>
  );

  // --- she, a guest or the room wants an answer: nothing else until he gives one
  if (answers.length > 0) {
    // the line that asks the question; other things that happened on the same move are in the log, not here
    const turnLines = state.log.filter((e) => e.turn === state.turn && !e.tags?.includes("unseen"));
    // the company first: it is the one thing that cannot wait
    answers.sort((x, y) => Number(atDoor(y)) - Number(atDoor(x)));
    const kind = answers[0]!.type === ANSWER ? (answers[0]!.payload?.kind as string) : "";
    const asked = kind ? turnLines.filter((e) => e.key.startsWith(`log.approach.${kind}`)) : atDoor(answers[0]!) ? [...state.log].reverse().filter((e) => /^log\.group\.(arrive|wants|restless)/.test(e.key)).slice(0, 1) : [];
    const lines = asked.length > 0 ? asked.slice(-1) : turnLines.slice(-2);
    return (
      <div className="menu2">
        <div className="m-title warn">{t("ui.situation")}</div>
        <div className="m-context">{lines.length > 0 ? lines.map((e, i) => <p key={i}>{renderLog(e, t, lang)}</p>) : t("ui.her.came")}</div>
        {answers.map((a, i) => (
          <Item key={i} hot={num(i)} title={a.type === ANSWER ? t(`action.answer.${a.payload!.kind}.${a.payload!.say}`) : label(a)} onClick={() => act(a)} />
        ))}
      </div>
    );
  }

  // --- by himself behind a closed door: the column is the scene, like in bed
  const alone = all.filter((a) => a.type === ALONE_DO);
  if (alone.length > 0) {
    const al = aloneNow(state);
    return (
      <div className="menu2">
        <div className="m-title pink">{t("action.alone_do")}</div>
        {al && <div className="m-context">{al.toy ? t(`toy.${al.toy}`) : t("action.alone.hand")} · {al.turns * content.body.alone.steps.minutes} {t("ui.min")} · {Math.round(al.his)}%</div>}
        {alone.map((a, i) => item(a, i, a.payload?.do === "finish" ? "strong" : undefined))}
      </div>
    );
  }

  // --- in bed: the column is the scene
  if (bed.length > 0) {
    const sex = b.night?.sex;
    return (
      <div className="menu2">
        <div className="m-title pink">{herName}</div>
        {sex && (
          <div className="m-context">
            {t(`act.${sex.act}`)} · {sex.turns * content.body.bed.minutesPerTurn} {t("ui.min")}
            {["pegging", "dildo_him", "fisting_him", "prostate"].includes(sex.act) && (() => {
              // what is in him and how far his body has come: the size is shown as on every other screen
              const { toy } = toyForHim(state);
              const stretch = Math.round(b.husband.stretch);
              return <div className="small muted">{sex.act === "prostate" || !toy ? t("ui.bed.his_fingers", { stretch }) : t("ui.bed.his_toy", { toy: t(`toy.${toy.id}`), cm: shownCm(toy.size), stretch })}</div>;
            })()}
            {sex.asks && <div className="bad small">{sex.asks === "finish" ? t("ui.bed.asks.finish") : t("ui.bed.asks", { act: t(`act.${sex.asks}`) })}</div>}
          </div>
        )}
        {sceneActs.map((a, i) => item(a, i, a.payload?.do === "finish" ? "strong" : undefined))}
        {sceneSwitch.length > 0 && <div className="m-section">{t("ui.bed.switch")}</div>}
        {switchMain.map((a, i) => (
          <Item key={`s${i}`} hot={num(sceneActs.length + i)} title={t(`act.${a.payload!.to}`)} onClick={() => act(a)} />
        ))}
        {groupIds.map((g) => {
          const inG = switchAll.filter((a) => groupOf(a.payload!.to as string) === g);
          if (inG.length === 0) return null;
          return (
            <div key={g}>
              <Item title={`${t(`ui.bed.group.${g}`)} · ${inG.length}`} tone="quiet" right={openGroup === g ? "▾" : "▸"} onClick={() => setOpenGroup(openGroup === g ? null : g)} />
              {openGroup === g && inG.map((a, i) => <Item key={`g${i}`} hot={num(sceneActs.length + switchMain.length + i)} title={t(`act.${a.payload!.to}`)} onClick={() => act(a)} />)}
            </div>
          );
        })}
        {sceneClothes.length > 0 && <div className="m-section">{t("ui.bed.clothes")}</div>}
        <div className="m-chips">
          {sceneClothes.map((a, i) => (
            <button key={`c${i}`} className="chip" onClick={() => act(a)}>
              {label(a)}
            </button>
          ))}
        </div>
      </div>
    );
  }

  // --- her: sections, then one section
  if (here.at === "her") {
    if (!here.sec)
      return (
        <div className="menu2">
          {crumbs(herName)}
          <div className="m-context">{t(herNear ? "ui.ctx.near" : "ui.ctx.far", { name: herName, where: t(`loc.${state.where[HUSBAND]}`) })}</div>
          {herSecs.map((g, i) => (
            <Item key={g} hot={num(i)} title={t(`ui.her.sec.${g}`)} sub={t(`ui.her.sec.${g}.hint`)} onClick={() => setPath({ at: "her", sec: g })} />
          ))}
          {tail(false)}
        </div>
      );
    const sec = here.sec;
    return (
      <div className="menu2">
        {crumbs(herName, t(`ui.her.sec.${sec}`))}
        <div className="m-context">{t(`ui.her.sec.${sec}.hint`)}</div>
        {sec === "allow" && (
          <div className="stack sub">
            <div className="m-section">{t("ui.allow.g.looks")}</div>
            {withHer.filter((a) => a.type === WISH && ["dress_bold", "cover_up"].includes(a.payload?.id as string)).map((a, i) => (
              <div key={`w${i}`} className="tell-row">
                <span>
                  {label(a)}
                  {markOf(a) && <span className="mi-mark"> {markOf(a)}</span>}
                </span>
                <button onClick={() => act(a)}>{t("ui.tell.say")}</button>
              </div>
            ))}
            {ALLOW_GROUPS.map(([g, ids]) => (
              <div key={g} className="stack sub">
                <div className="m-section">{t(`ui.allow.g.${g}`)}</div>
                {content.terms.items.filter((it) => ids.includes(it.id)).map((it) => {
              const now = b.perm?.[it.id];
              return (
                <div key={it.id} className="tell-row">
                  <span>
                    {t(`item.${it.id}`)}
                    {now && <span className="mi-mark"> {t(now === "allow" ? "ui.said.allow" : "ui.said.forbid")}</span>}
                  </span>
                  <button className={now === "allow" ? "on" : ""} disabled={now === "allow"} onClick={() => act({ type: ALLOW, payload: { item: it.id, say: "allow" } })}>
                    {t("ui.tell.allow")}
                  </button>
                  <button className={`deny${now === "forbid" ? " on" : ""}`} disabled={now === "forbid"} onClick={() => act({ type: ALLOW, payload: { item: it.id, say: "forbid" } })}>
                    {t("ui.tell.forbid")}
                  </button>
                </div>
              );
            })}
              </div>
            ))}
            <div className="muted small">{t("ui.allow.groups")}</div>
            {[...new Set(withHer.filter((a) => a.type === TELL).map((a) => a.payload!.group as string))].map((g) => (
              <div key={g} className="tell-row">
                <span>{t(`tell.${g}`)}</span>
                <button onClick={() => act({ type: TELL, payload: { group: g, say: "allow" } })}>{t("ui.tell.allow")}</button>
                <button className="deny" onClick={() => act({ type: TELL, payload: { group: g, say: "forbid" } })}>
                  {t("ui.tell.forbid")}
                </button>
              </div>
            ))}
          </div>
        )}
        {listed.filter((a) => !folded.includes(a)).map((a, i) => item(a, i))}
        {groupIds.map((g) => {
          const inG = folded.filter((a) => groupOf(a.payload!.act as string) === g);
          if (inG.length === 0) return null;
          return (
            <div key={g}>
              <Item title={`${t(`ui.bed.group.${g}`)} · ${inG.length}`} tone="quiet" right={openGroup === g ? "▾" : "▸"} onClick={() => setOpenGroup(openGroup === g ? null : g)} />
              {openGroup === g && inG.map((a, i) => item(a, listed.length - inG.length + i))}
            </div>
          );
        })}
        {tail(true)}
      </div>
    );
  }

  // --- one kind of action with many targets
  if (here.at === "group") {
    const title = t(engine.actionDef(here.type)!.labelKey);
    return (
      <div className="menu2">
        {crumbs(title)}
        {listed.map((a, i) => item(a, i))}
        {tail(false)}
      </div>
    );
  }

  // --- root: what this phase offers
  let letter = 0;
  const hot = () => (letter < LETTERS.length ? LETTERS[letter++]!.toUpperCase() : undefined);
  return (
    <div className="menu2">
      <div className="m-title">{t(`base.phase.${phaseKey}`)}</div>
      <div className="muted small m-hint">
        {phase === "prep" && b.day?.busy ? t("ui.busy", { what: t(`day.${b.day.busy.id}`), minutes: b.day.busy.left }) : t(`ui.act.hint.${phaseKey}`)}
      </div>
      {urgent.length > 0 && <div className="m-section warn">{t(b.encounter && state.where[HUSBAND] !== b.encounter.loc ? "ui.urgent.away" : "ui.urgent")}</div>}
      {urgent.length > 0 && b.reaction && (() => {
        // the line it started with: what she and the guest are doing right now, under the header and above the answers
        const line = [...state.log].reverse().find((e) => e.key.startsWith(`log.act.${b.reaction!.act}.`) && !e.tags?.includes("unseen"));
        return line ? <div className="m-context"><p>{renderLog(line, t, lang)}</p></div> : null;
      })()}
      {urgent.map((a, i) => (
        <Item key={`u${i}`} tone="strong" title={label(a)} onClick={() => act(a)} />
      ))}
      {waits.length > 0 && (
        <div className="mwait">
          <div className="mi-title">{t("ui.wait")}</div>
          <div className="mi-sub">{t(phase === "shift" ? "ui.wait.hint" : phase === "night" ? "ui.wait.hint.night" : "ui.wait.hint.day")}</div>
          <div className="mwait-row">
            {waits.map((a, i) => (
              <button key={i} className={a.payload?.until ? "wide" : ""} onClick={() => act(a)}>
                <kbd>{i + 1}</kbd>
                {label(a)}
              </button>
            ))}
          </div>
        </div>
      )}
      {sleeps.length > 0 && (
        <div className="mwait">
          <div className="mi-title">{t("action.sleep")}</div>
          <div className="mi-sub">{t("ui.sleep.hint")}</div>
          <div className="mwait-row">
            {sleeps.map((z, i) => (
              <button key={i} className={z.payload?.until === "event" ? "wide" : ""} onClick={() => act(z)}>
                {z.payload?.hours ? t("ui.sleep.hour") : z.payload?.until === "event" ? t("ui.sleep.event") : t("ui.sleep.till", { hour: z.payload!.until as number })}
              </button>
            ))}
          </div>
        </div>
      )}
      {works.length > 0 && (
        <div className="mwait">
          <div className="mi-title">{t("action.work")}</div>
          <div className="mi-sub">{t("ui.work.hint")}</div>
          <div className="mwait-row">
            {works.map((w, i) => (
              <button key={i} className={w.payload?.until ? "wide" : ""} onClick={() => act({ ...w, payload: { ...w.payload, ...(open ? { all: 1 } : {}) } })}>
                {w.payload?.until ? t("ui.work.until") : t("ui.minutes", { n: w.payload!.minutes as number })}
              </button>
            ))}
          </div>
        </div>
      )}
      {rest.length > 0 && b.night?.rest && (
        <div>
          <div className="m-section">{t("ui.rest.title")}</div>
          <div className="m-context small">
            {t(b.night.rest.his && b.night.rest.hers ? "ui.rest.both" : b.night.rest.his ? "ui.rest.his" : b.night.rest.hers ? "ui.rest.hers" : "ui.rest.none")}
            {b.night.rest.wants && <div className="bad">{t("ui.rest.wants", { act: t(`act.${b.night.rest.wants}`) })}</div>}
          </div>
          {rest.map((a, i) => (
            <Item key={`r${i}`} hot={hot()} tone={a.payload?.do === "give" ? "strong" : undefined} title={label(a)} onClick={() => act(a)} />
          ))}
          {herSecs.includes("sex") && <Item hot={hot()} title={t("ui.rest.again")} sub={t("ui.rest.again.hint")} right="›" onClick={() => setPath({ at: "her", sec: "sex" })} />}
          <div className="muted small">{t("ui.rest.sleep")}</div>
        </div>
      )}
      {withHer.length > 0 ? (
        <Item hot={hot()} tone="her" title={herName} sub={t(herNear ? "ui.her.card.near" : "ui.her.card.far")} onClick={() => setPath({ at: "her", sec: null })} />
      ) : (
        !herNear &&
        (goToHer ? (
          <Item hot={hot()} tone="her" title={t("ui.her.walk", { name: herName, where: t(`loc.${state.where[WIFE]}`) })} sub={t("ui.her.walk.hint")} onClick={() => act(goToHer)} />
        ) : (
          <Item tone="her" disabled title={herName} sub={t("ui.her.far", { name: herName, where: t(`loc.${state.where[WIFE]}`) })} />
        ))
      )}
      {(direct.length > 0 || folders.length > 0) && <div className="m-section">{t(`ui.todo.${phaseKey}`)}</div>}
      {direct.map((a, i) => {
        const [title, dur] = splitDuration(label(a));
        return <Item key={`d${i}`} hot={hot()} title={title} sub={hintOf(a)} right={dur} onClick={() => act(a)} />;
      })}
      {folders.map(([type, list]) => (
        <Item key={type} hot={hot()} title={t(engine.actionDef(type)!.labelKey)} sub={clip(list.map((a) => splitDuration(label(a))[0]).join(" · "))} right={`${list.length} ›`} onClick={() => setPath({ at: "group", type })} />
      ))}
      {advance && (
        <button className="primary madvance" onClick={() => act(advance)}>
          <kbd>↵</kbd> {phase === "night" ? t("action.sleep.default", { hour: content.day.rhythm.wake[0]! }) : phase === "prep" ? (isDayOff(state) ? t("action.wait.evening", { hour: content.day.world.dayOff.until }) : t("action.wait.opening", { hour: content.balance.shift.opensAt })) : label(advance)}
        </button>
      )}
    </div>
  );
}
