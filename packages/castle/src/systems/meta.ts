// Settings and cheats (N-8, section "Настройки"). Both are ordinary actions, so a playtest record replays them like any other move.
import type { ModApi } from "@tc/core";
import { schedule } from "../clock";
import { CHAMBERS } from "../content/economy";
import { clamp, cs, HEROINES, type CastleState, type HeroineId, HERO } from "../state";

/** Red lines: blocks of kinks the player switches off. A blocked clause is never offered, never picked in a scene, and sleeps if already written. */
export const RED_BLOCKS: Record<string, string[]> = {
  ass: ["fingers_in", "toy_in", "pegging", "fisting", "wear_toy"], pain: ["spank"], bondage: ["bind", "bind_alone"], denial: ["edging", "cage", "ask_to_cum", "no_touch"],
  humiliation: ["kneel", "no_refuse"] /* 08.12: "names" stays - with the switch off the names are soft (systems/address.ts) */, feet: ["feet", "worship"], facesit: ["facesit"],
};
export const blocked = (S: CastleState, clause: string) => S.settings.red.some((b) => RED_BLOCKS[b]?.includes(clause));
export const SETTINGS = { pester: [0.5, 1, 2], ecoSpeed: [1, 2, 4], yuri: [0, 1], tone: [-1, 0, 1], short: [0, 1] } as const; // castle-158 (UI smoke test): "tone" and "short" buttons were refused - the keys were missing here
export const CHEATS = ["coin", "favor", "mood", "arousal0", "arousal80", "dry3", "prestige", "goods", "stretch", "hour", "chambers"] as const;

export function registerMeta(api: ModApi): void {
  api.actions.register({
    id: "castle/setting",
    labelKey: "act.setting",
    enumerate: () => [],
    accepts(_s, a) {
      const p = a.payload ?? {};
      if (typeof p.red === "string") return p.red in RED_BLOCKS;
      return typeof p.key === "string" && p.key in SETTINGS && (SETTINGS[p.key as keyof typeof SETTINGS] as readonly number[]).includes(p.value as number);
    },
    apply(ctx, a) {
      const S = cs(ctx.state), p = a.payload!;
      if (typeof p.red === "string") S.settings.red = S.settings.red.includes(p.red) ? S.settings.red.filter((x) => x !== p.red) : [...S.settings.red, p.red];
      else S.settings[p.key as "pester" | "ecoSpeed" | "yuri" | "tone" | "short"] = p.value as number;
    },
  });
  api.actions.register({
    id: "castle/cheat",
    labelKey: "act.cheat",
    enumerate: () => [],
    accepts: (_s, a) => (CHEATS as readonly string[]).includes(String(a.payload?.do)) || a.payload?.do === "fx" || a.payload?.do === "size" || a.payload?.do === "desire" || a.payload?.do === "clause" || a.payload?.do === "rewards" || (a.payload?.do === "call" && HEROINES.includes(a.payload.who as HeroineId)),
    apply(ctx, a) {
      const S = cs(ctx.state), what = a.payload!.do as string;
      S.flags.cheated = 1;
      if (what === "coin") S.hero.coin += 500;
      else if (what === "favor") for (const h of HEROINES) S.her[h].favor = clamp(S.her[h].favor + 20, -100, 100);
      else if (what === "mood") for (const h of HEROINES) S.her[h].mood = clamp(S.her[h].mood + 20, -100, 100);
      else if (what === "fx") S.effects[String(a.payload!.id)] = S.now + Number(a.payload!.minutes ?? 600); // castle-145: for test scenarios (test/scen.ts) - a potion or seal held on
      else if (what === "clause") { const her = a.payload!.her as HeroineId, id = String(a.payload!.id); if (!S.contract.clauses.some((c) => c.her === her && c.id === id)) S.contract.clauses.push({ id, her, mode: "always", since: S.now, until: 0 }); }
      else if (what === "rewards") S.contract.rewards = Math.max(S.contract.rewards, Number(a.payload!.v ?? 3));
      else if (what === "size") S.hero.size = Math.max(0, Math.min(2, Number(a.payload!.v)));
      else if (what === "desire") for (const h of HEROINES) S.her[h].desire = Number(a.payload!.v);
      else if (what === "arousal0") S.hero.arousal = 0;
      else if (what === "arousal80") S.hero.arousal = 80;
      else if (what === "dry3") S.hero.daysDry += 3;
      else if (what === "prestige") S.eco.prestige += 3;
      else if (what === "goods") S.eco.goods += 50;
      else if (what === "stretch") S.hero.stretch = Math.min(11, S.hero.stretch + 1);
      else if (what === "hour") ctx.emit("castle:cheat:hour");
      else if (what === "chambers") S.eco.chambers = [...new Set([...S.eco.chambers, ...CHAMBERS.map((c) => c.id)])]; // every chamber of the castle at once, for testing the rooms
      else if (what === "call") {
        // "let her come now": her desire to the top and an approach in five minutes
        const who = a.payload!.who as HeroineId, h = S.her[who];
        h.desire = 100;
        // she is at his door at once when he is free (the cheat says "now"); otherwise she comes as soon as she can
        if (!S.scene && !S.prompt && !S.hero.task && !S.hero.bound && !S.hero.asleep) (h.intent = "coming"), (ctx.state.where[who] = ctx.state.where[HERO]!), (h.doing = "withHim"), (S.prompt = { kind: "approach", who, during: null });
        else if (h.intent === "none" && !S.scene) (h.intent = "coming"), schedule(ctx, S.now + 5, "approach", who);
      }
    },
  });
}
