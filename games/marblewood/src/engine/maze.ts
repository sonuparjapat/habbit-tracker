/**
 * Marblewood engine: pure TypeScript, no React, so it can be tested with `node --test`.
 *
 * A level is a wooden maze of w × h cells (1 unit each). Walls are thin bars on cell edges.
 * Tilt the board and the marble rolls: it speeds up downhill, slows on mud, bounces softly off walls,
 * falls into holes (back to the start) and wins when it drops into the goal cup.
 * Keys open the door of the same colour. Later twists: gems (the cup stays shut until all are taken), ice (slippery),
 * boost pads (fling the marble along), a big marble, flipped controls and lights-out mazes (the last two are screen-only).
 *
 * Every level is checked by a robot driver (`drive` below) that must reach the goal with real physics,
 * and the 3-star time (par) comes from the robot's time.
 */

export const LEVELS = 600;
export const PER_PAGE = 20;

// ---------- random numbers (seeded, so every phone builds the same mazes) ----------
export type Rng = () => number;
export function makeRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function dailySeed(dateKey: string) {
  let h = 2166136261;
  for (const ch of dateKey) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}
function shuffle<T>(list: readonly T[], rnd: Rng): T[] {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---------- the board ----------
export type Pt = { x: number; y: number };
/** A wall bar from (x1,y1) to (x2,y2) along a cell edge. A door has a colour and opens when its key is taken. */
export type Wall = { x1: number; y1: number; x2: number; y2: number; door?: number };
export type Hole = { x: number; y: number; r: number };
export type Key = { x: number; y: number; color: number };

export type Level = {
  id: string;
  num: number;
  w: number;
  h: number;
  walls: Wall[];
  holes: Hole[];
  keys: Key[];
  /** Cells covered in mud, as y * w + x. */
  mud: number[];
  start: Pt; // centre of the start cell
  goal: Pt; // centre of the goal cup
  /** Seconds for three stars (robot time, generously rounded). */
  par: number;
  hard: boolean;
  news: Twist | null;
  /** Gems to collect: the goal cup stays shut until every one is taken. */
  gems: Pt[];
  /** Icy cells (y * w + x): almost no grip. */
  ice: number[];
  /** Boost pads: a cell that pushes the marble hard in one direction. */
  boosts: Boost[];
  /** Marble radius (a "big marble" level has a bigger one). */
  r: number;
  /** Flipped controls: tilting left rolls right (screen-only, the robot never needs it). */
  flip: boolean;
  /** Lights out: only the cells near the marble can be seen (screen-only). */
  dark: boolean;
  /** A Grand Maze: every 10th level, bigger and full of twists. */
  boss: boolean;
};
export type Boost = { cell: number; dx: number; dy: number };
export type Twist = 'gems' | 'ice' | 'boost' | 'holes' | 'flip' | 'big' | 'mud' | 'boss' | 'dark' | 'keys' | 'corners' | 'loops';

export const R = 0.26; // marble radius
export const BIG_R = 0.36; // the big marble (still fits every corridor: 0.9 wide between walls)
export const WALL = 0.1; // wall thickness
export const HOLE_R = 0.3;
export const GOAL_R = 0.3;

// ---------- maze generation ----------
type Grid = { w: number; h: number; /** open[cell] = bit set: 1 up, 2 right, 4 down, 8 left */ open: number[] };
const DIRS = [
  { b: 1, dx: 0, dy: -1, back: 4 },
  { b: 2, dx: 1, dy: 0, back: 8 },
  { b: 4, dx: 0, dy: 1, back: 1 },
  { b: 8, dx: -1, dy: 0, back: 2 },
];

/** A perfect maze (one way between any two cells), carved by a random depth-first walk. */
function carve(w: number, h: number, rnd: Rng, straight: number): Grid {
  const open = Array(w * h).fill(0);
  const seen = Array(w * h).fill(false);
  const stack = [0];
  seen[0] = true;
  let lastDir = -1;
  while (stack.length) {
    const cell = stack[stack.length - 1];
    const x = cell % w;
    const y = Math.floor(cell / w);
    const choices = DIRS.map((d, i) => ({ d, i })).filter(({ d }) => {
      const nx = x + d.dx;
      const ny = y + d.dy;
      return nx >= 0 && ny >= 0 && nx < w && ny < h && !seen[ny * w + nx];
    });
    if (!choices.length) {
      stack.pop();
      lastDir = -1;
      continue;
    }
    // `straight` > 0 prefers long corridors (easier to roll through), 0 gives twisty mazes
    const keep = choices.find((c) => c.i === lastDir);
    const pick = keep && rnd() < straight ? keep : choices[Math.floor(rnd() * choices.length)];
    const n = (y + pick.d.dy) * w + x + pick.d.dx;
    open[cell] |= pick.d.b;
    open[n] |= pick.d.back;
    seen[n] = true;
    stack.push(n);
    lastDir = pick.i;
  }
  return { w, h, open };
}

/** Knock out some walls at dead ends so the maze gets loops (more than one way round). */
function braid(g: Grid, rnd: Rng, amount: number) {
  for (let cell = 0; cell < g.w * g.h; cell++) {
    if (bits(g.open[cell]) !== 1 || rnd() > amount) continue;
    const x = cell % g.w;
    const y = Math.floor(cell / g.w);
    const shut = DIRS.filter((d) => !(g.open[cell] & d.b) && x + d.dx >= 0 && y + d.dy >= 0 && x + d.dx < g.w && y + d.dy < g.h);
    if (!shut.length) continue;
    const d = shut[Math.floor(rnd() * shut.length)];
    g.open[cell] |= d.b;
    g.open[(y + d.dy) * g.w + x + d.dx] |= d.back;
  }
}
const bits = (n: number) => (n & 1) + ((n >> 1) & 1) + ((n >> 2) & 1) + ((n >> 3) & 1);

/** Shortest path of cells from a to b (breadth-first), avoiding blocked cells and shut doors. */
export function cellPath(g: Grid, a: number, b: number, blocked: ReadonlySet<number> = new Set(), shut: ReadonlySet<string> = new Set()): number[] | null {
  const prev = new Map<number, number>([[a, -1]]);
  const queue = [a];
  while (queue.length) {
    const cell = queue.shift()!;
    if (cell === b) break;
    const x = cell % g.w;
    const y = Math.floor(cell / g.w);
    for (const d of DIRS) {
      if (!(g.open[cell] & d.b)) continue;
      const n = (y + d.dy) * g.w + x + d.dx;
      if (prev.has(n) || blocked.has(n) || shut.has(edgeKey(cell, n))) continue;
      prev.set(n, cell);
      queue.push(n);
    }
  }
  if (!prev.has(b)) return null;
  const out = [b];
  while (prev.get(out[0])! !== -1) out.unshift(prev.get(out[0])!);
  return out;
}
const edgeKey = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);

