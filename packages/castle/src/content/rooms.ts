// R-1, R-2: the starting castle, about ten rooms, drawn as a plan seen from above. x/y/w/h are cells of that plan.
export interface RoomDef {
  id: string;
  links: string[];
  rect: [number, number, number, number];
  cls: "state" | "private" | "work" | "outside"; // R-8: four classes of backgrounds
  owner?: string;
  chamber?: string; // P-2: the room exists on the map only once this chamber is built
}
export const ROOMS: RoomDef[] = [
  { id: "gallery", links: ["hall", "study", "bedchamber", "isolde_rooms", "stairs"], rect: [4, 3, 8, 1], cls: "state" },
  { id: "hall", links: ["gallery", "yard", "kitchen", "bath", "salon"], rect: [4, 4, 5, 4], cls: "state" },
  { id: "study", links: ["gallery"], rect: [4, 0, 3, 3], cls: "work" },
  { id: "bedchamber", links: ["gallery"], rect: [7, 0, 3, 3], cls: "private" },
  { id: "isolde_rooms", links: ["gallery"], rect: [10, 0, 3, 3], cls: "private", owner: "isolde" },
  { id: "stairs", links: ["gallery", "storeroom", "infirmary"], rect: [12, 3, 1, 3], cls: "state" },
  { id: "storeroom", links: ["stairs", "kitchen", "quiet"], rect: [11, 6, 2, 2], cls: "work", owner: "marta" },
  // 07.12 (#27 "no servants' room - Lissa has nowhere to sleep"): the servants' room behind the kitchen
  { id: "servants", links: ["kitchen"], rect: [9, 6, 2, 2], cls: "private", owner: "lissa" },
  { id: "infirmary", links: ["stairs", "laboratory", "library"], rect: [13, 3, 3, 3], cls: "work", owner: "veda" },
  { id: "kitchen", links: ["hall", "storeroom", "servants"], rect: [9, 4, 3, 2], cls: "work" },
  { id: "yard", links: ["hall", "guardroom", "village"], rect: [0, 4, 4, 4], cls: "outside" },
  { id: "guardroom", links: ["yard", "armory"], rect: [0, 1, 3, 3], cls: "work", owner: "ingrid" },
  { id: "village", links: ["yard"], rect: [0, 9, 4, 1], cls: "outside" },
  // P-2: the castle grows - chambers bought in the household appear as rooms
  { id: "library", links: ["infirmary"], rect: [13, 6, 3, 2], cls: "work", chamber: "library" }, // 07.12 (#29 #46): the door is from the infirmary, not a path across the map
  { id: "bath", links: ["hall"], rect: [4, 8, 3, 2], cls: "private", chamber: "bath" },
  { id: "salon", links: ["hall"], rect: [7, 8, 2, 2], cls: "state", chamber: "salon", owner: "isolde" },
  { id: "quiet", links: ["storeroom"], rect: [9, 8, 4, 2], cls: "private", chamber: "quiet" },
  { id: "laboratory", links: ["infirmary"], rect: [13, 0, 3, 3], cls: "work", chamber: "laboratory", owner: "veda" },
  { id: "armory", links: ["guardroom"], rect: [0, 0, 3, 1], cls: "work", chamber: "armory", owner: "ingrid" },
];
/** R-6: the secret passages - open once "passages" is built; drawn dashed on the map. */
export const SECRET: [string, string][] = [["bedchamber", "isolde_rooms"], ["study", "library"], ["kitchen", "infirmary"], ["guardroom", "hall"], ["bedchamber", "quiet"]];
/** P-2: is this room there yet? */
export const roomOpen = (chambers: string[], id: string) => { const r = ROOMS.find((x) => x.id === id); return !!r && (!r.chamber || chambers.includes(r.chamber)); };
/** Alexey 05.12: he walks only through doors - into the rooms next to this one, or along a secret passage when they are built. Minutes per step. */
export function neighbours(chambers: string[], from: string): { to: string; minutes: number; secret: boolean }[] {
  const r = ROOMS.find((x) => x.id === from);
  if (!r) return [];
  const doors = ROOMS.filter((x) => x.id !== from && (r.links.includes(x.id) || x.links.includes(from)) && roomOpen(chambers, x.id)).map((x) => ({ to: x.id, minutes: x.id === "village" || from === "village" ? 15 : 2, secret: false }));
  const secret = chambers.includes("passages") ? SECRET.filter((p) => p.includes(from)).map((p) => (p[0] === from ? p[1] : p[0])).filter((to) => roomOpen(chambers, to) && !doors.some((d) => d.to === to)).map((to) => ({ to, minutes: 1, secret: true })) : [];
  return [...doors, ...secret];
}
/** Where her work moves once the chamber is built: [heroine, what she is doing, the new room]. */
export const MOVED: [string, string, string][] = [["veda", "brewing", "laboratory"], ["ingrid", "watch", "armory"], ["isolde", "evening", "salon"], ["marta", "ledgers", "library"], ["lissa", "rest", "bath"]];
/** The next room on the way from one room to another, walking through doors (for bots and for "go to" helpers). */
export function stepToward(chambers: string[], from: string, to: string): string | null {
  if (from === to) return null;
  const prev = new Map<string, string>([[from, ""]]), queue = [from];
  while (queue.length) {
    const at = queue.shift()!;
    for (const n of neighbours(chambers, at)) if (!prev.has(n.to)) { prev.set(n.to, at); queue.push(n.to); }
  }
  if (!prev.has(to)) return null;
  let cur = to;
  while (prev.get(cur) !== from) cur = prev.get(cur)!;
  return cur;
}

/** 05.12 (Alexey: "in the great hall with five girls around - not there"): rooms where people are about; a scene there moves somewhere quiet, and the heroines do not touch themselves there. */
export const PUBLIC_ROOMS = new Set(["hall", "yard", "village", "gallery", "stairs", "kitchen", "guardroom", "salon", "study"]);
/** Where she takes him when the place is too public: her own rooms if they are hers alone, otherwise his bedchamber (or the quiet room once built). */
export function privateFor(chambers: string[], who: string): string {
  if (who === "isolde") return "isolde_rooms";
  if (who === "veda") return "infirmary";
  if (who === "marta") return "storeroom";
  if (who === "ingrid" && chambers.includes("armory")) return "armory";
  if (who === "lissa") return chambers.includes("quiet") ? "quiet" : "servants"; // 07.12 (#27): her own corner behind the kitchen
  return "bedchamber";
}
