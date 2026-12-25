// YAML -> validation -> packages/base/src/generated/content.json
// Any problem here fails the build, so broken content never reaches the game.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";
import { z, type ZodTypeAny } from "zod";
import { actSchema, balanceSchema, bodySchema, latentSchema, mannersSchema, daySchema, outfitSchema, presetSchema, phoneSchema, cellarSchema, dishesSchema, regularsSchema, lookSchema, promptSchema, castSchema, heroineSchema, mindSchema, termsSchema, floorSchema, intimacySchema, EMOTIONS, secrecySchema, kinksSchema, playSchema, traitSchema, consentSchema, nameSchema, patronTypeSchema, sceneSchema, zoneFileSchema } from "../packages/base/src/content/schema";
import type { Content, Room } from "../packages/base/src/content/schema";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const base = join(root, "packages/base");
const errors: string[] = [];
const rel = (p: string) => relative(root, p);

function yamlFiles(dir: string): string[] {
  try {
    return readdirSync(dir)
      .filter((f) => f.endsWith(".yaml"))
      .sort()
      .map((f) => join(dir, f));
  } catch {
    return [];
  }
}

function load<S extends ZodTypeAny>(file: string, schema: S): z.infer<S> | null {
  let raw: unknown;
  try {
    raw = parse(readFileSync(file, "utf8"));
  } catch (e) {
    errors.push(`${rel(file)}: ${(e as Error).message}`);
    return null;
  }
  const res = schema.safeParse(raw);
  if (!res.success) {
    for (const issue of res.error.issues) errors.push(`${rel(file)}: ${issue.path.join(".") || "(root)"}: ${issue.message}`);
    return null;
  }
  return res.data;
}

function unique<T extends { id: string }>(items: T[], kind: string) {
  const seen = new Set<string>();
  for (const it of items) {
    if (seen.has(it.id)) errors.push(`${kind} "${it.id}" is defined twice`);
    seen.add(it.id);
  }
}

// --- locations ---
const rooms: Room[] = [];
for (const file of yamlFiles(join(base, "content/locations"))) {
  const zone = load(file, zoneFileSchema);
  if (zone) rooms.push(...zone.rooms.map((r) => ({ ...r, zone: zone.zone })));
}
unique(rooms, "room");
const roomIds = new Map(rooms.map((r) => [r.id, r]));
for (const r of rooms) for (const seen of r.sees) if (!roomIds.has(seen)) errors.push(`room "${r.id}" sees unknown room "${seen}"`);
for (const r of rooms)
  for (const link of r.links) {
    const other = roomIds.get(link);
    if (!other) errors.push(`room "${r.id}" links to unknown room "${link}"`);
    else if (!other.links.includes(r.id)) errors.push(`room "${r.id}" links to "${link}", but not the other way round`);
  }

// --- patrons, names, balance ---
const patronTypes = yamlFiles(join(base, "content/patron-types")).flatMap((f) => {
  const t = load(f, patronTypeSchema);
  return t ? [t] : [];
});
unique(patronTypes, "patron type");
const names = load(join(base, "content/names.yaml"), nameSchema.array().min(1)) ?? [];
const balance = load(join(base, "content/balance.yaml"), balanceSchema);