/** The wall bars for a grid: every closed edge, merged into long bars where they line up. */
function wallsOf(g: Grid, doors: { a: number; b: number; color: number }[]): Wall[] {
  const out: Wall[] = [];
  const { w, h } = g;
  // horizontal bars: the top edge of each cell row (and the bottom border)
  for (let y = 0; y <= h; y++) {
    let run = -1;
    for (let x = 0; x <= w; x++) {
      const closed = x < w && (y === 0 || y === h || !(g.open[y * w + x] & 1));
      if (closed && run < 0) run = x;
      if (!closed && run >= 0) {
        out.push({ x1: run, y1: y, x2: x, y2: y });
        run = -1;
      }
    }
  }
  for (let x = 0; x <= w; x++) {
    let run = -1;
    for (let y = 0; y <= h; y++) {
      const closed = y < h && (x === 0 || x === w || !(g.open[y * w + x] & 8));
      if (closed && run < 0) run = y;
      if (!closed && run >= 0) {
        out.push({ x1: x, y1: run, x2: x, y2: y });
        run = -1;
      }
    }
  }
  for (const d of doors) {
    const ax = d.a % w;
    const ay = Math.floor(d.a / w);
    const bx = d.b % w;
    const by = Math.floor(d.b / w);
    if (ay === by) {
      const x = Math.max(ax, bx);
      out.push({ x1: x, y1: ay, x2: x, y2: ay + 1, door: d.color });
    } else {
      const y = Math.max(ay, by);
      out.push({ x1: ax, y1: y, x2: ax + 1, y2: y, door: d.color });
    }
  }
  return out;
}

const centre = (g: { w: number }, cell: number): Pt => ({ x: (cell % g.w) + 0.5, y: Math.floor(cell / g.w) + 0.5 });

// ---------- level recipes ----------
type Spec = { w: number; h: number; straight: number; braid: number; deadHoles: number; cornerHoles: number; keys: number; mud: number; hard: boolean; gems: number; ice: number; boosts: number; big: boolean; flip: boolean; dark: boolean; boss: boolean };

