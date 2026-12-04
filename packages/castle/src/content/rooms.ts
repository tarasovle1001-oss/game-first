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
  { id: "stairs", links: ["gallery", "storeroom", "infirmary", "library"], rect: [12, 3, 1, 3], cls: "state" },
  { id: "storeroom", links: ["stairs", "kitchen", "quiet"], rect: [9, 6, 4, 2], cls: "work", owner: "marta" },
  { id: "infirmary", links: ["stairs", "laboratory"], rect: [13, 3, 3, 3], cls: "work", owner: "veda" },
  { id: "kitchen", links: ["hall", "storeroom", "yard"], rect: [9, 4, 3, 2], cls: "work" },
  { id: "yard", links: ["hall", "kitchen", "guardroom", "village"], rect: [0, 4, 4, 4], cls: "outside" },
  { id: "guardroom", links: ["yard", "armory"], rect: [0, 1, 3, 3], cls: "work", owner: "ingrid" },
  { id: "village", links: ["yard"], rect: [0, 9, 4, 1], cls: "outside" },
  // P-2: the castle grows - chambers bought in the household appear as rooms
  { id: "library", links: ["stairs"], rect: [13, 6, 3, 2], cls: "work", chamber: "library" },
  { id: "bath", links: ["hall"], rect: [4, 8, 3, 2], cls: "private", chamber: "bath" },
  { id: "salon", links: ["hall"], rect: [7, 8, 2, 2], cls: "state", chamber: "salon", owner: "isolde" },
  { id: "quiet", links: ["storeroom"], rect: [9, 8, 4, 2], cls: "private", chamber: "quiet" },
  { id: "laboratory", links: ["infirmary"], rect: [13, 0, 3, 3], cls: "work", chamber: "laboratory", owner: "veda" },
  { id: "armory", links: ["guardroom"], rect: [0, 0, 3, 1], cls: "work", chamber: "armory", owner: "ingrid" },
];
/** P-2: is this room there yet? */
export const roomOpen = (chambers: string[], id: string) => { const r = ROOMS.find((x) => x.id === id); return !!r && (!r.chamber || chambers.includes(r.chamber)); };
/** Where her work moves once the chamber is built: [heroine, what she is doing, the new room]. */
export const MOVED: [string, string, string][] = [["veda", "brewing", "laboratory"], ["ingrid", "watch", "armory"], ["isolde", "evening", "salon"], ["marta", "ledgers", "library"], ["lissa", "rest", "bath"]];