// --- acts, scenes, consent tuning ---
const acts = load(join(base, "content/acts.yaml"), actSchema.array().min(1)) ?? [];
// a scene may borrow the layout of another one: "- { id: came_x, like: x }" (the pose is then edited in one place)
const sceneLike = z.object({ id: z.string(), like: z.string(), split: z.boolean().optional() }).strict();
const sceneFile = load(join(base, "content/scenes.yaml"), z.union([sceneSchema, sceneLike]).array().min(1)) ?? [];
const scenes = sceneFile.flatMap((s) => {
  if (!("like" in s)) return [s];
  const src = sceneFile.find((x) => x.id === s.like);
  if (!src || "like" in src) {
    errors.push(`scenes.yaml: "${s.id}" is like "${s.like}", which is ${src ? "itself borrowed" : "unknown"}`);
    return [];
  }
  return [{ ...src, id: s.id, ...(s.split === undefined ? {} : { split: s.split }) }];
});
const consent = load(join(base, "content/consent.yaml"), consentSchema);
const body = load(join(base, "content/body.yaml"), bodySchema);
const secrecy = load(join(base, "content/secrecy.yaml"), secrecySchema);
const kinks = load(join(base, "content/kinks.yaml"), kinksSchema);
const play = load(join(base, "content/play.yaml"), playSchema);
// the night's kinds are written in their own list (all "sleep"): for the game they are kinds like the rest
if (play) {
  play.kinds.push(...play.nightKinds.map((k) => ({ ...k, when: "sleep" as const })));
  play.nightKinds = [];
}
const traits = load(join(base, "content/traits.yaml"), z.object({ traits: traitSchema.array().min(1) }).strict())?.traits ?? [];
const allOutfits = load(join(base, "content/outfits.yaml"), outfitSchema.array().min(1)) ?? [];
// outfits taken out of the game stay in the file; the game gets only the rest, and a table of what replaces each in old saves
const outfits = allOutfits.filter((o) => !o.retired);
const retiredOutfits: Record<string, string> = {};
for (const o of allOutfits.filter((x) => x.retired)) {
  if (!o.becomes || !outfits.some((x) => x.id === o.becomes)) errors.push(`outfits.yaml: retired "${o.id}" needs "becomes" naming an outfit that is still in the game`);
  else retiredOutfits[o.id] = o.becomes;
}
const latents = load(join(base, "content/latents.yaml"), latentSchema.array()) ?? [];
const manners = load(join(base, "content/manners.yaml"), mannersSchema);
const day = load(join(base, "content/day.yaml"), daySchema);
unique(outfits, "outfit");
unique(latents, "latent");
const presets = load(join(base, "content/presets.yaml"), presetSchema.array().min(1)) ?? [];
unique(presets, "preset");
for (const pr of presets) for (const l of pr.latents) if (!latents.some((x) => x.id === l)) errors.push(`preset "${pr.id}" uses unknown latent "${l}"`);
const phone = load(join(base, "content/phone.yaml"), phoneSchema);
const cellar = load(join(base, "content/cellar.yaml"), cellarSchema);
const dishes = load(join(base, "content/dishes.yaml"), dishesSchema);
const regulars = load(join(base, "content/regulars.yaml"), regularsSchema);
if (cellar) {
  for (const r of cellar.recipes) {
    if (!cellar.bases.some((x) => x.id === r.base)) errors.push(`cellar: recipe with unknown base "${r.base}"`);
    if (!cellar.adds.some((x) => x.id === r.add)) errors.push(`cellar: recipe with unknown addition "${r.add}"`);
  }
}
const look = load(join(base, "content/look.yaml"), lookSchema);
const prompt = load(join(base, "content/prompt.yaml"), promptSchema);
const casts = load(join(base, "content/cast.yaml"), castSchema.array().min(1)) ?? [];
unique(casts, "cast");
const heroine = load(join(base, "content/heroine.yaml"), heroineSchema);
if (!casts.some((c) => c.id === "default")) errors.push('cast.yaml: no cast with id "default"');
const mind = load(join(base, "content/mind.yaml"), mindSchema);
const terms = load(join(base, "content/terms.yaml"), termsSchema);
const floor = load(join(base, "content/floor.yaml"), floorSchema);
const intimacy = load(join(base, "content/intimacy.yaml"), intimacySchema);
if (terms) {
  for (const it of terms.items) for (const a of it.acts ?? []) if (!acts.some((x) => x.id === a)) errors.push(`terms.yaml: item "${it.id}" names unknown act "${a}"`);
  for (const d of terms.dares.list) if (d.act && !acts.some((x) => x.id === d.act)) errors.push(`terms.yaml: dare "${d.id}" names unknown act "${d.act}"`);
}
if (mind) for (const e of EMOTIONS) if (!mind.emotions[e]) errors.push(`mind.yaml: no entry for emotion "${e}"`);
unique(acts, "act");
unique(scenes, "scene");
const sceneIds = new Set(scenes.map((s) => s.id));
for (const a of acts) if (!sceneIds.has(a.scene)) errors.push(`act "${a.id}" uses unknown scene "${a.scene}"`);
if (acts.length > 0) {
  const tiers = new Set(acts.map((a) => a.tier));
  const top = Math.max(...tiers);
  for (let t = 0; t <= top; t++) if (!tiers.has(t)) errors.push(`acts: no act on tier ${t}, the ladder has a gap`);
  if (rooms.every((r) => !r.tags.includes("private"))) errors.push("acts need at least one room tagged private");
}