export const isHard = (num: number) => num > 5 && num % 5 === 0;
export const isBoss = (num: number) => num >= 10 && num % 10 === 0;

// The first levels each bring something new (levels 1–2 teach the game). Fields here replace the normal recipe.
const EARLY: Record<number, Partial<Spec> & { news?: Twist }> = {
  3: { gems: 1, news: 'gems' },
  4: { ice: 2, news: 'ice' },
  5: { boosts: 2, news: 'boost' },
  6: { deadHoles: 2, news: 'holes' },
  7: { flip: true, news: 'flip' },
  8: { big: true, news: 'big' },
  9: { mud: 0.14, news: 'mud' },
  10: { news: 'boss' },
  11: { dark: true, news: 'dark' },
  12: { keys: 1, news: 'keys' },
  13: { cornerHoles: 2, news: 'corners' },
  14: { gems: 2, ice: 2 },
  16: { boosts: 2, deadHoles: 2 },
  17: { dark: true, gems: 1 },
  18: { braid: 0.3, keys: 1, news: 'loops' },
  19: { flip: true, boosts: 2 },
};

/** A whole number from a level number, to mix the twists of later levels (the same on every phone). */
const mixOf = (n: number) => (Math.imul(n ^ 0x5bd1e995, 0x27d4eb2d) >>> 0) % 4096;

/**
 * Every level's recipe. The maze grows and hazards pile up as the numbers rise:
 * levels 3–19 each bring something new, every 10th level is a Grand Maze, and later levels mix 1–3 twists.
 */
export function specOf(num: number): Spec {
  const hard = isHard(num);
  const boss = isBoss(num);
  const grow = Math.min(1, (num - 1) / 130); // 0 → 1 over the first 130 levels
  let w = Math.round(4 + grow * 4); // 4 → 8 wide
  let h = Math.round(6 + grow * 5); // 6 → 11 tall
  if (num > 400) {
    w = 9;
    h = 12;
  }
  if (hard) {
    w = Math.min(9, w + 1);
    h = Math.min(13, h + 1);
  }
  const straight = Math.max(0.15, 0.75 - num / 300);
  const deadHoles = num >= 6 ? Math.min(10, 1 + Math.floor((num - 11) / 25) + (hard ? 2 : 0)) : 0;
  const cornerHoles = num >= 21 ? Math.min(8, 1 + Math.floor((num - 21) / 30) + (hard ? 2 : 0)) : 0;
  const keys = num >= 21 && num % 3 === 0 ? (num >= 200 && hard ? 2 : 1) : 0;
  const mud = num >= 25 ? Math.min(0.3, 0.06 + num / 3000) : 0;
  const braidAmt = num >= 30 ? Math.min(0.5, 0.15 + num / 2000) : 0;
  const spec: Spec = { w, h, straight, braid: braidAmt, deadHoles, cornerHoles, keys, mud, hard, gems: 0, ice: 0, boosts: 0, big: false, flip: false, dark: false, boss };
  const early = EARLY[num];
  if (early) {
    const { news: _news, ...rest } = early;
    Object.assign(spec, rest);
  } else if (num > 19) {
    const m = mixOf(num);
    const count = num < 60 ? 1 + (m % 2) : 1 + (m % 3);
    const menu = ['gems', 'ice', 'boosts', 'flip', 'dark', 'big', 'gems', 'boosts'] as const;
    for (let k = 0; k < count; k++) {
      const t = menu[(m >> (k * 3 + 1)) % menu.length];
      if (t === 'gems') spec.gems = Math.min(num >= 80 ? 3 : 2, spec.gems + 1);
      else if (t === 'ice') spec.ice = num >= 80 ? 3 : 2;
      else if (t === 'boosts') spec.boosts = num >= 80 ? 3 : 2;
      else spec[t] = true;
    }
  }
  if (boss) {
    spec.w = Math.min(9, spec.w + 1);
    spec.h = Math.min(13, spec.h + 1);
    spec.gems = Math.max(spec.gems, 2);
    spec.boosts = Math.max(spec.boosts, 2);
    spec.deadHoles = Math.max(spec.deadHoles, 2);
  }
  return spec;
}

function newsOf(num: number): Twist | null {
  return EARLY[num]?.news ?? null;
}

