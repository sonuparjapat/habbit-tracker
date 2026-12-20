/**
 * Builds the 600 Quiltwork levels and stores them in src/engine/levels.ts.
 * Building is slow (every level is proven solvable by a search), so it runs here once, not on phones.
 *
 *   node scripts/make-levels.mjs            → builds all levels using several processes
 *   node scripts/make-levels.mjs 1 100 out  → (used internally) builds levels 1..100 into out.json
 */
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const engine = pathToFileURL(path.join(here, '../src/engine/quilt.ts')).href;
const args = process.argv.slice(2);
const redoFrom = args[0] === '--from' ? Number(args[1]) : 0; // rebuild only levels from this number on
const hardOnly = args.includes('--hard'); // …and of those, only the Hard ones
const [from, to, out] = redoFrom ? [] : args;

if (from) {
  const q = await import(engine);
  const list = [];
  for (let n = Number(from); n <= Number(to); n++) list.push(q.packLevel(q.generateLevel(n)));
  writeFileSync(out, JSON.stringify(list));
} else {
  const q = await import(engine);
  const jobs = Math.max(2, Math.min(8, os.cpus().length - 1));
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'quilt-'));
  // interleave hard and easy levels by giving each process every jobs-th block of 10
  const blocks = [];
  if (hardOnly) for (let s = redoFrom; s <= q.LEVELS; s++) q.isHard(s) && blocks.push([s, s]);
  else for (let s = redoFrom || 1; s <= q.LEVELS; s += 10) blocks.push([s, Math.min(q.LEVELS, s + 9)]);
  const old = redoFrom ? (await import(pathToFileURL(path.join(here, '../src/engine/levels.ts')).href)).LEVEL_DATA : [];
  const keep = hardOnly ? [] : old.slice(0, redoFrom - 1);
  let next = 0;
  const results = new Map();
  const started = Date.now();
  await Promise.all(
    Array.from({ length: jobs }, async () => {
      while (next < blocks.length) {
        const [a, b] = blocks[next++];
        const file = path.join(tmp, `${a}.json`);
        await new Promise((res, rej) => {
          const p = spawn(process.execPath, ['--no-warnings', fileURLToPath(import.meta.url), String(a), String(b), file], { stdio: 'inherit' });
          p.on('exit', (code) => (code === 0 ? res() : rej(new Error(`levels ${a}-${b} failed`))));
        });
        results.set(a, JSON.parse(readFileSync(file, 'utf8')));
        process.stdout.write(`\rbuilt ${results.size * (hardOnly ? 1 : 10)}/${q.LEVELS - (redoFrom ? redoFrom - 1 : 0)} in ${Math.round((Date.now() - started) / 1000)}s   `);
      }
    }),
  );
  let all = [...keep, ...[...results.keys()].sort((x, y) => x - y).flatMap((k) => results.get(k))];
  if (hardOnly) {
    all = old.slice();
    for (const [n, list] of results) all[n - 1] = list[0];
  }
  const body = `// Made by scripts/make-levels.mjs. Do not edit by hand: run \`npm run levels\` to rebuild.\n// One packed string per level (see packLevel in quilt.ts).\nexport const LEVEL_DATA: readonly string[] = ${JSON.stringify(all, null, 0).replace(/","/g, '",\n  "').replace('["', '[\n  "').replace(/"\]$/, '",\n]')};\n`;
  writeFileSync(path.join(here, '../src/engine/levels.ts'), body);
  console.log(`\nwrote ${all.length} levels`);
}
