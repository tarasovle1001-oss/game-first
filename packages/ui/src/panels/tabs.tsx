import { shownCm, dishLevel, catName } from "@tc/base";
import { cagedDays, confidenceOf, dryOf, fameOf, fameTier, trustOf, himOf, worryOf, bs, clockText, content, expectLevel, fitOf, toneOf, permOf, sizeStage, HUSBAND, patronName, renderParams, WIFE, husbandSees, sizeClass, actOf } from "@tc/base";
import type { Patron } from "@tc/base";
import type { Action } from "@tc/core";
import { engine } from "../game";
import type { Lang, T } from "../game";
import { Bar, Common } from "./common";
import { WhyLine } from "./scene";

/** The running count: what the place is known for, and who she has been with. */
export function StatsTab({ state, t, lang, open }: Common) {
  const b = bs(state);
  const tally = b.tally;
  const partners = Object.entries(tally?.partners ?? {}).sort((x, y) => y[1] - x[1]);
  const acts = Object.entries(tally?.acts ?? {}).sort((x, y) => y[1] - x[1]);
  const who = (id: string) => (id === HUSBAND ? t("ui.memory.you") : b.patrons[id] ? patronName(b.patrons[id]!.name, lang) : t("ui.memory.someone"));
  return (
    <div>
      <div className="cap">{t("ui.stats.axes")}</div>
      <Bar label={t("ui.stats.service")} value={b.reputation} tone="green" />
      <Bar label={t("ui.stats.fame")} value={fameOf(state)} />
      <Bar label={t("ui.stats.scandal")} value={b.gossip} tone="amber" />
      <div className="muted small">{t(`fame.${fameTier(state)}`)}</div>
      <div className="cap gap">{t("ui.stats.total")}</div>
      {!tally && <div className="muted small">{t("ui.stats.none")}</div>}
      {tally && <div className="small">{t("ui.stats.you", { n: tally.partners[HUSBAND] ?? 0 })}</div>}
      {tally && !open && <div className="muted small">{t("ui.stats.hidden")}</div>}
      {tally && open && (
        <>
          <div className="small">{t("ui.stats.sum", { n: partners.reduce((s, [, n]) => s + n, 0), men: partners.filter(([id]) => id !== HUSBAND).length, came: tally.came })}</div>
          <div className="cap gap">{t("ui.stats.partners")}</div>
          <div className="rows">
            {partners.slice(0, 12).map(([id, n]) => (
              <span key={id} className="row">
                {who(id)} <b>{n}</b>
              </span>
            ))}
          </div>
          <div className="cap gap">{t("ui.stats.acts")}</div>
          <div className="rows">
            {acts.slice(0, 16).map(([id, n]) => (
              <span key={id} className="row">
                {t(`act.${id}`)} <b>{n}</b>
              </span>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/** What he has told or shown her, and what she has made of it. */
export function Expectations({ state, t, lang }: Common) {
  const b = bs(state);
  const known = Object.entries(b.expect)
    .filter(([, v]) => Math.abs(v) >= 15)
    .map(([id, v]) => ({ id, v, ...expectLevel(v), tier: actOf(id)?.tier ?? 0 }))
    .sort((a, c) => a.tier - c.tier);
  // one line per how sure she is, and acts that make up one "thing" (hands on her, her mouth...) said as that thing
  const list = (side: "allow" | "deny") => {
    const items = known.filter((k) => k.side === side);
    if (items.length === 0) return null;
    const lines = (["knows", "suspects", "vague"] as const)
      .map((sure) => {
        const ids = new Set(items.filter((k) => k.sure === sure).map((k) => k.id));
        const words: string[] = [];
        for (const it of content.terms.items) {
          const acts = (it.acts ?? []).filter((a) => ids.has(a));
          if (acts.length >= 2 && acts.length === (it.acts ?? []).length) {
            words.push(t(`item.${it.id}`));
            for (const a of acts) ids.delete(a);
          }
        }
        for (const id of items.filter((k) => ids.has(k.id)).map((k) => k.id)) words.push(t(`act.${id}`));
        return { sure, words };
      })
      .filter((l) => l.words.length > 0);
    return (
      <>
        <div className="cap gap">{t(`ui.thinks.${side}`)}</div>
        {lines.map((l) => (
          <div key={l.sure} className="thinks">
            <span className="muted small">{t(`ui.sure.${l.sure}`)}:</span> {l.words.join(", ")}
          </div>
        ))}
      </>
    );
  };
  return (
    <>
      <div className="cap gap">{t("ui.told")}</div>
      {b.told.length === 0 && <div className="muted small">{t("ui.told.none")}</div>}
      {[...b.told].reverse().slice(0, 5).map((x, i) => (
        <div key={i} className="thinks">
          {t(x.key, renderParams(x.params, t, lang))} <span className="muted small">({t("ui.day.short", { day: x.day })})</span>
        </div>
      ))}
      {list("allow")}
      {list("deny")}
    </>
  );
}

/** Her body and the two of you: the slow numbers. */
export function CoupleTab({ state, t, lang, open }: Common) {
  const b = bs(state);
  const h = b.heroine;
  const skills = Object.entries(h.skills).sort((a, c) => c[1] - a[1]);
  return (
    <div>
      <div className="cap">{t("ui.marriage")}</div>
      <Bar label={t("stat.desire")} value={h.marriage.desire} tone="pink" />
      <Bar label={t("stat.resent")} value={h.marriage.resent} tone="amber" />
      {(b.mode === "open" || b.power > 0) && <Bar label={t("ui.power")} value={b.power} />}
      {(b.power > 0 || (b.owes ?? 0) > 0) && <div className="muted small indent">{t("ui.tone", { tone: t(`ui.tone.${toneOf(state)}`), n: b.owes ?? 0 })}</div>}
      <div className="muted small">
        {t("ui.husband.line", { size: shownCm(b.husband.size), minutes: b.husband.minutes, style: t(`husband.style.${b.husband.style}`) })}
      </div>
      {(b.wishes?.length ?? 0) > 0 && (
        <div className="small">
          <span className="muted">{t("ui.wishes")}: </span>
          {b.wishes!.map((w) => t(`told.wish.${w}`)).join(" ")}
        </div>
      )}
      {(b.promises?.length ?? 0) > 0 && (
        <div className="small">
          <span className="muted">{t("ui.promises")}: </span>
          {b.promises!.map((p) => `${t(`promise.${p.kind}`)} (${t("ui.day", { day: p.due })})`).join(", ")}
        </div>
      )}
      {open && <Bar label={t("ui.trust")} value={trustOf(state)} />}
      <div className="cap">{t("ui.him")}</div>
      <Bar label={t("stat.energy")} value={himOf(state).energy} />
      <Bar label={t("stat.mood")} value={himOf(state).mood} tone="amber" />
      <Bar label={t("stat.arousal")} value={himOf(state).arousal} tone="pink" />
      <Bar label={t("stat.confidence")} value={confidenceOf(state)} tone="amber" />
      {dryOf(state) > 0 && <div className="small muted">{t("ui.him.dry", { n: dryOf(state) })}</div>}
      {cagedDays(state) !== null && <div className="small bad">{cagedDays(state) === 0 ? t("ui.him.caged.today") : t("ui.him.caged", { n: cagedDays(state)! })}</div>}
      {himOf(state).energy < content.day.rhythm.him.tiredBelow && <div className="small bad">{t("ui.him.tired")}</div>}
      {worryOf(state) > 0 && <div className="muted small">{t(`ui.worry.${worryOf(state)}`)}</div>}
      {b.husband.stretch > 0 && <Bar label={t("ui.his.stretch")} value={b.husband.stretch} />}
      {b.denied > 1 && <div className="muted small">{t("ui.denied", { n: b.denied })}</div>}
      {b.secretKnows && <div className="small bad">{t("ui.secret_knows")}</div>}
      <Expectations state={state} t={t} lang={lang} />
      {b.memories.some((m) => m.seen || open) && (
        <>
          <div className="cap gap">{t("ui.memories")}</div>
          <ul className="patrons">
            {[...b.memories]
              .reverse()
              .filter((m) => m.seen || open)
              .slice(0, 12)
              .map((m) => (
                <li key={m.id} className={`small${m.seen ? "" : " muted"}`}>
                  <span className="muted">{t("ui.day", { day: m.day })}</span> {t(m.key, renderParams(m.params, t, lang))}
                </li>
              ))}
          </ul>
        </>
      )}
      <div className="cap gap">{t("ui.things")}</div>
      <div className="muted small">
        {t("ui.things.outfits")}: {b.owned.map((id) => t(`outfit.${id}`)).join(", ")}
      </div>
      {b.upgrades.length > 0 && (
        <div className="muted small">
          {t("ui.things.cafe")}: {b.upgrades.map((id) => t(`upgrade.${id}`)).join(", ")}
        </div>
      )}
      <div className="cap gap">{t("ui.body")}</div>
      {(["vagina", "anus", "mouth"] as const).map((z) => (
        <div key={z}>
          <Bar label={t(`zone.${z}`)} value={h.body[z].stretch} />
          <div className="muted small indent">{t("ui.fit", { cm: Math.round(fitOf(state, z)), stage: sizeStage(fitOf(state, z)), perm: Math.round(content.body.fit[z].base + permOf(h.body[z]) * content.body.fit[z].perStretch) })}</div>
        </div>
      ))}
      {skills.length > 0 && (
        <>
          <div className="cap gap">{t("ui.skills")}</div>
          {skills.map(([id, v]) => (
            <Bar key={id} label={t(`act.${id}`)} value={v} />
          ))}
        </>
      )}
    </div>
  );
}

export function PatronRow({ p, t, lang }: { p: Patron; t: T; lang: Lang }) {
  const far = content.acts.filter((a) => (p.memory.acts[a.id] ?? 0) > 0).sort((a, c) => c.tier - a.tier)[0];
  return (
    <li>
      <div>
        <b>{patronName(p.name, lang)}</b> <span className={p.lender ? "bad" : "muted"}>{p.lender ? t("ui.lender") : t(`patron.type.${p.type}`)}</span>
        {p.regular && <span className="star">★</span>}
      </div>
      <div className="muted small">
        {t("ui.patron.line", { age: p.age, build: t(`patron.build.${p.build}`), approach: t(`patron.approach.${p.approach}`) })}
        {p.aim && ` · ${t(`patron.aim.${p.aim}`)}`}
        {p.rich && ` · ${t("patron.rich")}`}
      </div>
      <div className="muted small">
        {t("ui.patron.memory", { visits: p.memory.visits, interest: Math.round(p.memory.interest), affinity: Math.round(p.memory.affinity) })}
        {" · "}
        {far ? t("ui.patron.ladder", { act: t(`act.${far.id}`) }) : t("ui.patron.nothing")}
        {p.memory.sizeKnown && ` · ${t("ui.patron.size", { size: shownCm(p.size) })} (${t(`size.${sizeClass(p.size)}`)})`}
        {p.memory.orgasms > 0 && ` · ${t("ui.patron.came", { n: p.memory.orgasms })}`}
      </div>
    </li>
  );
}

export function GuestsTab({ state, t, lang, open, onAct }: Common & { onAct?(a: Action): void }) {
  const b = bs(state);
  // the order is taken where the guest is listed: a full orange plate when he can serve it himself right now
  const serves = onAct ? engine.listActions(state).filter((a) => a.type === "base/serve") : [];
  const present = b.shift?.visits ?? [];
  const regulars = Object.values(b.patrons)
    .filter((p) => p.regular && !present.some((v) => v.patron === p.id))
    .sort((a, c) => c.memory.interest - a.memory.interest);
  return (
    <div>
      {Object.keys(b.lodgers).length > 0 && (
        <>
          <div className="cap">{t("ui.zone.hotel")}</div>
          <ul className="patrons">
            {Object.entries(b.lodgers).map(([room, l]) => (
              <li key={room} className="muted small">
                {t(`loc.${room}`)}: <b>{b.patrons[l.patron] ? patronName(b.patrons[l.patron]!.name, lang) : "?"}</b>, {t("ui.nights", { n: l.nights })}
              </li>
            ))}
          </ul>
        </>
      )}
      {b.encounter && (open || husbandSees(state, b.encounter.loc)) && ((b.encounter.crowd?.length ?? 0) > 0 || (b.encounter.men?.length ?? 0) > 0) && (
        <div className="small bad">
          {[
            (b.encounter.men?.length ?? 0) > 0 ? t("ui.men", { names: b.encounter.men!.map((m) => (b.patrons[m.patron] ? patronName(b.patrons[m.patron]!.name, lang) : "?")).join(", ") }) : "",
            (b.encounter.crowd?.length ?? 0) > 0 ? t("ui.crowd", { n: b.encounter.crowd!.length }) : "",
          ]
            .filter(Boolean)
            .join(" · ")}
        </div>
      )}
      {b.shift?.group && (
        <div className="small">
          {t("ui.group", { n: b.shift.group.size, heat: Math.round(b.shift.group.heat) })}
          {b.shift.attend?.loc === (b.shift.group.sauna ? "cafe.sauna" : "cafe.lounge") ? ` · ${t("ui.group.her")}` : b.shift.group.wants !== undefined ? ` · ${t("ui.group.wants")}` : ""}
        </div>
      )}
      <div className="cap">{t("ui.patrons")}</div>
      <ul className="patrons">
        {present.length === 0 && <li className="muted">{t("ui.nobody")}</li>}
        {present.map((v) => (
          <div key={v.patron}>
            <PatronRow p={b.patrons[v.patron]!} t={t} lang={lang} />
            <div className="small muted" style={{ marginLeft: 8 }}>
              {b.encounter?.patron === v.patron ? t("ui.guest.withher") : v.served === 0 || v.sinceOrder >= content.balance.shift.orderEveryMinutes ? (
                (() => {
                  const serve = serves.find((a) => a.payload?.patron === v.patron);
                  // (the order is taken on the map, in the room he stands in - here it is only shown)
                  void serve;
                  return <span className="order-plate">{t("ui.guest.waiting")}</span>;
                })()
              ) : (
                t("ui.guest.served", { n: v.served })
              )}
            </div>
            {(v.waited > 0 || (b.patrons[v.patron]!.memory.tier >= 3 && (b.patrons[v.patron]!.likes?.length ?? 0) > 0)) && (
              <div className={`small ${v.waited >= content.balance.shift.maxWaitMinutes * 0.6 ? "bad" : "muted"}`} style={{ marginLeft: 8 }}>
                {v.waited > 0 ? t("ui.waits", { n: v.waited }) : ""}
                {v.waited > 0 && b.patrons[v.patron]!.memory.tier >= 3 && b.patrons[v.patron]!.likes?.length ? " · " : ""}
                {b.patrons[v.patron]!.memory.tier >= 3 && b.patrons[v.patron]!.likes?.length ? `${t("ui.likes")}: ${b.patrons[v.patron]!.likes!.map((a) => t(`act.${a}`)).join(", ")}` : ""}
              </div>
            )}
            {((v.crossed ?? 0) > 0 || b.encounter?.patron === v.patron || b.deal?.patron === v.patron) && (
              <div className="small bad" style={{ marginLeft: 8 }}>
                {[
                  (v.crossed ?? 0) > 0 ? t("ui.guest.crossed", { n: v.crossed! }) : "",
                  b.encounter?.patron === v.patron && (open || husbandSees(state, b.encounter.loc)) ? t("ui.guest.with", { n: (b.shift?.tick ?? 0) - b.encounter.startTick }) : "",
                  b.deal?.patron === v.patron ? t("ui.deal") : "",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </div>
            )}
            {/* [01.12 Alexey] his size, once she has had it in her hand or further: in the list, with an accent */}
            {b.patrons[v.patron]!.memory.tier >= 5 && (
              <div className="small size-tag" style={{ marginLeft: 8 }}>
                ♥ {b.patrons[v.patron]!.size} {lang === "ru" ? "см" : "cm"}
                {b.patrons[v.patron]!.size > b.husband.size ? ` (+${b.patrons[v.patron]!.size - b.husband.size})` : ""}
              </div>
            )}
            {((v.drunk ?? 0) >= 40 || (v.heat ?? 0) >= 40) && (
              <div className="small muted" style={{ marginLeft: 8 }}>
                {[(v.drunk ?? 0) >= 40 ? `${t("ui.guest.drunk")} ${Math.round(v.drunk ?? 0)}` : "", (v.heat ?? 0) >= 40 ? `${t("ui.guest.heat")} ${Math.round(v.heat ?? 0)}` : ""].filter(Boolean).join(" · ")}
              </div>
            )}
          </div>
        ))}
      </ul>
      {regulars.length > 0 && (
        <details className="fold">
          <summary className="cap gap">
            {t("ui.regulars")} · {regulars.length}
          </summary>
          <ul className="patrons">
            {regulars.map((p) => (
              <PatronRow key={p.id} p={p} t={t} lang={lang} />
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

/** Her recent answers. Without debug the player only gets what he could have witnessed. */
export function WhyTab({ state, t, lang, debug }: Common & { debug: boolean }) {
  const b = bs(state);
  const list = [...b.proposals].reverse().filter((p) => debug || p.seen);
  if (list.length === 0) return <p className="muted">{t("ui.why.none")}</p>;
  return (
    <div className="why-list">
      {list.map((p, i) => (
        <WhyLine key={`${p.day}-${p.tick}-${p.patron}-${i}`} record={p} state={state} t={t} lang={lang} open={debug} folded />
      ))}
    </div>
  );
}

/** Phone: what has reached the husband. Her threads show only what he has read (everything once it is open). */
export function PhoneTab({ state, t, lang, debug }: Common & { debug: boolean }) {
  const b = bs(state);
  const threads = Object.entries(b.phone.threads)
    .map(([other, list]) => ({ other, list: list.filter((m) => debug || m.seen) }))
    .filter((x) => x.list.length > 0);
  const unread = Object.values(b.phone.threads).flat().filter((m) => !m.seen).length;
  const name = (id: string) => (id === WIFE ? t("ui.phone.she") : id === HUSBAND ? t("ui.you") : b.patrons[id] ? patronName(b.patrons[id]!.name, lang) : "?");
  return (
    <div>
      <div className="cap">{t("ui.phone.hers")}</div>
      {unread > 0 && b.mode === "hidden" && <div className="muted small">{t("ui.phone.unread", { n: unread })}</div>}
      {threads.length === 0 && <p className="muted">{t("ui.phone.empty")}</p>}
      {threads.map(({ other, list }) => (
        <div key={other} className="thread">
          <div className="thread-title">
            {name(other)}
            {b.phone.expected.includes(other) && <span className="pill">{t("ui.phone.expected")}</span>}
          </div>
          {list.slice(-8).map((m, i, arr) => (
            <div key={i}>
              {/* [01.12 playtest 70] a thread reads by days: a divider when the day changes, who wrote it by the side it sits on */}
              {(i === 0 || arr[i - 1]!.day !== m.day) && <div className="sms-day">{t("ui.day", { day: m.day })}</div>}
              <div className={`sms ${m.from === WIFE ? "out" : "in"}${m.seen ? "" : " unseen"}`}>
                <span className="time">
                  {m.from === WIFE ? t("ui.phone.she") : name(m.from)} · {clockText(m.minute)}
                </span>
                {t(m.key, renderParams(m.params, t, lang))}
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/** [24.12] The quiet side of the house: the cellar, the dishes, the regulars with a story, the cat. */
export function HomeTab({ state, t }: Common) {
  const b = bs(state);
  const c = b.cellar;
  const ds = b.dishes;
  const rg = b.regulars;
  const cat = b.cat;
  const nm = (key: string) => ({ base: t(`cellar.base.${key.split("+")[0]}`), on: t(`cellar.on.${key.split("+")[1]}`) });
  if (!c && !ds && !rg && !cat) return <div className="muted small">{t("ui.home.none")}</div>;
  const book = Object.entries(c?.book ?? {}).sort((x, y) => (y[1].stars ?? 0) - (x[1].stars ?? 0) || x[0].localeCompare(y[0]));
  return (
    <div>
      {c && (
        <>
          <div className="cap">{t("ui.home.cellar")}</div>
          <div className="small">{t("ui.home.jars", { n: c.jars.length, max: c.shelves + (c.barrel ? 1 : 0) })}</div>
          {c.jars.map((j, i) => (
            <div key={i} className="small">
              {t(j.barrel ? "ui.home.jar.barrel" : "ui.home.jar", { ...nm(`${j.base}+${j.add}`), age: state.time.day - j.day })}
            </div>
          ))}
          {Object.keys(c.stock).length > 0 && <div className="cap gap">{t("ui.home.stock")}</div>}
          {Object.entries(c.stock).map(([k, x]) => (
            <div key={k} className="small">
              {t(k === c.signature ? "ui.home.stock.sign" : "ui.home.stock.row", { ...nm(k), n: x.n, stars: x.stars })}
            </div>
          ))}
          <div className="cap gap">{t("ui.home.book", { n: book.filter(([, x]) => x.stars).length, all: content.cellar.bases.length * content.cellar.adds.length })}</div>
          {book.map(([k, x]) => (
            <div key={k} className={x.stars ? "small" : "muted small"}>
              {x.stars ? t("ui.home.book.row", { ...nm(k), stars: x.stars, days: x.days ?? 0 }) : t("ui.home.book.hint", { ...nm(k), days: x.hint ?? 0 })}
            </div>
          ))}
        </>
      )}
      {ds && (
        <>
          <div className="cap gap">{t("ui.home.dishes")}</div>
          {Object.entries(ds.known).map(([id, n]) => (
            <div key={id} className="small">
              {t(ds.today === id ? "ui.home.dish.today" : "ui.home.dish", { dish: t(`dish.${id}`), lvl: dishLevel(n), n })}
            </div>
          ))}
        </>
      )}
      {rg && Object.keys(rg.stories).length > 0 && (
        <>
          <div className="cap gap">{t("ui.home.regulars")}</div>
          {content.regulars.stories
            .filter((s) => rg.stories[s.id])
            .map((s) => (
              <div key={s.id} className="small">
                {rg.stories[s.id]!.step >= s.steps ? t("ui.home.regular.done", { who: t(`regular.${s.id}.name`) }) : t("ui.home.regular", { who: t(`regular.${s.id}.name`), n: rg.stories[s.id]!.step, all: s.steps })}
              </div>
            ))}
        </>
      )}
      {cat && (
        <>
          <div className="cap gap">{t("ui.home.cat")}</div>
          <div className="small">{cat.came !== undefined ? t("ui.home.cat.here", { cat: t(catName(state)), n: state.time.day - cat.came }) : cat.bowl !== undefined ? t("ui.home.cat.bowl") : t("ui.home.cat.seen")}</div>
        </>
      )}
    </div>
  );
}