/** One try at a level: carve, place goal, hazards, keys and mud; null if it didn't work out. */
function attempt(num: number, spec: Spec, rnd: Rng): Omit<Level, 'par' | 'id' | 'num' | 'hard' | 'news'> | null {
  const g = carve(spec.w, spec.h, rnd, spec.straight);
  if (spec.braid) braid(g, rnd, spec.braid);
  const total = g.w * g.h;
  const startCell = 0;
  // the goal is the far end of the longest path from the start, but kept in the bottom half
  const dist = Array(total).fill(-1);
  dist[startCell] = 0;
  const q = [startCell];
  while (q.length) {
    const c = q.shift()!;
    for (const d of DIRS) {
      if (!(g.open[c] & d.b)) continue;
      const n = c + d.dy * g.w + d.dx;
      if (dist[n] < 0) {
        dist[n] = dist[c] + 1;
        q.push(n);
      }
    }
  }
  const far = [...dist.keys()].filter((c) => Math.floor(c / g.w) >= g.h / 2).sort((a, b) => dist[b] - dist[a]);
  const goalCell = far[Math.floor(rnd() * Math.min(3, far.length))];
  let path = cellPath(g, startCell, goalCell)!;
  const onPath = new Set(path);

  // keys and doors: a door shuts a passage on the path; its key waits in a side branch before the door
  const doors: { a: number; b: number; color: number }[] = [];
  const keys: Key[] = [];
  const shut = new Set<string>();
  for (let k = 0; k < spec.keys; k++) {
    const at = Math.floor(path.length * (0.45 + 0.3 * rnd()));
    if (at < 3 || at >= path.length - 1) return null;
    const a = path[at];
    const b = path[at + 1];
    if (shut.has(edgeKey(a, b))) return null;
    // cells reachable from the start while this door is shut, not on the path, far from it
    const tmp = new Set([...shut, edgeKey(a, b)]);
    const reach = [...Array(total).keys()].filter((c) => !onPath.has(c) && !keys.some((kk) => Math.floor(kk.y) * g.w + Math.floor(kk.x) === c) && cellPath(g, startCell, c, new Set(), tmp));
    if (!reach.length) return null;
    const kc = reach.sort((x, y) => dist[y] - dist[x])[Math.floor(rnd() * Math.min(3, reach.length))];
    shut.add(edgeKey(a, b));
    doors.push({ a, b, color: k + 1 });
    const p = centre(g, kc);
    keys.push({ x: p.x, y: p.y, color: k + 1 });
  }
  // gems: in side branches the marble can reach before any door, far from the plain path
  const gems: Pt[] = [];
  const gemCells: number[] = [];
  for (let k = 0; k < spec.gems; k++) {
    const keyCellsNow = keys.map((kk) => Math.floor(kk.y) * g.w + Math.floor(kk.x));
    const reach = [...Array(total).keys()].filter((c) => !onPath.has(c) && c !== startCell && !keyCellsNow.includes(c) && !gemCells.includes(c) && cellPath(g, startCell, c, new Set(), shut));
    if (!reach.length) return null;
    const gc = reach.sort((x, y) => dist[y] - dist[x])[Math.floor(rnd() * Math.min(4, reach.length))];
    gemCells.push(gc);
    gems.push(centre(g, gc));
  }
  // the route the marble really takes: to each gem, then each key, then on to the goal
  const route: number[] = [startCell];
  {
    let from = startCell;
    const open = new Set(shut);
    for (const gc of gemCells) {
      const p = cellPath(g, from, gc, new Set(), open);
      if (!p) return null;
      route.push(...p.slice(1));
      from = gc;
    }
    for (const k of keys) {
      const kc = Math.floor(k.y) * g.w + Math.floor(k.x);
      const p = cellPath(g, from, kc, new Set(), open);
      if (!p) return null;
      route.push(...p.slice(1));
      from = kc;
      for (const d of doors) if (d.color === k.color) open.delete(edgeKey(d.a, d.b));
    }
    const p = cellPath(g, from, goalCell, new Set(), open);
    if (!p) return null;
    route.push(...p.slice(1));
    path = route;
  }
  const used = new Set(path);

  // holes in dead ends off the route (roll in there and you fall)
  const holes: Hole[] = [];
  const holeCells = new Set<number>();
  const keyCells = new Set([...keys.map((k) => Math.floor(k.y) * g.w + Math.floor(k.x)), ...gemCells]);
  const dead = shuffle(
    [...Array(total).keys()].filter((c) => !used.has(c) && !keyCells.has(c) && c !== startCell && bits(g.open[c]) === 1),
    rnd,
  );
  // prefer dead ends right next to the route: those are the tempting ones
  dead.sort((a, b) => Number(nextTo(g, b, used)) - Number(nextTo(g, a, used)));
  for (const c of dead.slice(0, spec.deadHoles)) {
    const p = centre(g, c);
    holes.push({ x: p.x, y: p.y, r: HOLE_R });
    holeCells.add(c);
  }
  // corner holes on the route: where the route turns, a hole sits in the outer corner of the bend
  const turns: number[] = [];
  for (let i = 1; i < path.length - 1; i++) {
    const a = path[i - 1];
    const b = path[i];
    const c = path[i + 1];
    if (b === goalCell || b === startCell || keyCells.has(b)) continue;
    if (a - b !== b - c && !turns.includes(b)) turns.push(b);
  }
  for (const b of shuffle(turns, rnd).slice(0, spec.cornerHoles)) {
    const i = path.indexOf(b);
    const pa = centre(g, path[i - 1]);
    const pb = centre(g, b);
    const pc = centre(g, path[i + 1]);
    // the outer corner is away from both neighbours
    const ox = Math.sign(pb.x - pa.x) || Math.sign(pb.x - pc.x);
    const oy = Math.sign(pb.y - pa.y) || Math.sign(pb.y - pc.y);
    holes.push({ x: pb.x + ox * 0.27, y: pb.y + oy * 0.27, r: 0.2 });
  }
  // boost pads: on straight stretches the route crosses only once, pushing the way the route goes
  const once = (c: number) => path.indexOf(c) === path.lastIndexOf(c);
  const boosts: Boost[] = [];
  const straights = shuffle(
    [...Array(path.length).keys()].filter((i) => i > 1 && i < path.length - 2 && path[i] - path[i - 1] === path[i + 1] - path[i] && once(path[i]) && !keyCells.has(path[i])),
    rnd,
  );
  for (const i of straights.slice(0, spec.boosts)) {
    const a = centre(g, path[i]);
    const b = centre(g, path[i + 1]);
    boosts.push({ cell: path[i], dx: Math.sign(b.x - a.x), dy: Math.sign(b.y - a.y) });
  }
  if (boosts.length < spec.boosts) return null;
  const boostCells = new Set(boosts.map((bb) => bb.cell));
  // ice: patches of 2–4 cells along the route
  const ice: number[] = [];
  for (let k = 0; k < spec.ice; k++) {
    const at = 1 + Math.floor(rnd() * Math.max(1, path.length - 6));
    const len = 2 + Math.floor(rnd() * 3);
    for (const c of path.slice(at, at + len)) if (c !== goalCell && !boostCells.has(c) && !ice.includes(c)) ice.push(c);
  }
  if (spec.ice && !ice.length) return null;
  // mud on some cells (never on the start, goal, ice or boost pads)
  const mud = spec.mud ? [...Array(total).keys()].filter((c) => c !== startCell && c !== goalCell && !holeCells.has(c) && !ice.includes(c) && !boostCells.has(c) && rnd() < spec.mud) : [];

  return { w: g.w, h: g.h, walls: wallsOf(g, doors), holes, keys, mud, gems, ice, boosts, r: spec.big ? BIG_R : R, flip: spec.flip, dark: spec.dark, boss: spec.boss, start: centre(g, startCell), goal: centre(g, goalCell), route: path } as never;
}

