import { drive } from './bot.mjs';
import { STAGE_KEYS } from '../src/engine/hill.ts';
const avg = (a) => Math.round(a.reduce((x, y) => x + y, 0) / a.length);
for (const v of ['jeep', 'monster']) {
  const row = STAGE_KEYS.map((s) => { const rs = [1,2,3,4,5,6].map((seed) => drive({ seed, stage: s, vehicle: v, maxSec: 200 })); return s + ' ' + avg(rs.map((r) => r.dist)) + '(' + rs.map((r) => (r.over ?? 'T')[0]).join('') + ')'; }).join('  ');
  console.log(v, row);
}