// --- locales ---
const locales: Record<string, Record<string, string>> = {};
for (const file of yamlFiles(join(base, "locales"))) {
  const lang = file.replace(/^.*[\\/]/, "").replace(".yaml", "");
  const raw = parse(readFileSync(file, "utf8")) as Record<string, unknown>;
  const dict: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw ?? {})) {
    if (typeof v !== "string") errors.push(`${rel(file)}: "${k}" must be a string`);
    else dict[k] = v;
  }
  locales[lang] = dict;
}
const langs = Object.keys(locales);
if (!locales.en) errors.push("locales/en.yaml is missing");
for (const a of langs)
  for (const b of langs)
    if (a !== b) for (const key of Object.keys(locales[a]!)) if (!(key in locales[b]!)) errors.push(`locale "${b}" misses key "${key}" (present in "${a}")`);
const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");
for (const lang of langs)
  for (const [key, text] of Object.entries(locales[lang]!)) {
    const en = locales.en?.[key];
    // another wording of a line ("key#2") may leave a placeholder out (a line without the name), never bring a new one in
    if (key.includes("#")) {
      const base = new Set(placeholders(locales[lang]![key.split("#")[0]!] ?? "").split(","));
      const extra = placeholders(text).split(",").filter((p) => p && !base.has(p));
      if (extra.length) errors.push(`locale "${lang}" key "${key}": {${extra.join("}, {")}} is not in the line it is a wording of`);
      continue;
    }
    if (en !== undefined && placeholders(en) !== placeholders(text)) errors.push(`locale "${lang}" key "${key}": placeholders differ from en`);
  }

// --- every content id needs its texts ---
const need = (key: string) => {
  if (locales.en && !(key in locales.en)) errors.push(`missing text key "${key}"`);
};
rooms.forEach((r) => need(`loc.${r.id}`));
new Set(rooms.map((r) => r.zone)).forEach((z) => need(`ui.zone.${z}`));
patronTypes.forEach((t) => need(`patron.type.${t.id}`));
acts.forEach((a) => {
  need(`act.${a.id}`);
  if (!a.only) for (const outcome of ["eager", "hesitant", "refuse"]) need(`log.act.${a.id}.${outcome}`);
});
scenes.forEach((s) => need(`scene.${s.id}`));
outfits.forEach((o) => need(`outfit.${o.id}`));
latents.forEach((l) => need(`latent.${l.id}`));
presets.forEach((pr) => {
  need(`preset.${pr.id}`);
  need(`preset.${pr.id}.about`);
});

