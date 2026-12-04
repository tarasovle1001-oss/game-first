// The sheet "Идеи сцен" (129 accepted ideas of situations) as data. `n` is the row of the idea in the sheet minus one (its number there).
// kind: where the idea lives in the game -
//   opener: how her visit begins (sets the first act) · pester: what she does while he works · night / morning: a night in one bed and the waking
//   after: right after his orgasm · roam: she simply happens to be near (may start a scene) · reward: a term kept to the end · group: with a second heroine in the scene · solo: her alone
import type { HeroineId } from "../state";

export interface EvDef {
  n: number;
  who: HeroineId | "any";
  kind: "opener" | "pester" | "night" | "morning" | "after" | "roam" | "reward" | "group" | "solo";
  act?: string; // the act the scene starts with
  needs?: string[]; // clauses she must hold
  cage?: boolean; // only while he is locked
  rooms?: string[];
  tasks?: string[]; // pester: only at these tasks
  chamber?: string; // a chamber of the castle that must be built
  hours?: [number, number];
  with?: HeroineId; // another heroine who must be there (roam: in the room; group: the second in the scene)
  arousal?: number;
  scene?: boolean; // roam: it turns into a scene
  bound?: boolean;
  cum?: boolean; // he finishes right there
}
const PUBLIC = ["court", "guests", "duo_isolde"];
export const EVENTS: EvDef[] = [
  // --- Марта ---
  { n: 1, who: "marta", kind: "morning", cage: true, arousal: 10 }, { n: 2, who: "marta", kind: "opener", act: "hands" }, { n: 3, who: "marta", kind: "opener", act: "edging", needs: ["edging"] },
  { n: 4, who: "marta", kind: "roam", needs: ["ask_to_cum"], rooms: ["study"], arousal: 12 }, { n: 5, who: "marta", kind: "roam", rooms: ["storeroom"], act: "hands", scene: true },
  { n: 6, who: "marta", kind: "opener", act: "toy_in", needs: ["bind", "toy_in"], bound: true }, { n: 7, who: "marta", kind: "reward", cage: true, cum: true }, { n: 8, who: "marta", kind: "opener", act: "hands" },
  { n: 9, who: "marta", kind: "opener", act: "edging", needs: ["edging"] }, { n: 10, who: "marta", kind: "pester", tasks: ["duo_marta", "letters"], arousal: 12 }, { n: 11, who: "marta", kind: "pester", tasks: PUBLIC, needs: ["wear_toy"], arousal: 20 },
  { n: 12, who: "marta", kind: "night", needs: ["edging"], arousal: 35 }, { n: 13, who: "marta", kind: "reward", needs: ["vaginal"], cum: true }, { n: 14, who: "marta", kind: "opener", act: "cage_milk", needs: ["fingers_in"], cage: true },
  { n: 15, who: "marta", kind: "opener", act: "edging", needs: ["edging", "ask_to_cum"] }, { n: 101, who: "marta", kind: "opener", act: "lazy_hump" }, { n: 106, who: "marta", kind: "opener", act: "lazy_hump" },
  { n: 112, who: "marta", kind: "night", cage: true }, { n: 115, who: "marta", kind: "morning", needs: ["term5"], arousal: 25 }, { n: 121, who: "marta", kind: "after", needs: ["post_orgasm"] }, { n: 126, who: "marta", kind: "pester", tasks: ["guests"], needs: ["wear_toy"], arousal: 22 },
  // --- Ингрид ---
  { n: 16, who: "ingrid", kind: "roam", rooms: ["gallery", "stairs"], act: "corridor_pin", scene: true }, { n: 17, who: "ingrid", kind: "pester", tasks: PUBLIC, needs: ["oral_him"], arousal: 28 },
  { n: 18, who: "ingrid", kind: "pester", tasks: ["duo_ingrid"], needs: ["facesit"], arousal: 15 }, { n: 19, who: "ingrid", kind: "opener", act: "pegging", needs: ["pegging"], chamber: "armory" },
  { n: 20, who: "ingrid", kind: "morning", needs: ["oral_him"], cum: true }, { n: 21, who: "ingrid", kind: "opener", act: "fingers_in", needs: ["fingers_in"] }, { n: 22, who: "ingrid", kind: "after", needs: ["oral_him", "post_orgasm"] },
  { n: 23, who: "ingrid", kind: "opener", act: "hands" }, { n: 24, who: "ingrid", kind: "opener", act: "hands" }, { n: 25, who: "ingrid", kind: "opener", act: "hands", rooms: ["bath"] },
  { n: 26, who: "ingrid", kind: "roam", chamber: "passages", act: "hands", scene: true }, { n: 105, who: "ingrid", kind: "opener", act: "thigh_ride", needs: ["thighs"] }, { n: 117, who: "ingrid", kind: "night", needs: ["vaginal"], cum: true },
  { n: 27, who: "any", kind: "after", needs: ["fingers_in"] },
  // --- Лисса ---
  { n: 28, who: "lissa", kind: "roam", rooms: ["bedchamber"], hours: [6, 10], act: "hands", scene: true }, { n: 29, who: "lissa", kind: "pester", tasks: ["court"], arousal: 15 },
  { n: 30, who: "lissa", kind: "roam", rooms: ["hall", "kitchen"], with: "isolde", arousal: 15 }, { n: 31, who: "lissa", kind: "roam", arousal: 10 }, { n: 32, who: "lissa", kind: "opener", act: "edging", needs: ["edging"] },
  { n: 34, who: "lissa", kind: "opener", act: "tease_denial", needs: ["bind", "edging"], bound: true }, { n: 35, who: "lissa", kind: "pester", tasks: ["guests"], arousal: 12 }, { n: 36, who: "lissa", kind: "pester", tasks: PUBLIC, arousal: 18 },
  { n: 39, who: "lissa", kind: "roam", rooms: ["bedchamber"], hours: [18, 24], act: "hands", scene: true }, { n: 40, who: "lissa", kind: "opener", act: "feet", needs: ["feet"], rooms: ["bedchamber"] },
  { n: 41, who: "lissa", kind: "roam", rooms: ["bedchamber"], hours: [21, 24], scene: true }, { n: 42, who: "lissa", kind: "pester", tasks: PUBLIC, needs: ["dose"], cum: true }, { n: 43, who: "lissa", kind: "pester", tasks: ["guests"], needs: ["oral_him"], arousal: 28 },
  { n: 44, who: "lissa", kind: "opener", act: "tease_denial", needs: ["edging"] }, { n: 45, who: "lissa", kind: "night" }, { n: 103, who: "lissa", kind: "opener", act: "lazy_hump" }, { n: 108, who: "lissa", kind: "night", arousal: 15 },
  { n: 113, who: "lissa", kind: "morning", needs: ["oral_him"], arousal: 30 }, { n: 118, who: "lissa", kind: "morning", cage: true, arousal: 5 }, { n: 122, who: "lissa", kind: "after", needs: ["fingers_in"] }, { n: 127, who: "lissa", kind: "pester", tasks: ["court"], needs: ["oral_him"], arousal: 28 },
];
