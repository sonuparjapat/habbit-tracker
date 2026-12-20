/**
 * Builds the 600 Park Pro levels (and the daily lots) and stores them in src/engine/levels.ts.
 * For every level it tries seeds until the route planner finds a way in AND the robot driver parks there
 * without a scratch, using the real physics. That is slow, so it runs here once, not on phones.
 *
 *   node scripts/make-levels.mjs              → builds everything using several processes
 *   node scripts/make-levels.mjs L 1 10 out   → (used internally) builds levels 1..10 into out.json
 *   node scripts/make-levels.mjs D 0 9 out    → (used internally) builds daily lots 0..9
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const engine = pathToFileURL(path.join(here, '../src/engine/park.ts')).href;
const [kind, from, to, out] = process.argv.slice(2);
const DAILY_LOTS = 200;

const pack = (e) => `${e.seed},${e.relax},${e.par},${e.prims}`;

if (kind === 'L' || kind === 'D') {
  const m = await import(engine);
  const list = [];
  for (let n = Number(from); n <= Number(to); n++) {
    if (kind === 'L') list.push(pack(m.findLevel(n)));
    else {
      // a daily lot that can't be solved quickly is simply left out; each entry keeps its daily number
      try {
        list.push(`${pack(m.findLevel(n, true))},${n}`);
      } catch {}
    }
  }
  writeFileSync(out, JSON.stringify(list));
} else {
  const m = await import(engine);
  const jobs = Math.max(2, Math.min(10, os.cpus().length - 1));
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'park-'));
  const blocks = [];
  for (let s = 1; s <= m.LEVELS; s += 10) blocks.push(['L', s, Math.min(m.LEVELS, s + 9)]);
  for (let s = 0; s < DAILY_LOTS; s += 10) blocks.push(['D', s, Math.min(DAILY_LOTS - 1, s + 9)]);
  let next = 0;
  const results = new Map();
  const started = Date.now();
  await Promise.all(
    Array.from({ length: jobs }, async () => {
      while (next < blocks.length) {
        const [k, a, b] = blocks[next++];
        const file = path.join(tmp, `${k}${a}.json`);
        await new Promise((res, rej) => {
          const p = spawn(process.execPath, ['--no-warnings', fileURLToPath(import.meta.url), k, String(a), String(b), file], { stdio: 'inherit' });
          p.on('exit', (code) => (code === 0 ? res() : rej(new Error(`${k} ${a}-${b} failed`))));
        });
        results.set(`${k}${a}`, JSON.parse(readFileSync(file, 'utf8')));
        process.stdout.write(`\rbuilt ${results.size}/${blocks.length} blocks in ${Math.round((Date.now() - started) / 1000)}s   `);
      }
    }),
  );
  const gather = (k, from, to) => {
    const all = [];
    for (let s = from; s <= to; s += 10) all.push(...results.get(`${k}${s}`));
    return all;
  };
  const levels = gather('L', 1, m.LEVELS);
  const daily = gather('D', 0, DAILY_LOTS - 1);
  const list = (a) => `[\n${a.map((e) => `  '${e}',`).join('\n')}\n]`;
  const body = `// Made by scripts/make-levels.mjs. Do not edit by hand: run \`npm run levels\` to rebuild.
// One entry per level: seed, loosening, par seconds, and the robot's moves (see packPrims in park.ts).
export const LEVEL_DATA: readonly string[] = ${list(levels)};

export const DAILY_DATA: readonly string[] = ${list(daily)};
`;
  writeFileSync(path.join(here, '../src/engine/levels.ts'), body);
  console.log(`\nwrote ${levels.length} levels and ${daily.length} daily lots`);
}