function nextTo(g: Grid, cell: number, set: ReadonlySet<number>) {
  const x = cell % g.w;
  const y = Math.floor(cell / g.w);
  return DIRS.some((d) => g.open[cell] & d.b && set.has((y + d.dy) * g.w + x + d.dx));
}

export type Built = Level & { route: number[] };

/**
 * Builds level `num`: tries recipes until the robot driver can finish one, and sets the par from its time.
 * Slow-ish (it simulates), so the app builds a level only when it is opened, and caches it.
 */
export function generateLevel(num: number, seed = 7919 * num + 13, idPrefix = 'L'): Built {
  const spec = specOf(num);
  const rnd = makeRng(seed);
  // Hard levels build three drivable mazes and keep the toughest (longest drive, most hazards)
  const want = spec.hard ? 3 : 1;
  let best: Built | null = null;
  let found = 0;
  for (let t = 0; t < 40 && found < want; t++) {
    const s = t < 25 ? spec : { ...spec, cornerHoles: Math.max(0, spec.cornerHoles - Math.ceil((t - 24) / 3)) };
    const a = attempt(num, s, rnd) as unknown as Built | null;
    if (!a) continue;
    const lvl: Built = { ...a, id: `${idPrefix}${num}`, num, par: 0, hard: spec.hard, news: idPrefix === 'L' ? newsOf(num) : null };
    const run = drive(lvl);
    if (!run.won) continue;
    lvl.par = Math.ceil((run.time * 1.35 + 4) / 5) * 5;
    found++;
    if (!best || toughness(lvl) > toughness(best)) best = lvl;
  }
  if (best) return best;
  // a plain maze with no hazards is always drivable
  const a = attempt(num, { ...spec, deadHoles: 0, cornerHoles: 0, keys: 0, mud: 0, gems: 0, ice: 0, boosts: 0 }, makeRng(seed + 1)) as unknown as Built;
  const lvl: Built = { ...a, id: `${idPrefix}${num}`, num, par: 0, hard: spec.hard, news: null };
  lvl.par = Math.ceil((drive(lvl).time * 1.35 + 4) / 5) * 5 || 60;
  return lvl;
}

