import { castleRu } from "./src/index";
const R = castleRu as Record<string,string>;
const q = process.argv[2]!;
for (const [k, v] of Object.entries(R)) if (v.includes(q) || k.startsWith(q)) console.log(k, "=>", v.slice(0, 150));