if (look) {
  for (const a of acts) if (!look.words.act[a.id]) errors.push(`look.yaml: no words for act "${a.id}"`);
  for (const r of rooms) if (!look.words.room[r.id]) errors.push(`look.yaml: no words for room "${r.id}"`);
  for (const k of Object.keys(look.marks.byAct)) if (!acts.some((a) => a.id === k)) errors.push(`look.yaml: marks for unknown act "${k}"`);
}
// every layout has its slots in prompt.yaml, one per role it draws, and nothing else (empty values are fine: not filled yet)
if (prompt) {
  for (const s of scenes) {
    const slots = prompt.poses[s.id];
    const roles = new Set(s.figures.map((f) => f.role));
    if (!slots) errors.push(`prompt.yaml: no poses entry for scene "${s.id}"`);
    else {
      if (!("scene" in slots)) errors.push(`prompt.yaml: poses.${s.id} misses "scene"`);
      for (const r of roles) if (!(r in slots)) errors.push(`prompt.yaml: poses.${s.id} misses role "${r}"`);
      for (const k of Object.keys(slots)) if (k !== "scene" && !roles.has(k)) errors.push(`prompt.yaml: poses.${s.id} has "${k}", the layout has no such figure`);
    }
  }
  for (const id of Object.keys(prompt.poses)) if (!sceneIds.has(id)) errors.push(`prompt.yaml: poses for unknown scene "${id}"`);
}
// the bedroom lists name acts; what he can ask for needs its menu text, and every act that can be on in bed needs a picture layout
if (intimacy) {
  const B = intimacy.bedroom;
  const actIds = new Set(acts.map((a) => a.id));
  const lists: Record<string, string[]> = { ask: B.ask, counter: B.counter, counterHard: B.counterHard, his: B.his, needsToy: B.needsToy, upstairs: B.upstairs, join: B.join, switchTo: B.switchTo, ownEnd: B.ownEnd, soft: B.soft, givesHer: B.givesHer, needsHer: B.needsHer, herPleasure: Object.keys(B.herPleasure), fixedPleasure: Object.keys(B.fixedPleasure), finish: Object.keys(B.finish) };
  for (const [name, list] of Object.entries(lists)) {
    for (const id of list) if (!actIds.has(id)) errors.push(`intimacy.yaml: bedroom.${name} names unknown act "${id}"`);
    if (new Set(list).size !== list.length) errors.push(`intimacy.yaml: bedroom.${name} lists an act twice`);
  }
  for (const id of new Set([...B.ask, ...B.counter, ...B.counterHard, ...B.join])) need(`action.night.${id}`);
  // a kiss goodnight is a line, not a scene
  for (const id of new Set([...B.ask, ...B.switchTo, ...B.counter, ...B.counterHard, ...B.upstairs])) if (id !== "kiss" && actIds.has(id) && !sceneIds.has(id)) errors.push(`intimacy.yaml: bedroom act "${id}" has no picture layout "${id}" in scenes.yaml`);
  for (const id of new Set([...B.ownEnd, ...B.his])) if (!sceneIds.has(`came_${id}`)) errors.push(`intimacy.yaml: bedroom act "${id}" ends in its own picture, but there is no layout "came_${id}"`);
  for (const id of B.needsToy) if (!B.his.includes(id)) errors.push(`intimacy.yaml: bedroom.needsToy "${id}" is not in bedroom.his`);
}
// kink switches name acts, dares and close-ups that must exist, and every switch needs its texts
if (kinks) {
  const actIds = new Set(acts.map((a) => a.id));
  const dareIds = new Set(terms?.dares.list.map((d) => d.id) ?? []);
  const seen = new Set<string>();
  const playIds = new Set<string>([...(play?.kinds.map((k) => k.id) ?? []), ...(play?.goods.map((g) => g.id) ?? []), "after_laugh", "after_angry", "after_pity", "after_hj", "after_guest", "morning_wood", "cage_check", "morning_report", "hole", "tied", "tied_guest", "under_table", "plug_shift", "sunday_out", "hypno_snap_hall", "hypno_sleep", "lodger_night"]);
  for (const d of kinks.directions) {
    if (seen.has(d.id)) errors.push(`kinks.yaml: "${d.id}" twice`);
    seen.add(d.id);
    need(`kink.${d.id}`);
    for (const it of d.items) {
      if (seen.has(it.id)) errors.push(`kinks.yaml: "${it.id}" twice`);
      seen.add(it.id);
      need(`kink.${d.id}.${it.id}`);
      for (const a of it.acts ?? []) if (!actIds.has(a)) errors.push(`kinks.yaml: ${it.id} names unknown act "${a}"`);
      for (const x of it.dare ?? []) if (!dareIds.has(x)) errors.push(`kinks.yaml: ${it.id} names unknown dare "${x}"`);
      for (const x of it.detail ?? []) if (!x.startsWith("detail_")) errors.push(`kinks.yaml: ${it.id}: close-up "${x}" must be a picture type detail_*`);
      for (const x of it.play ?? []) if (!playIds.has(x)) errors.push(`kinks.yaml: ${it.id} names unknown game or thing "${x}" (play.yaml)`);
    }
  }
}
// her games: every kind is a scene with its four beats, every thing from the shops has a name
if (play) {
  for (const k of play.kinds) {
    if (!sceneIds.has(k.id)) errors.push(`play.yaml: kind "${k.id}" has no picture layout in scenes.yaml`);
    if (k.wakes !== "never") for (const beat of ["start", "b1", "b2", "end"]) need(`log.lead.${k.id}.${beat}`);
    if (k.when === "sleep" && k.wakes !== "always") need(`log.sleepuse.${k.id}`);
    need(`thought.play.${k.id}`);
    if (k.act && !acts.some((a) => a.id === k.act)) errors.push(`play.yaml: kind "${k.id}" names unknown act "${k.act}"`);
  }
  for (const g of play.goods) {
    need(`item.${g.id}`);
    if (!rooms.some((r) => r.id === g.shop)) errors.push(`play.yaml: "${g.id}" is sold in unknown room "${g.shop}"`);
  }
  for (const [pool, n] of [["thought.phone.plain", play.phone.plain], ["thought.phone.cheat", play.phone.cheat], ["log.phone.aloud", play.phone.aloud]] as const) for (let i = 1; i <= n; i++) need(`${pool}.${i}`);
  for (const why of ["came", "served", "quiet"]) for (const k of [`log.reward.why.${why}`, `log.morning.reward.promise.${why}`]) need(k);
  need("log.reward.why.gift");
  for (let i = 1; i <= play.dilators.steps; i++) need(`log.dilator.step.${i}`);
  for (const id of play.reward.served) if (!play.kinds.some((k) => k.id === id)) errors.push(`play.yaml: reward.served names unknown game "${id}"`);
  for (const g of play.goods.filter((x) => x.who !== "him")) need(`log.her.buys.item.${g.id}`);
  for (const t of play.together) for (const k of [`action.together.${t.id}`, `log.together.${t.id}`]) need(k);
}
// the trait registry: the five the code reads by name must be there; each trait needs its name, and a text for each row it adds
{
  const BUILT = ["openness", "confidence", "fidelity", "honesty", "libido"];
  for (const b of BUILT) if (!traits.some((t) => t.id === b && t.builtIn)) errors.push(`traits.yaml: built-in trait "${b}" missing (or not builtIn)`);
  for (const t of traits) {
    if (t.builtIn && !BUILT.includes(t.id)) errors.push(`traits.yaml: "${t.id}" is not one the code knows: drop builtIn`);
    need(`trait.${t.id}`);
    if (t.consent) need(`factor.consent.trait_${t.id}`);
    if (t.tips !== undefined) need(`factor.tip.trait_${t.id}`);
    const tripIds = new Set(day?.herDay.trips ?? []);
    for (const place of Object.keys(t.trips ?? {})) if (!tripIds.has(place)) errors.push(`traits.yaml: ${t.id} trips to "${place}", which is not in day.yaml herDay.trips`);
  }
  for (const pr of presets) for (const k of Object.keys(pr.traits)) if (!traits.some((t) => t.id === k)) errors.push(`preset "${pr.id}" sets unknown trait "${k}"`);
}
// NTR / NTS wordings of a line (systems/modes.ts): "<key>@ntr" / "<key>@nts" need the plain key and its placeholders
if (locales.en)
  for (const k of Object.keys(locales.en)) {
    const at = k.lastIndexOf("@");
    if (at < 0) continue;
    const plain = k.slice(0, at), mode = k.slice(at + 1);
    if (mode !== "ntr" && mode !== "nts" && mode !== "naked") errors.push(`locale key "${k}": after @ only ntr, nts or naked`);
    else if (!(plain in locales.en)) errors.push(`locale key "${k}": no plain line "${plain}" to fall back to`);
    else if (placeholders(locales.en[k]!) !== placeholders(locales.en[plain]!)) errors.push(`locale key "${k}": placeholders differ from "${plain}"`);
  }
if (errors.length > 0 || !play || !kinks || !balance || !consent || !body || !secrecy || !phone || !cellar || !dishes || !regulars || !manners || !day || !look || !prompt || !mind || !terms || !floor || !intimacy || !heroine) {
  console.error(`content: ${errors.length} problem(s)`);
  for (const e of errors) console.error(`  ${e}`);
  process.exit(1);
}

const content: Content = { cellar, dishes, regulars, look, prompt, casts, heroine, mind, terms, floor, intimacy, rooms, patronTypes, names, balance, acts, scenes, consent, body, secrecy, kinks, play, retiredOutfits, traits, phone, outfits, latents, manners, day, presets, locales };
const out = join(base, "src/generated/content.json");
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(content, null, 1));
console.log(
  `content ok: ${rooms.length} rooms, ${patronTypes.length} patron types, ${names.length} names, ${acts.length} acts, ${scenes.length} scenes, ${langs.map((l) => `${l}=${Object.keys(locales[l]!).length}`).join(" ")} keys`,
);
