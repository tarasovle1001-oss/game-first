// R-1, R-2: the starting castle, about ten rooms, drawn as a plan seen from above. x/y/w/h are cells of that plan.
export interface RoomDef {
  id: string;
  links: string[];
  rect: [number, number, number, number];
  cls: "state" | "private" | "work" | "outside"; // R-8: four classes of backgrounds
  owner?: string;
}
export const ROOMS: RoomDef[] = [
  { id: "gallery", links: ["hall", "study", "bedchamber", "isolde_rooms", "stairs"], rect: [4, 3, 8, 1], cls: "state" },
  { id: "hall", links: ["gallery", "yard", "kitchen"], rect: [4, 4, 5, 4], cls: "state" },
  { id: "study", links: ["gallery"], rect: [4, 0, 3, 3], cls: "work" },
  { id: "bedchamber", links: ["gallery"], rect: [7, 0, 3, 3], cls: "private" },
  { id: "isolde_rooms", links: ["gallery"], rect: [10, 0, 3, 3], cls: "private", owner: "isolde" },
  { id: "stairs", links: ["gallery", "storeroom", "infirmary"], rect: [12, 3, 1, 3], cls: "state" },
  { id: "storeroom", links: ["stairs", "kitchen"], rect: [9, 6, 4, 2], cls: "work", owner: "marta" },
  { id: "infirmary", links: ["stairs"], rect: [13, 3, 3, 3], cls: "work", owner: "veda" },
  { id: "kitchen", links: ["hall", "storeroom", "yard"], rect: [9, 4, 3, 2], cls: "work" },
  { id: "yard", links: ["hall", "kitchen", "guardroom", "village"], rect: [0, 4, 4, 4], cls: "outside" },
  { id: "guardroom", links: ["yard"], rect: [0, 1, 3, 3], cls: "work", owner: "ingrid" },
  { id: "village", links: ["yard"], rect: [0, 9, 4, 1], cls: "outside" },
];
