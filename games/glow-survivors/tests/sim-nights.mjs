// Tuning helper (not a test): win rates of the auto-player across the 600 nights.
// usage: node --no-warnings tests/sim-nights.mjs
import { toughness, isHard } from '../src/engine/glow.ts';
import { sample } from './bot.mjs';
const full = { health: 5, damage: 5, speed: 5, magnet: 5, head: 3 };
const mid = { health: 3, damage: 3, speed: 3, magnet: 3, head: 1 };
const seeds = [31, 32, 33, 34, 35, 36];
const rate = (rs) => (rs.filter((r) => r.won).length / rs.length).toFixed(2);
for (const n of [1, 6, 12, 13, 18, 24, 25, 36, 60, 120, 240, 360, 480, 599, 600]) {
  const m = n <= 12 ? null : n <= 36 ? mid : full;
  console.log(`night ${n} tough ${toughness(n).toFixed(2)}${isHard(n) ? ' HARD' : ''}: skill .7 plain ${rate(sample(n, seeds, { skill: 0.7 }))} | .9 ${m === full ? 'full' : 'mid'} ${rate(sample(n, seeds, { skill: 0.9 }, m ?? undefined))}`);
}
