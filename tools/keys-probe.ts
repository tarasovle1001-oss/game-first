// Do the lines added on 01.12 (build 76) actually come up, and does anything break? Short games with every bot, counting log keys by prefix.
//   npx tsx tools/keys-probe.ts [days=30] [seeds=2]
import { baseMod } from "../packages/base/src";
import { createEngine } from "../packages/core/src";
import type { GameState } from "../packages/core/src";
import { awayStrategy, lovingStrategy, ownerStrategy, randomStrategy, snoopStrategy } from "../packages/bots/src";
const [days = "30", seeds = "2"] = process.argv.slice(2);
const engine = createEngine([baseMod]);
const WATCH = ["log.react.night.", "log.bath.she_starts", "log.bath.busy", "log.bath.together", "log.morning.hint.", "log.byhand.", "log.enc.again", "log.evening.", "log.bed.fd.first", "log.take.tried", "log.husband.kiss", "log.alone.bigger", "log.bed.fd.more.wont", "log.wish.dress_bold.", "log.her.starts.", "log.talk.how.fedup", "log.alone.caught.toy.unknown", "log.gossip.reaches", "log.cage."];
const count: Record<string, number> = {};
const bots = { random: randomStrategy, owner: ownerStrategy, away: awayStrategy, loving: lovingStrategy, snoop: snoopStrategy };
let games = 0, broken = 0;
for (const [bot, strat] of Object.entries(bots)) for (const preset of ["shy_curious", "curious", "hungry"]) for (const mode of ["hidden", "open"]) for (let seed = 1; seed <= +seeds; seed++) {
  let s: GameState = engine.init(seed * 31 + 5, { base: { preset, mode } as never }); let moves = 0; games++;
  let x = seed * 7919; const roll = () => ((x = (x * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  try {
    while (s.time.day <= +days && moves++ < 60000) {
      const a = engine.listActions(s); if (!a.length) break;
      s = engine.dispatch(s, strat(a, s, roll) ?? a[0]!);
      for (const l of s.log) if (l.turn === s.turn) for (const w of WATCH) if (l.key.startsWith(w)) count[w] = (count[w] ?? 0) + 1;
      const bad = engine.checkInvariants(s); if (bad.length) throw new Error(`invariant: ${bad[0]}`);
    }
  } catch (e) { broken++; console.log(`BROKEN ${bot}/${preset}/${mode}/${seed} day ${s.time.day} move ${moves}: ${String((e as Error).message).slice(0, 200)}`); }
}
console.log(`${games} games, broken ${broken}`);
for (const w of WATCH) console.log(`${String(count[w] ?? 0).padStart(6)}  ${w}`);