/** How tough a maze is to drive: time plus its hazards (used to pick Hard levels). */
export const toughness = (l: Level) => l.par + l.holes.length * 1.5 + l.keys.length * 6 + l.gems.length * 4;

const cache = new Map<string, Built>();
export function levelFor(num: number): Built {
  const n = Math.max(1, Math.min(LEVELS, Math.floor(num) || 1));
  let l = cache.get(`L${n}`);
  if (!l) {
    l = generateLevel(n);
    cache.set(l.id, l);
  }
  return l;
}
export function dailyLevel(dateKey: string): Built {
  const id = `D${dateKey}`;
  let l = cache.get(id);
  if (!l) {
    const seed = dailySeed(dateKey);
    // the daily maze is a medium-hard level picked by the date
    l = { ...generateLevel(120 + (seed % 200), seed, 'D'), id, num: 0 };
    cache.set(id, l);
  }
  return l;
}

// ---------- physics ----------
export const STEP = 1 / 120;
const ACCEL = 12; // units per second² at full tilt
const ROLL = 0.9; // rolling friction (per second)
const MUD = 5.5;
const MAX_V = 7;
const BOUNCE = 0.25;
const PULL = 9; // how hard a hole's rim pulls the marble in
const ICE = 0.15; // friction on ice (per second): almost none
const ICE_GRIP = 0.5; // tilting on ice only half works
const BOOST = 16; // a boost pad's push

export type Ball = { x: number; y: number; vx: number; vy: number };
export type Play = {
  ball: Ball;
  keys: boolean[]; // taken
  falls: number;
  time: number;
  state: 'rolling' | 'fell' | 'won';
  /** Seconds left of the falling animation before the marble comes back. */
  fallT: number;
  /** Last hit speed, for the bump sound (reset by the screen). */
  bump: number;
  /** A key was just taken (reset by the screen). */
  gotKey: number;
  gems: boolean[]; // taken
  /** A gem was just taken (reset by the screen). */
  gotGem: boolean;
};

export function newPlay(l: Level): Play {
  return { ball: { x: l.start.x, y: l.start.y, vx: 0, vy: 0 }, keys: l.keys.map(() => false), falls: 0, time: 0, state: 'rolling', fallT: 0, bump: 0, gotKey: 0, gems: l.gems.map(() => false), gotGem: false };
}

const FALL_TIME = 0.6;

