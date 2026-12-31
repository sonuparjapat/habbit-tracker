// Finds a good seed for each of the 600 levels and writes them to src/engine/seeds.ts.
// Three helpers work side by side, because every dish tries thousands of plantings.
//   node scripts/find-levels.mjs        all levels
//   node scripts/find-levels.mjs 10     only every tenth or so, to measure; writes nothing
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { isBoss, LEVELS, make } from '../src/engine/levels.ts';

const HELPERS = 3;
const TRIES = 400;
const only = Number(process.argv[2]) || 1;
if (isMainThread) {
  const t0 = Date.now();
  const seeds = [];
  const cost = [];
  let slow = 0;
  let bad = 0;
  let left = HELPERS;
  for (let i = 0; i < HELPERS; i++)
    new Worker(fileURLToPath(import.meta.url), { workerData: i, argv: process.argv.slice(2) }).on('message', ({ n, s, ms, all }) => {
      seeds[n - 1] = s;
      cost.push([Math.round(all), n, s + 1]);
      slow = Math.max(slow, ms);
      if (s < 0) { console.log('no dish for level', n); bad++; }
    }).on('exit', () => {
      if (--left) return;
      const done = seeds.filter((s) => s >= 0);
      console.log(`${done.length} levels in ${((Date.now() - t0) / 1000).toFixed(0)} s, slowest to open ${slow.toFixed(0)} ms`);
      console.log('longest searches (ms, level, tries):', JSON.stringify(cost.sort((a, b) => b[0] - a[0]).slice(0, 8)));
      if (!bad && only === 1) writeFileSync(new URL('../src/engine/seeds.ts', import.meta.url), `/** Made by scripts/find-levels.mjs: the seed of level n is n * 1000 + SEEDS[n - 1]. */\nexport const SEEDS = [${seeds.join(',')}];\n`);
    });
} else {
  let k = 0;
  for (let n = 1; n <= LEVELS; n++) {
    if (only > 1 && n > 20 && n % only !== 0 && !(isBoss(n) && n % 50 === 0)) continue;
    if (k++ % HELPERS !== workerData) continue;
    const t = performance.now();
    let s = 0;
    while (s < TRIES && !make(n, n * 1000 + s)) s++;
    const a = performance.now();
    if (s < TRIES) make(n, n * 1000 + s);
    parentPort.postMessage({ n, s: s < TRIES ? s : -1, ms: performance.now() - a, all: a - t });
  }
}
