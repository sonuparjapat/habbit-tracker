// Runs every level with the robot (on time, 0.05 s late and 0.05 s early) and prints the ones it can't
// finish cleanly. Give such a level another layout in SALTS (src/engine/run.ts).
// Run: node --no-warnings scripts/check-levels.mjs [part] [parts]
import { dailyLevel, endlessLevel, extendEndless, feed, levelFor, newRun, robot, starsFor, step } from '../src/engine/run.ts';
const part = Number(process.argv[2] ?? 0), parts = Number(process.argv[3] ?? 1);
const bad = [];
let longest = 0;
const check = (name, lv) => {
  const r = robot(lv);
  longest = Math.max(longest, r.t);
  if (starsFor(r) < 3) bad.push(`${name}: stars ${starsFor(r)}, hits ${r.hits}, coins ${r.coins}/${lv.coinPar}, orbs ${r.orbs}/${lv.orbs}`);
  else if (!robot(lv, 0.05).won) bad.push(`${name}: late`);
  else if (!robot(lv, -0.05).won) bad.push(`${name}: early`);
};
for (let n = 1 + part; n <= 600; n += parts) check(n, levelFor(n));
for (let d = part; d < 366; d += parts) {
  const key = new Date(Date.UTC(2027, 0, 1 + d)).toISOString().slice(0, 10);
  check(key, dailyLevel(key));
}
for (let s = part; s < 24; s += parts) {
  const r = newRun(endlessLevel(s * 991 + 3), 1), at = { i: 0 };
  while (!r.over && r.t < 200) {
    feed(r, at);
    step(r);
    if (r.over) bad.push(`endless ${s}: ${JSON.stringify(r.events)} at ${r.z.toFixed(0)}`);
    extendEndless(r);
  }
}
console.log(JSON.stringify({ part, longest: Math.round(longest), bad }));