/** Moves the game on by one fixed step. `tx`, `ty` = tilt, each -1..1 (right / down positive). */
export function step(l: Level, p: Play, tx: number, ty: number): Play {
  if (p.state === 'won') return p;
  if (p.state === 'fell') {
    const fallT = p.fallT - STEP;
    if (fallT > 0) return { ...p, fallT, time: p.time + STEP };
    return { ...p, state: 'rolling', fallT: 0, ball: { x: l.start.x, y: l.start.y, vx: 0, vy: 0 }, time: p.time + STEP };
  }
  let { x, y, vx, vy } = p.ball;
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  const here = cy * l.w + cx;
  const inMud = l.mud.length > 0 && l.mud.includes(here);
  const onIce = l.ice.length > 0 && l.ice.includes(here);
  const R = l.r;
  const grip = onIce ? ICE_GRIP : 1;
  let ax = Math.max(-1, Math.min(1, tx)) * ACCEL * grip;
  let ay = Math.max(-1, Math.min(1, ty)) * ACCEL * grip;
  for (const bb of l.boosts)
    if (bb.cell === here) {
      ax += bb.dx * BOOST;
      ay += bb.dy * BOOST;
    }
  // hole rims pull the marble in
  for (const hole of l.holes) {
    const dx = hole.x - x;
    const dy = hole.y - y;
    const d = Math.hypot(dx, dy);
    const rim = hole.r + 0.22;
    if (d < rim && d > 0.0001) {
      const f = PULL * (1 - (d - hole.r * 0.5) / rim);
      ax += (dx / d) * f;
      ay += (dy / d) * f;
    }
  }
  vx += ax * STEP;
  vy += ay * STEP;
  const fr = 1 - (inMud ? MUD : onIce ? ICE : ROLL) * STEP;
  vx *= fr;
  vy *= fr;
  const sp = Math.hypot(vx, vy);
  const cap = inMud ? MAX_V * 0.35 : MAX_V;
  if (sp > cap) {
    vx *= cap / sp;
    vy *= cap / sp;
  }
  x += vx * STEP;
  y += vy * STEP;
  // walls: push the marble out of any bar it overlaps and bounce softly
  let bump = p.bump;
  for (let i = 0; i < l.walls.length; i++) {
    const wl = l.walls[i];
    if (wl.door && keyTaken(l, p, wl.door)) continue;
    const half = WALL / 2;
    const minX = Math.min(wl.x1, wl.x2) - half;
    const maxX = Math.max(wl.x1, wl.x2) + half;
    const minY = Math.min(wl.y1, wl.y2) - half;
    const maxY = Math.max(wl.y1, wl.y2) + half;
    const nx = Math.max(minX, Math.min(maxX, x));
    const ny = Math.max(minY, Math.min(maxY, y));
    const dx = x - nx;
    const dy = y - ny;
    const d2 = dx * dx + dy * dy;
    if (d2 >= R * R) continue;
    const d = Math.sqrt(d2);
    let ux: number;
    let uy: number;
    if (d > 1e-6) {
      ux = dx / d;
      uy = dy / d;
    } else {
      // centre inside the bar: push out the short way
      const opts = [
        { ux: -1, uy: 0, k: x - minX },
        { ux: 1, uy: 0, k: maxX - x },
        { ux: 0, uy: -1, k: y - minY },
        { ux: 0, uy: 1, k: maxY - y },
      ].sort((a, b) => a.k - b.k)[0];
      ux = opts.ux;
      uy = opts.uy;
    }
    const push = R - d;
    x += ux * push;
    y += uy * push;
    const vn = vx * ux + vy * uy;
    if (vn < 0) {
      vx -= (1 + BOUNCE) * vn * ux;
      vy -= (1 + BOUNCE) * vn * uy;
      bump = Math.max(bump, -vn);
    }
  }
  // keep inside the board whatever happens
  x = Math.max(R, Math.min(l.w - R, x));
  y = Math.max(R, Math.min(l.h - R, y));
  const time = p.time + STEP;
  // keys
  let keys = p.keys;
  let gotKey = p.gotKey;
  l.keys.forEach((k, i) => {
    if (!keys[i] && Math.hypot(k.x - x, k.y - y) < 0.38) {
      keys = keys.slice();
      keys[i] = true;
      gotKey = k.color;
    }
  });
  // gems
  let gems = p.gems;
  let gotGem = p.gotGem;
  l.gems.forEach((gm, i) => {
    if (!gems[i] && Math.hypot(gm.x - x, gm.y - y) < 0.38) {
      gems = gems.slice();
      gems[i] = true;
      gotGem = true;
    }
  });
  // the goal cup (shut until every gem is taken)
  if (gems.every(Boolean) && Math.hypot(l.goal.x - x, l.goal.y - y) < GOAL_R * 0.75) return { ...p, ball: { x: l.goal.x, y: l.goal.y, vx: 0, vy: 0 }, keys, gems, gotGem, time, state: 'won', bump, gotKey };
  // holes
  for (const hole of l.holes) {
    if (Math.hypot(hole.x - x, hole.y - y) < hole.r * 0.8) {
      return { ...p, ball: { x: hole.x, y: hole.y, vx: 0, vy: 0 }, keys, gems, gotGem, time, state: 'fell', fallT: FALL_TIME, falls: p.falls + 1, bump, gotKey };
    }
  }
  return { ...p, ball: { x, y, vx, vy }, keys, gems, gotGem, time, bump, gotKey };
}

