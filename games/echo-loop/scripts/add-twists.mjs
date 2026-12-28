// Adds the twists (arrows, blinking gates, portals, cracked floor, short loops, lights out) to the proven rooms in
// src/levels.ts, and PROVES every changed room again with the exact solver. A twist is only kept when the room still
// has an exact par (never lower than before) and the new solution really walks over the twist.
// Run once after make-levels: node scripts/add-twists.mjs   (keeps a copy of the plain rooms in scripts/.plain.json)
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import * as e from '../src/engine/echo.ts';
import { twistsFor } from '../src/engine/twists.ts';

const plainFile = new URL('./.plain.json', import.meta.url);
const levelsFile = new URL('../src/levels.ts', import.meta.url);
if (!existsSync(plainFile)) {
  // first run: remember the plain rooms, so the twists can always be made again from scratch
  const { LEVELS } = await import('../src/levels.ts');
  writeFileSync(plainFile, JSON.stringify(LEVELS.map(({ g, t, par, sol }) => ({ g, t, par, sol }))));
}
const plain = JSON.parse(readFileSync(plainFile, 'utf8'));

const MOVES = e.DIRS;
/** Every run of a plan (the cells at each tick), replayed with the game's rules. */
function runsOf(level, plan) {
  const ghosts = [];
  for (const moves of plan) {
    const r = e.replay(level, ghosts, moves);
    if (!r) return null;
    ghosts.push(r);
  }
  return ghosts;
}
const prove = (grid, T, maxPar) => {
  const level = e.parseLevel(grid, T);
  const s = e.solve(level, { ghosts: [] }, maxPar, 1e9, 300000, Date.now() + 700); // impossible rooms give up quickly
  if (!s || !s.exact || !e.verifyPlan(level, s.plan)) return null;
  return { level, par: s.par, sol: s.plan };
};
const setAt = (grid, i, ch) => {
  const w = grid.indexOf('/') < 0 ? grid.length : grid.indexOf('/');
  const rows = grid.split('/');
  const y = Math.floor(i / w), x = i % w;
  rows[y] = rows[y].slice(0, x) + ch + rows[y].slice(x + 1);
  return rows.join('/');
};

/** Cells the runners walk over (plain floor only), with the direction they were entered from. */
function walked(level, plan) {
  const runs = runsOf(level, plan);
  const out = new Map();
  if (!runs) return out;
  for (const run of runs) {
    for (let t = 1; t < run.length; t++) {
      const c = run[t];
      if (c === run[t - 1] || c === level.start || c === level.exit || level.cells[c] !== e.FLOOR) continue;
      const dx = (c % level.w) - (run[t - 1] % level.w), dy = Math.floor(c / level.w) - Math.floor(run[t - 1] / level.w);
      const dir = MOVES.findIndex(([x, y]) => x === dx && y === dy);
      if (dir >= 0 && dir < 4 && !out.has(c)) out.set(c, dir);
    }
  }
  return out;
}

/** Does the proven solution walk over a cell of this tile type? */
const uses = (r, type) => {
  const runs = runsOf(r.level, r.sol);
  return !!runs && runs.some((run) => run.some((c, t) => t > 0 && (r.level.cells[c] === type || (type === e.PORTAL && r.level.cells[c] === e.PORTAL))));
};

/** Try to add one twist to a room. Returns the new room, or null. `rnd` keeps it the same on every run. */
function addTwist(room, twist, rnd, maxPar) {
  const level = e.parseLevel(room.g, room.t);
  const cand = [...walked(level, room.sol)].sort(() => rnd() - 0.5).slice(0, 10);
  const better = (a, b) => !b || a.par > b.par;
  let best = null;
  const keep = (g, T, type) => {
    if (best && best.par > room.par) return; // already found one that needs an extra loop
    const r = prove(g, T, maxPar);
    if (r && r.par >= room.par && r.par <= room.par + 1 && uses(r, type) && better(r, best)) best = { g, t: T, par: r.par, sol: r.sol };
  };
  if (twist === 'arrow') for (const [c, dir] of cand) keep(setAt(room.g, c, '^>v<'[dir]), room.t, e.ONEWAY);
  if (twist === 'gate') for (const [c] of cand) for (const ch of ['1', '2']) keep(setAt(room.g, c, ch), room.t, e.GATE);
  if (twist === 'crack') for (const [c] of cand) keep(setAt(room.g, c, '%'), room.t, e.CRACK);
  if (twist === 'portal') {
    // one end on the route, the other somewhere the runners never went
    const floor = [...room.g.replace(/\//g, '')].flatMap((ch, i) => (ch === '.' ? [i] : []));
    const route = new Set(cand.map(([c]) => c));
    const far = floor.filter((i) => !route.has(i)).sort(() => rnd() - 0.5).slice(0, 6);
    for (const [a] of cand.slice(0, 5)) for (const b of far) keep(setAt(setAt(room.g, a, 'o'), b, 'o'), room.t, e.PORTAL);
  }
  if (twist === 'rush') {
    // a shorter loop: the fewest ticks that still keep the room's par
    for (let T = room.t - 1; T >= 4; T--) {
      const r = prove(room.g, T, maxPar);
      if (!r || r.par !== room.par) break;
      best = { g: room.g, t: T, par: r.par, sol: r.sol };
    }
  }
  if (twist === 'dark') return room; // lights out is drawn by the screen only
  return best;
}

/** A later twist can change the solution: only list the tile twists the final solution still walks over. */
export function stillUsed(room, tw) {
  const r = { level: e.parseLevel(room.g, room.t), sol: room.sol };
  const type = { gate: e.GATE, arrow: e.ONEWAY, portal: e.PORTAL, crack: e.CRACK };
  return tw.filter((x) => !(x in type) || uses(r, type[x]));
}

const out = [];
const t0 = Date.now();
const missed = {};
for (let n = 1; n <= plain.length; n++) {
  const rnd = e.randomFrom(n * 7919 + 3);
  let room = { ...plain[n - 1] };
  const tw = [];
  for (const twist of twistsFor(n)) {
    const next = addTwist(room, twist, rnd, Math.min(6, room.par + 1));
    if (next) {
      room = next;
      tw.push(twist);
    } else missed[twist] = (missed[twist] ?? 0) + 1;
  }
  out.push({ g: room.g, t: room.t, par: room.par, sol: room.sol, tw: stillUsed(room, tw) });
  if (n % 25 === 0) console.log(n, Math.round((Date.now() - t0) / 1000), 's');
}
console.log('twists that could not be placed:', JSON.stringify(missed));
const ts = `// GENERATED by scripts/make-levels.mjs + scripts/add-twists.mjs: do not edit by hand. ${out.length} levels, each proven by the exact solver.
// g: the room (see parseLevel in engine/echo.ts) · t: ticks per loop · par: the fewest loops possible · sol: one move string per loop
// tw: the twists on this level (see engine/twists.ts).
export type LevelData = { g: string; t: number; par: number; sol: string[]; tw?: string[] };
export const LEVELS: LevelData[] = ${JSON.stringify(out)};
`;
writeFileSync(levelsFile, ts);
console.log('wrote', out.length, 'levels');
