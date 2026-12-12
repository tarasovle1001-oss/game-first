// The sheet "Идеи сцен" (129 accepted ideas of situations) as data. `n` is the row of the idea in the sheet minus one (its number there).
// kind: where the idea lives in the game -
//   opener: how her visit begins (sets the first act) · pester: what she does while he works · night / morning: a night in one bed and the waking
//   after: right after his orgasm · roam: she simply happens to be near (may start a scene) · reward: a term kept to the end · group: with a second heroine in the scene · solo: her alone
import type { HeroineId } from "../state";

export interface EvDef {
  n: number;
  who: HeroineId | "any";
  /** 06.12 night: only when he comes from her (his last scene was with this one, within three hours) */
  afterHer?: HeroineId;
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
  { n: 15, who: "marta", kind: "opener", act: "edging", needs: ["edging", "ask_to_cum"] }, { n: 101, who: "marta", kind: "opener", act: "fist_hump" }, { n: 106, who: "marta", kind: "opener", act: "fist_hump" },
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
  { n: 30, who: "lissa", kind: "roam", rooms: ["hall", "kitchen"], with: "isolde", arousal: 15, needs: ["feet"] }, { n: 31, who: "lissa", kind: "roam", arousal: 10 }, { n: 32, who: "lissa", kind: "opener", act: "edging", needs: ["edging"] },
  { n: 34, who: "lissa", kind: "opener", act: "tease_denial", needs: ["bind", "edging"], bound: true }, { n: 35, who: "lissa", kind: "pester", tasks: ["guests"], arousal: 12 }, { n: 36, who: "lissa", kind: "pester", tasks: PUBLIC, arousal: 18 },
  { n: 39, who: "lissa", kind: "roam", rooms: ["bedchamber"], hours: [18, 24], act: "hands", scene: true }, { n: 40, who: "lissa", kind: "opener", act: "feet", needs: ["feet"], rooms: ["bedchamber"] },
  { n: 41, who: "lissa", kind: "roam", rooms: ["bedchamber"], hours: [21, 24], scene: true }, { n: 42, who: "lissa", kind: "pester", tasks: PUBLIC, needs: ["dose"], cum: true }, { n: 43, who: "lissa", kind: "pester", tasks: ["guests"], needs: ["oral_him"], arousal: 28 },
  { n: 44, who: "lissa", kind: "opener", act: "tease_denial", needs: ["edging"] }, { n: 45, who: "lissa", kind: "night" }, { n: 103, who: "lissa", kind: "opener", act: "fist_hump" }, { n: 108, who: "lissa", kind: "night", arousal: 15 },
  { n: 33, who: "lissa", kind: "roam", rooms: ["gallery", "stairs"], needs: ["vaginal"], act: "sex", scene: true }, { n: 38, who: "lissa", kind: "roam", cage: true, arousal: 10 },
  { n: 113, who: "lissa", kind: "morning", needs: ["oral_him"], arousal: 30 }, { n: 118, who: "lissa", kind: "morning", cage: true, arousal: 5 }, { n: 122, who: "lissa", kind: "after", needs: ["fingers_in"] }, { n: 127, who: "lissa", kind: "pester", tasks: ["court"], needs: ["oral_him"], arousal: 28 },
  // --- Изольда ---
  { n: 46, who: "isolde", kind: "opener", act: "kneel_serve", needs: ["kneel"] }, { n: 47, who: "isolde", kind: "roam", hours: [14, 19], arousal: 5 }, { n: 48, who: "isolde", kind: "opener", act: "feet", needs: ["feet", "worship"] },
  { n: 49, who: "isolde", kind: "pester", tasks: ["guests"], arousal: 25 }, { n: 50, who: "isolde", kind: "opener", act: "facesit", needs: ["facesit"] }, { n: 51, who: "isolde", kind: "opener", act: "oral_her", needs: ["oral_her"] },
  { n: 52, who: "isolde", kind: "roam", chamber: "bath", arousal: 20 }, { n: 53, who: "isolde", kind: "group", with: "lissa", act: "g_order_obey" }, { n: 54, who: "isolde", kind: "opener", act: "masturbate_show", bound: true },
  { n: 55, who: "isolde", kind: "pester", tasks: ["duo_isolde"], needs: ["wear_toy"], arousal: 20 }, { n: 56, who: "isolde", kind: "opener", act: "edging", needs: ["long_edge"] }, { n: 57, who: "isolde", kind: "opener", act: "oral_him", needs: ["oral_him"], afterHer: "ingrid" },
  { n: 58, who: "isolde", kind: "night" }, { n: 59, who: "isolde", kind: "opener", act: "fingers_in", needs: ["fingers_in"] }, { n: 60, who: "isolde", kind: "pester", tasks: ["guests"], arousal: 18 },
  { n: 61, who: "isolde", kind: "reward", needs: ["cleanup", "feet"], cum: true }, { n: 62, who: "isolde", kind: "roam", rooms: ["study"], hours: [7, 12], arousal: 10 }, { n: 102, who: "isolde", kind: "opener", act: "lazy_hump", needs: ["feet"] },
  { n: 107, who: "isolde", kind: "roam", rooms: ["isolde_rooms"], arousal: 20, act: "lazy_hump", scene: true, needs: ["feet"] }, { n: 114, who: "isolde", kind: "night", needs: ["oral_her"], arousal: 15 }, { n: 120, who: "isolde", kind: "morning", arousal: 30 },
  { n: 123, who: "isolde", kind: "after", needs: ["oral_her", "fingers_in"] }, { n: 128, who: "isolde", kind: "pester", tasks: ["rounds"], arousal: 25 },
  // --- Веда ---
  { n: 63, who: "veda", kind: "opener", act: "exam" }, { n: 64, who: "veda", kind: "opener", act: "milking_couch", needs: ["fingers_in"] }, { n: 65, who: "veda", kind: "opener", act: "precum_collect", needs: ["edging"] },
  { n: 66, who: "veda", kind: "opener", act: "stretch_course", needs: ["toy_in"] }, { n: 67, who: "veda", kind: "opener", act: "fingers_in", needs: ["fingers_in"] }, { n: 68, who: "veda", kind: "opener", act: "bedrest", needs: ["bind"], bound: true },
  { n: 69, who: "veda", kind: "opener", act: "hands", needs: ["dose"] }, { n: 70, who: "veda", kind: "opener", act: "cage_milk", needs: ["fingers_in"], cage: true }, { n: 71, who: "veda", kind: "opener", act: "breast_hug" },
  { n: 72, who: "veda", kind: "night", arousal: 10 }, { n: 73, who: "veda", kind: "opener", act: "oral_him", needs: ["oral_him"] }, { n: 74, who: "veda", kind: "opener", act: "edging", needs: ["edging"] }, { n: 75, who: "veda", kind: "opener", act: "exam" },
  { n: 76, who: "veda", kind: "opener", act: "fingers_in", needs: ["fingers_in", "dose"] }, { n: 77, who: "veda", kind: "roam", rooms: ["infirmary"], act: "hands", scene: true }, { n: 78, who: "veda", kind: "opener", act: "herbal_bath", rooms: ["bath"] },
  { n: 79, who: "veda", kind: "after" }, { n: 80, who: "veda", kind: "after", needs: ["post_orgasm"] }, { n: 104, who: "veda", kind: "opener", act: "ignore_handjob" }, { n: 110, who: "veda", kind: "opener", act: "titfuck", needs: ["titfuck"] },
  { n: 111, who: "veda", kind: "night", needs: ["fingers_in"] }, { n: 116, who: "veda", kind: "morning", needs: ["bind"], arousal: 25 }, { n: 124, who: "veda", kind: "after", needs: ["fingers_in"] }, { n: 129, who: "veda", kind: "pester", tasks: ["duo_veda"], arousal: 18 },
  // --- Несколько: с кем сцена и кто вошёл ---
  { n: 81, who: "marta", kind: "group", with: "ingrid", act: "g_key_dispute", cage: true }, { n: 82, who: "isolde", kind: "group", with: "lissa", act: "g_order_obey" }, { n: 83, who: "veda", kind: "group", with: "marta", act: "g_exam_assist", needs: ["fingers_in"] },
  { n: 84, who: "lissa", kind: "group", with: "ingrid", act: "g_feet_hold", needs: ["feet"] }, { n: 85, who: "ingrid", kind: "morning", arousal: 30 }, { n: 87, who: "ingrid", kind: "group", with: "lissa", act: "g_edge_turns", needs: ["edging"] },
  { n: 88, who: "veda", kind: "group", with: "lissa", act: "g_bath_two", rooms: ["bath"] }, { n: 89, who: "marta", kind: "group", with: "isolde", act: "g_bj_rim", needs: ["rim_him"] }, { n: 90, who: "veda", kind: "group", with: "isolde", act: "g_exam_assist", needs: ["fingers_in"] },
  { n: 109, who: "marta", kind: "group", with: "isolde", act: "g_lazy_two" }, { n: 119, who: "marta", kind: "morning", cage: true, arousal: 10 }, 
  // --- Сама ---
  { n: 93, who: "marta", kind: "solo" }, { n: 94, who: "ingrid", kind: "solo" }, { n: 95, who: "lissa", kind: "solo" }, { n: 96, who: "isolde", kind: "solo" }, { n: 97, who: "veda", kind: "solo" },
  { n: 98, who: "lissa", kind: "solo", chamber: "passages" }, { n: 99, who: "isolde", kind: "solo" }, { n: 100, who: "marta", kind: "solo", needs: ["term5"] },
  // castle-160 (Alexey 12.12): bolder by how open the Contract is - a hand where people pass from level 2, sex itself from level 3 (openNeed in systems/events.ts)
  { n: 130, who: "ingrid", kind: "roam", rooms: ["hall", "courtyard"], act: "hands", scene: true, arousal: 10 }, { n: 131, who: "marta", kind: "roam", rooms: ["kitchen", "hall"], act: "hands", scene: true, arousal: 10 },
  { n: 132, who: "isolde", kind: "roam", rooms: ["hall"], act: "oral_her", needs: ["oral_her"], scene: true, arousal: 15 }, { n: 133, who: "lissa", kind: "roam", rooms: ["kitchen", "hall"], act: "hands", scene: true, arousal: 10 },
];
/** Ideas that live in fixed places of the game rather than in the table: 37 (Lissa's ruined ending), 86 (the council over him), 91 (tied in the quiet room), 92 (the feast), 126 and 127 (pestering at guests and court). */
export const FIXED = [86, 91, 92];