const keyTaken = (l: Level, p: Play, color: number) => l.keys.some((k, i) => k.color === color && p.keys[i]);

/** Stars: 3 = no falls within par, 2 = within 1.6 × par or one fall, 1 = finished. */
export function starsFor(l: Level, time: number, falls: number) {
  if (falls === 0 && time <= l.par) return 3;
  if (falls <= 1 && time <= l.par * 1.6) return 2;
  return 1;
}

// ---------- the robot driver (proves levels, sets par, used by tests) ----------
/**
 * Drives the marble along the level's route with real physics: it aims at the next cell centre,
 * slows down near turns and holes, and steers to stop drifting sideways.
 */
export function drive(l: Built, maxTime = 240): { won: boolean; time: number; falls: number } {
  let p = newPlay(l);
  const pts = l.route.map((c) => centre(l, c));
  let i = 1;
  let lastFalls = 0;
  while (p.time < maxTime) {
    if (p.state === 'won') return { won: true, time: p.time, falls: p.falls };
    if (p.falls > lastFalls) {
      lastFalls = p.falls;
      i = 1;
      if (p.falls > 2) return { won: false, time: p.time, falls: p.falls };
    }
    if (p.state === 'fell') {
      p = step(l, p, 0, 0);
      continue;
    }
    const st = steer(l, p, pts, i);
    i = st.i;
    p = step(l, p, st.tx, st.ty);
  }
  return { won: false, time: p.time, falls: p.falls };
}


/** The robot's hands: the tilt that steers the marble toward waypoint i of the route (also used by the browser test). */
export function steer(l: Level, p: Play, pts: Pt[], i: number): { tx: number; ty: number; i: number } {
  const b = p.ball;
  // skip waypoints already reached
  while (i < pts.length - 1 && Math.hypot(pts[i].x - b.x, pts[i].y - b.y) < 0.22) i++;
  const t = pts[i];
  const next = pts[Math.min(pts.length - 1, i + 1)];
  const turning = i + 1 < pts.length && (next.x - t.x) * (t.x - (pts[i - 1]?.x ?? t.x)) + (next.y - t.y) * (t.y - (pts[i - 1]?.y ?? t.y)) <= 0;
  const dx = t.x - b.x;
  const dy = t.y - b.y;
  const d = Math.hypot(dx, dy) || 1;
  const nearHole = l.holes.some((h) => Math.hypot(h.x - b.x, h.y - b.y) < 1.2);
  const want = Math.min(nearHole ? 1.6 : 3.2, (turning || nearHole ? 2.2 : 4) * d + 0.4);
  const wx = (dx / d) * want;
  const wy = (dy / d) * want;
  const tx = (wx - b.vx) * 0.9;
  const ty = (wy - b.vy) * 0.9;
  return { tx, ty, i };
}

export { centre as cellCentre };

// ---------- sideways ----------
/**
 * The same maze turned on its side (x and y swapped), for playing with the phone held sideways.
 * Swapping is a mirror plus a turn, which keeps every path, hole and key in the same place relative to each other.
 */
export function transpose(l: Built): Built {
  const sw = <T extends Pt>(p: T): T => ({ ...p, x: p.y, y: p.x });
  return {
    ...l,
    w: l.h,
    h: l.w,
    walls: l.walls.map((wl) => ({ ...wl, x1: wl.y1, y1: wl.x1, x2: wl.y2, y2: wl.x2 })),
    holes: l.holes.map(sw),
    keys: l.keys.map(sw),
    gems: l.gems.map(sw),
    mud: l.mud.map((c) => (c % l.w) * l.h + Math.floor(c / l.w)),
    ice: l.ice.map((c) => (c % l.w) * l.h + Math.floor(c / l.w)),
    boosts: l.boosts.map((bb) => ({ cell: (bb.cell % l.w) * l.h + Math.floor(bb.cell / l.w), dx: bb.dy, dy: bb.dx })),
    start: sw(l.start),
    goal: sw(l.goal),
    route: l.route.map((c) => (c % l.w) * l.h + Math.floor(c / l.w)),
  };
}

/** How far along the route the marble is: the index of the nearest route cell (0 = start). */
export function routeIndex(l: Built, b: Pt) {
  const cell = Math.floor(b.y) * l.w + Math.floor(b.x);
  const i = l.route.lastIndexOf(cell);
  return i;
}
