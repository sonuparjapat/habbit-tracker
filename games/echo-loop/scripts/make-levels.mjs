// Generates every Echo Loop level and PROVES it: the exact solver finds the fewest loops (par) and a plan, and the plan is
// replayed by the game's own rules. Output: src/levels.ts (a plain list; the app just loads it, nothing to generate on the phone).
// Run: node scripts/make-levels.mjs [count]    (about a minute for 600 levels)
import { writeFileSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import * as e from '../src/engine/echo.ts';

const COUNT = Number(process.argv[2] ?? 600);

/** The recipe for level n (1-based): board size, colours, doors and the par we are aiming for. */
export function recipe(n) {
  const hard = n >= 10 && n % 5 === 0;
  let size = n <= 2 ? 5 : n <= 12 ? 5 + (n % 2) : n <= 60 ? 6 : 7;
  let par = n <= 9 ? 2 : n <= 29 ? 2 + (n % 3 === 0 ? 1 : 0) : n <= 79 ? 3 : n <= 159 ? 3 + (n % 2) : n <= 299 ? 4 : n <= 449 ? 4 + (n % 2) : 5;
  if (hard) par += 1;
  par = Math.min(par, 5);
  if (hard && n > 40) size = Math.min(7, size + 1);
  const colors = n <= 3 ? 1 : n <= 14 ? Math.min(2, par - 1) : 3;
  return { size, par, colors: Math.max(1, Math.min(colors, 3)), hard, walls: 0.1 + Math.min(0.14, n / 3000) };
}

const idx = (x, y, w) => y * w + x;
const around = (c, w, h) => [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([dx, dy]) => [(c % w) + dx, Math.floor(c / w) + dy]).filter(([x, y]) => x >= 0 && y >= 0 && x < w && y < h).map(([x, y]) => y * w + x);

function flood(open, from, w, h) {
  const seen = new Set([from]);
  const q = [from];
  while (q.length) {
    const c = q.shift();
    for (const nb of around(c, w, h)) if (open(nb) && !seen.has(nb)) { seen.add(nb); q.push(nb); }
  }
  return seen;
}
function shortest(open, from, to, w, h) {
  const prev = new Map([[from, -1]]);
  const q = [from];
  while (q.length) {
    const c = q.shift();
    if (c === to) break;
    for (const nb of around(c, w, h)) if (open(nb) && !prev.has(nb)) { prev.set(nb, c); q.push(nb); }
  }
  if (!prev.has(to)) return null;
  const path = [];
  for (let c = to; c !== -1; c = prev.get(c)) path.unshift(c);
  return path;
}

/** Try to build one room for a recipe; returns { level, par, plan } or null. */
function attempt(r, rnd) {
  const { size: w, colors } = r;
  const h = w;
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const wall = new Set();
  for (let i = 0; i < w * h; i++) if (rnd() < r.walls) wall.add(i);
  const free = [...Array(w * h).keys()].filter((i) => !wall.has(i));
  if (free.length < w * h * 0.55) return null;
  const S = pick(free);
  const far = free.filter((c) => Math.abs((c % w) - (S % w)) + Math.abs(Math.floor(c / w) - Math.floor(S / w)) >= w);
  if (!far.length) return null;
  const E = pick(far);
  const path = shortest((c) => !wall.has(c), S, E, w, h);
  if (!path || path.length < r.par + 3) return null;
  // doors along the path, spaced out (never next to the start or the exit)
  const nd = Math.min(path.length - 4, Math.max(1, r.par - 1 + (rnd() < 0.4 ? 1 : 0)));
  const slots = [];
  const span = path.length - 4;
  for (let i = 0; i < nd; i++) slots.push(2 + Math.floor(((i + 0.5) * span) / nd + (rnd() - 0.5) * (span / nd) * 0.6));
  const doors = [...new Set(slots)].map((s) => path[Math.max(2, Math.min(path.length - 3, s))]);
  const doorCol = new Map(doors.map((d, i) => [d, i % colors]));
  const used = new Set([S, E, ...doors]);
  const plates = new Map();
  let prevReach = flood((c) => !wall.has(c) && !doorCol.has(c), S, w, h);
  doors.forEach((d, i) => {
    // the plate for door i lives in the part of the room that opens up after the earlier doors
    const open = new Set(doors.slice(0, i));
    const reach = flood((c) => !wall.has(c) && (!doorCol.has(c) || open.has(c)), S, w, h);
    let cand = [...reach].filter((c) => !used.has(c) && (Math.abs((c % w) - (d % w)) + Math.abs(Math.floor(c / w) - Math.floor(d / w))) >= 2);
    const fresh = cand.filter((c) => !prevReach.has(c));
    if (i > 0 && fresh.length) cand = fresh;
    if (!cand.length) return;
    const c = pick(cand);
    plates.set(c, doorCol.get(d));
    used.add(c);
    prevReach = reach;
  });
  if (plates.size < doors.length) return null;
  // decoys: a couple of extra plates in free cells keep the room from being too obvious
  const decoys = Math.floor(rnd() * (w >= 7 ? 2 : 3));
  for (let i = 0; i < decoys; i++) {
    const c = pick(free.filter((x) => !used.has(x)));
    if (c !== undefined) { plates.set(c, Math.floor(rnd() * colors)); used.add(c); }
  }
  // text form
  const rows = [];
  for (let y = 0; y < h; y++) {
    let row = '';
    for (let x = 0; x < w; x++) {
      const c = idx(x, y, w);
      row += c === S ? 'S' : c === E ? 'E' : wall.has(c) ? '#' : plates.has(c) ? String.fromCharCode(97 + plates.get(c)) : doorCol.has(c) ? String.fromCharCode(65 + doorCol.get(c)) : '.';
    }
    rows.push(row);
  }
  const grid = rows.join('/');
  // pick a time limit with a little slack (fair), and prove the par; give up quickly on rooms that are too expensive to prove
  const dist = path.length - 1;
  for (const slack of r.hard ? [2, 4, 6] : [3, 5, 7]) {
    const T = Math.min(16, dist + slack);
    const level = e.parseLevel(grid, T);
    const sol = e.solve(level, { ghosts: [] }, r.par, 40, 60000);
    if (sol && e.verifyPlan(level, sol.plan)) return { grid, T, par: sol.par, plan: sol.plan, level };
  }
  return null;
}

export { attempt };
export function build(n, tries = 600, budgetMs = 5000) {
  const r = recipe(n);
  const rnd = e.randomFrom(n * 2654435761);
  const t0 = Date.now();
  let best = null;
  for (let i = 0; i < tries; i++) {
    const out = attempt(r, rnd);
    if (out) {
      if (out.par === r.par) return { ...out, tries: i + 1 };
      if (out.par >= 2 && (!best || Math.abs(out.par - r.par) < Math.abs(best.par - r.par))) best = { ...out, tries: i + 1 };
    }
    // out of time: settle for the closest par we found (one lower is fine, it is still proven)
    if (Date.now() - t0 > budgetMs && best && best.par >= r.par - 1) break;
    if (Date.now() - t0 > budgetMs * 4 && best) break;
  }
  return best;
}

// Usage: node make-levels.mjs part <from> <to>   -> writes scripts/.parts/<from>.json
//        node make-levels.mjs merge <count>        -> joins the parts into src/levels.ts
if (process.argv[1].endsWith('make-levels.mjs')) {
  const parts = new URL('./.parts/', import.meta.url);
  if (process.argv[2] === 'extra') {
    // Make extra hard rooms whose par is PROVEN exactly (used to replace rooms that could not be proven, and to keep the top hard).
    // node make-levels.mjs extra <seed> <count> <minPar>
    const seed = +process.argv[3], want = +process.argv[4], minPar = +process.argv[5] || 4;
    const file = new URL('x' + seed + '.json', parts);
    const out = [];
    const rnd = e.randomFrom(seed * 7919 + 13);
    const t0 = Date.now();
    for (let i = 0; out.length < want; i++) {
      const n = 300 + Math.floor(rnd() * 300); // late-game recipes: par 4-5, 7x7, three colours
      const c = attempt(recipe(n), rnd);
      if (!c || c.par < minPar) continue;
      const s = e.solve(c.level, { ghosts: [] }, c.par, 1e9, 500000, Date.now() + 15000);
      if (!s || !s.exact || s.par < minPar || !e.verifyPlan(c.level, s.plan)) continue;
      out.push({ n: 0, extra: true, g: c.grid, t: c.T, par: s.par, sol: s.plan, exact: true });
      writeFileSync(file, JSON.stringify(out));
      console.log('extra', out.length, 'par', s.par, Math.round((Date.now() - t0) / 1000), 's');
    }
    console.log('extra done', seed);
  } else if (process.argv[2] === 'exact') {
    // Re-solve existing parts with the uncapped (exact) solver: par becomes the proven minimum.
    const file = new URL(process.argv[3] + '.json', parts);
    const list = JSON.parse(readFileSync(file, 'utf8'));
    const t0 = Date.now();
    for (const x of list) {
      if (x.exact) continue;
      const lv = e.parseLevel(x.g, x.t);
      if (x.exact === false) continue; // already tried and timed out
      const s = e.solve(lv, { ghosts: [] }, x.par, 1e9, 500000, Date.now() + 20000);
      if (s && s.exact && e.verifyPlan(lv, s.plan)) Object.assign(x, { par: s.par, sol: s.plan, exact: true });
      else x.exact = false;
      writeFileSync(file, JSON.stringify(list)); // save progress after every level
      if (x.n % 10 === 0) console.log(x.n, Math.round((Date.now() - t0) / 1000), 's');
    }
    writeFileSync(file, JSON.stringify(list));
    console.log('exact done', process.argv[3], list.filter((x) => !x.exact).length, 'unproven');
  } else if (process.argv[2] === 'part') {
    mkdirSync(parts, { recursive: true });
    const from = +process.argv[3], to = +process.argv[4];
    const out = [];
    const t0 = Date.now();
    for (let n = from; n <= to; n++) {
      const b = build(n);
      if (!b) { console.log('FAILED level', n); process.exit(1); }
      out.push({ n, g: b.grid, t: b.T, par: b.par, want: recipe(n).par, sol: b.plan });
      if (n % 10 === 0) console.log(n, Math.round((Date.now() - t0) / 1000), 's');
    }
    writeFileSync(new URL(from + '.json', parts), JSON.stringify(out));
    console.log('part done', from, to);
  } else {
    const pool = [];
    for (const f of readdirSync(parts)) pool.push(...JSON.parse(readFileSync(new URL(f, parts), 'utf8')));
    const proven = pool.filter((x) => x.exact === true);
    const unproven = pool.length - proven.length;
    // Levels 1-20 are the gentle opening, kept in their made order. After that, rooms are ordered by difficulty,
    // and every Hard slot (each 5th level) takes a room that needs one more loop than its neighbours, so it stands out.
    const early = proven.filter((x) => !x.extra && x.n <= 20).sort((p, q) => p.n - q.n);
    const score = (x) => e.difficultyScore(x.g, x.t, x.par);
    const rest = proven.filter((x) => !early.includes(x)).sort((p, q) => score(p) - score(q));
    const COUNT = Math.min(+process.argv[3] || 600, early.length + rest.length);
    const all = [...early];
    for (let n = early.length + 1; n <= COUNT; n++) {
      let k = 0;
      if (e.isHard(n)) {
        // the next room that needs one more loop than the levels around it (or, failing that, a clearly harder one)
        const p = rest.findIndex((x) => x.par > rest[0].par);
        k = p > 0 ? p : Math.min(rest.length - 1, 25);
      }
      all.push({ ...rest.splice(k, 1)[0], n });
    }
    console.log('proven rooms', proven.length, '· unproven dropped', unproven, '· using', all.length);
    const out = all.map(({ g, t, par, sol }) => ({ g, t, par, sol }));
    const ts = `// GENERATED by scripts/make-levels.mjs: do not edit by hand. ${out.length} levels, each proven by the exact solver.\n// g: the room (see parseLevel in engine/echo.ts) · t: ticks per loop · par: the fewest loops possible · sol: one move string per loop.\nexport type LevelData = { g: string; t: number; par: number; sol: string[] };\nexport const LEVELS: LevelData[] = ${JSON.stringify(out)};\n`;
    writeFileSync(new URL('../src/levels.ts', import.meta.url), ts);
    console.log('wrote', out.length, 'levels');
  }
}
