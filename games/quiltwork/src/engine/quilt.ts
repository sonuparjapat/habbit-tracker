/**
 * Quiltwork engine: pure TypeScript, no React, so it can be tested with `node --test`.
 *
 * The board is 8×8. Cell index = row * 8 + column.
 *   cells[i] = -1  hole in the hoop (not part of the board, levels only)
 *   cells[i] =  0  empty
 *   cells[i] >= 1  a fabric patch (the number picks its fabric)
 * A row or column is "full" when every non-hole cell in it has a patch. Full lines are
 * stitched away (cleared) right after a piece is placed. Pieces can't be turned.
 *
 * Two ways to play:
 *  - Levels (600): a half-filled hoop and a fixed set of pieces. Collect every button
 *    (buttons sit on patches and are collected when their line is cleared), or clear
 *    the whole hoop. Every level is built from a known answer and then proven solvable
 *    by the solver below.
 *  - Endless and Daily: three pieces at a time, score as much as you can.
 *
 * Level twists: SCISSORS (piece 'x1'): drop on any square of the hoop and it snips that whole row and column.
 * PINS: a pinned (double-stitched) patch survives its first clear; the pin comes out and the patch stays.
 * A button on a pinned patch is only collected when the patch itself goes.
 */

export const N = 8;
export const CELLS = N * N;
export const LEVELS = 600;
export const PER_PAGE = 20;

// ---------- random numbers (seeded, so every phone builds the same levels) ----------
export type Rng = () => number;

/** mulberry32. `state` lets endless games be saved and resumed with the same sequence. */
export function makeRng(seed: number): Rng & { state: () => number } {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.state = () => a;
  return next;
}

export function dailySeed(dateKey: string) {
  let h = 2166136261;
  for (const ch of dateKey) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

const pickOne = <T>(list: readonly T[], rnd: Rng): T => list[Math.floor(rnd() * list.length) % list.length];

function shuffle<T>(list: readonly T[], rnd: Rng): T[] {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---------- pieces ----------
export type Shape = { id: string; cells: [number, number][]; h: number; w: number; size: number };

function shape(id: string, rows: string[]): Shape {
  const cells: [number, number][] = [];
  rows.forEach((row, r) => [...row].forEach((ch, c) => ch === '#' && cells.push([r, c])));
  return { id, cells, h: rows.length, w: Math.max(...rows.map((r) => r.length)), size: cells.length };
}

/** Every piece in the game. The letter groups are used to pick pieces by difficulty. */
export const SHAPES: Shape[] = [
  shape('o1', ['#']),
  shape('i2', ['##']),
  shape('j2', ['#', '#']),
  shape('i3', ['###']),
  shape('j3', ['#', '#', '#']),
  shape('i4', ['####']),
  shape('j4', ['#', '#', '#', '#']),
  shape('i5', ['#####']),
  shape('j5', ['#', '#', '#', '#', '#']),
  shape('o4', ['##', '##']),
  shape('o9', ['###', '###', '###']),
  shape('r6', ['###', '###']),
  shape('k6', ['##', '##', '##']),
  shape('v1', ['#.', '##']),
  shape('v2', ['##', '#.']),
  shape('v3', ['##', '.#']),
  shape('v4', ['.#', '##']),
  shape('l1', ['#.', '#.', '##']),
  shape('l2', ['.#', '.#', '##']),
  shape('l3', ['##', '#.', '#.']),
  shape('l4', ['##', '.#', '.#']),
  shape('l5', ['###', '#..']),
  shape('l6', ['###', '..#']),
  shape('l7', ['#..', '###']),
  shape('l8', ['..#', '###']),
  shape('t1', ['###', '.#.']),
  shape('t2', ['.#.', '###']),
  shape('t3', ['#.', '##', '#.']),
  shape('t4', ['.#', '##', '.#']),
  shape('s1', ['.##', '##.']),
  shape('s2', ['##.', '.##']),
  shape('s3', ['#.', '##', '.#']),
  shape('s4', ['.#', '##', '#.']),
  shape('c1', ['#..', '#..', '###']),
  shape('c2', ['###', '#..', '#..']),
  shape('c3', ['###', '..#', '..#']),
  shape('c4', ['..#', '..#', '###']),
  shape('x1', ['#']), // the scissors: snips a whole row and column (see placePiece)
];
export const SHAPE: Record<string, Shape> = Object.fromEntries(SHAPES.map((s) => [s.id, s]));
const SHAPE_INDEX: Record<string, number> = Object.fromEntries(SHAPES.map((s, i) => [s.id, i]));
const SCISSORS_INDEX = SHAPES.findIndex((s) => s.id === 'x1');

export const SCISSORS = 'x1';

/** How many fabrics there are (cells use 1..FABRICS). */
export const FABRICS = 8;

// ---------- 64-bit masks as two 32-bit halves (rows 0-3 = lo, rows 4-7 = hi) ----------
type Bits = { lo: number; hi: number };
const bitLo = (i: number) => (i < 32 ? 1 << i : 0);
const bitHi = (i: number) => (i >= 32 ? 1 << (i - 32) : 0);

type Place = { r: number; c: number; lo: number; hi: number };
/** PLACES[shape index] = every spot where that shape fits inside the 8×8 square. */
const PLACES: Place[][] = SHAPES.map((s) => {
  const out: Place[] = [];
  for (let r = 0; r + s.h <= N; r++) {
    for (let c = 0; c + s.w <= N; c++) {
      let lo = 0;
      let hi = 0;
      for (const [dr, dc] of s.cells) {
        const i = (r + dr) * N + c + dc;
        lo |= bitLo(i);
        hi |= bitHi(i);
      }
      out.push({ r, c, lo, hi });
    }
  }
  return out;
});

/** The 16 lines: rows 0..7 then columns 0..7, as lists of cell indexes. */
export const LINES: number[][] = [
  ...Array.from({ length: N }, (_, r) => Array.from({ length: N }, (_, c) => r * N + c)),
  ...Array.from({ length: N }, (_, c) => Array.from({ length: N }, (_, r) => r * N + c)),
];

function maskOf(test: (i: number) => boolean): Bits {
  let lo = 0;
  let hi = 0;
  for (let i = 0; i < CELLS; i++) {
    if (test(i)) {
      lo |= bitLo(i);
      hi |= bitHi(i);
    }
  }
  return { lo, hi };
}

/** Line masks for a hoop with holes: holes are not part of any line. Lines that are all holes are dropped. */
function lineMasks(cells: readonly number[]): Bits[] {
  return LINES.map((line) => maskOf((i) => line.includes(i) && cells[i] !== -1)).filter((m) => m.lo !== 0 || m.hi !== 0);
}

// ---------- plain-array game rules (used by the screens) ----------
export function canPlace(cells: readonly number[], shapeId: string, r: number, c: number) {
  const s = SHAPE[shapeId];
  if (!s || r < 0 || c < 0 || r + s.h > N || c + s.w > N) return false;
  if (shapeId === SCISSORS) return cells[r * N + c] !== -1; // scissors go on any square of the hoop
  return s.cells.every(([dr, dc]) => cells[(r + dr) * N + c + dc] === 0);
}

export function fitsAnywhere(cells: readonly number[], shapeId: string) {
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (canPlace(cells, shapeId, r, c)) return true;
  return false;
}

export type PlaceResult = {
  cells: number[];
  gems: boolean[];
  /** Line numbers (0-7 rows, 8-15 columns) that were stitched away. */
  lines: number[];
  /** Cells that were cleared, with the fabric they had (for the animation). */
  cleared: { i: number; fabric: number; gem: boolean }[];
  placed: number[];
  pins: boolean[];
  /** Pinned patches whose pin came out this move (they stay). */
  unpinned: number[];
};

/** Put a piece down and clear full lines. The caller must check canPlace first. */
export function placePiece(cells: readonly number[], gems: readonly boolean[], shapeId: string, r: number, c: number, fabric: number, pins: readonly boolean[] = []): PlaceResult {
  const s = SHAPE[shapeId];
  const next = cells.slice();
  const scissors = shapeId === SCISSORS;
  const placed = scissors ? [] : s.cells.map(([dr, dc]) => (r + dr) * N + c + dc);
  for (const i of placed) next[i] = fabric;
  const lines: number[] = [];
  if (scissors) lines.push(r, N + c); // snip the row and the column
  else
    LINES.forEach((line, li) => {
      const real = line.filter((i) => next[i] !== -1);
      if (real.length > 0 && real.every((i) => next[i] > 0)) lines.push(li);
    });
  const hit = new Set<number>();
  for (const li of lines) for (const i of LINES[li]) if (next[i] > 0) hit.add(i);
  const nextGems = gems.slice();
  const nextPins = Array.from({ length: CELLS }, (_, i) => !!pins[i]);
  const unpinned = [...hit].filter((i) => nextPins[i]);
  const gone = [...hit].filter((i) => !nextPins[i]);
  const cleared = gone.map((i) => ({ i, fabric: next[i], gem: gems[i] }));
  for (const i of gone) {
    next[i] = 0;
    nextGems[i] = false;
  }
  for (const i of unpinned) nextPins[i] = false; // the pin comes out, the patch stays
  return { cells: next, gems: nextGems, lines, cleared, placed, pins: nextPins, unpinned };
}

export const isEmptyBoard = (cells: readonly number[]) => cells.every((v) => v <= 0);
export const gemsLeft = (gems: readonly boolean[]) => gems.filter(Boolean).length;

// ---------- solver (bit masks, fast) ----------
export type Goal = 'gems' | 'clear';
export type Move = { piece: number; r: number; c: number };

type SolveState = { flo: number; fhi: number; glo: number; ghi: number; plo: number; phi: number };

/**
 * Searches for a way to reach the goal with the remaining pieces (any order).
 * Dead ends are remembered so the same board is never searched twice.
 * Returns the moves, or null. Throws 'budget' if it would take too long.
 */
class Solver {
  nodes = 0;
  private dead = new Set<string>();
  private lines: Bits[];
  private vlo: number;
  private vhi: number;
  private shapes: number[];
  private goal: Goal;
  budget: number;
  /** Row + column masks for each square (what the scissors snip there), holes left out. */
  private snips: Bits[];
  /** Ordered tray: only the first unused piece may be placed. */
  ordered = false;
  constructor(cells: readonly number[], shapes: number[], goal: Goal, budget = 400000) {
    this.shapes = shapes;
    this.goal = goal;
    this.budget = budget;
    this.lines = lineMasks(cells);
    const v = maskOf((i) => cells[i] === -1);
    this.vlo = v.lo;
    this.vhi = v.hi;
    this.snips = Array.from({ length: CELLS }, (_, i) => maskOf((j) => cells[j] !== -1 && (Math.floor(j / N) === Math.floor(i / N) || j % N === i % N)));
  }

  /** Clear the squares in a mask: pinned patches lose their pin and stay, the rest go (with their buttons). */
  private cut(s: SolveState, flo: number, fhi: number, clo: number, chi: number): SolveState {
    const glo = clo & ~s.plo;
    const ghi = chi & ~s.phi;
    return { flo: flo & ~glo, fhi: fhi & ~ghi, glo: s.glo & ~glo, ghi: s.ghi & ~ghi, plo: s.plo & ~clo, phi: s.phi & ~chi };
  }

  done(s: SolveState) {
    return this.goal === 'gems' ? s.glo === 0 && s.ghi === 0 : s.flo === 0 && s.fhi === 0;
  }

  /** Every legal move from a state, with the state after it. */
  *moves(s: SolveState, rem: number): Generator<[Move, SolveState, number]> {
    const seen = new Set<number>();
    for (let k = 0; k < this.shapes.length; k++) {
      if (!(rem & (1 << k))) continue;
      if (this.ordered && rem & ((1 << k) - 1)) break; // an earlier piece is still waiting
      const sh = this.shapes[k];
      if (seen.has(sh)) continue; // two equal pieces: trying one is enough
      seen.add(sh);
      if (sh === SCISSORS_INDEX) {
        // scissors: one try per row and column pair that still has a patch to snip
        for (let i = 0; i < CELLS; i++) {
          const m = this.snips[i];
          const hole = i < 32 ? (this.vlo >>> i) & 1 : (this.vhi >>> (i - 32)) & 1;
          if (hole) continue;
          if (!(m.lo & s.flo) && !(m.hi & s.fhi)) continue;
          // for buttons, a snip only helps if it takes a button or pulls a pin
          if (this.goal === 'gems' && !(m.lo & (s.glo | s.plo)) && !(m.hi & (s.ghi | s.phi))) continue;
          yield [{ piece: k, r: Math.floor(i / N), c: i % N }, this.cut(s, s.flo, s.fhi, m.lo, m.hi), rem & ~(1 << k)];
        }
        continue;
      }
      for (const p of PLACES[sh]) {
        if (p.lo & (s.flo | this.vlo) || p.hi & (s.fhi | this.vhi)) continue;
        let flo = s.flo | p.lo;
        let fhi = s.fhi | p.hi;
        let clo = 0;
        let chi = 0;
        for (const m of this.lines) {
          if ((flo & m.lo) === m.lo && (fhi & m.hi) === m.hi) {
            clo |= m.lo;
            chi |= m.hi;
          }
        }
        yield [{ piece: k, r: p.r, c: p.c }, this.cut(s, flo, fhi, clo, chi), rem & ~(1 << k)];
      }
    }
  }

  solve(s: SolveState, rem: number): Move[] | null {
    if (this.done(s)) return [];
    if (rem === 0) return null;
    const key = this.goal === 'gems' ? `${s.flo},${s.fhi},${s.glo},${s.ghi},${s.plo},${s.phi},${rem}` : `${s.flo},${s.fhi},${s.plo},${s.phi},${rem}`;
    if (this.dead.has(key)) return null;
    if (++this.nodes > this.budget) throw new Error('budget');
    for (const [m, next, nrem] of this.moves(s, rem)) {
      const rest = this.solve(next, nrem);
      if (rest) return [m, ...rest];
    }
    this.dead.add(key);
    return null;
  }
}

function stateOf(cells: readonly number[], gems: readonly boolean[], pins: readonly boolean[] = []): SolveState {
  const f = maskOf((i) => cells[i] > 0);
  const g = maskOf((i) => !!gems[i]);
  const p = maskOf((i) => !!pins[i] && cells[i] > 0);
  return { flo: f.lo, fhi: f.hi, glo: g.lo, ghi: g.hi, plo: p.lo, phi: p.hi };
}

/**
 * Finds a way to finish from the current board. `pieces` = shape ids still in the tray
 * (null = already used). Returns moves that use tray indexes, or null if it can't be done.
 */
export function solveFrom(cells: readonly number[], gems: readonly boolean[], pieces: (string | null)[], goal: Goal, budget = 400000, pins: readonly boolean[] = [], ordered = false): Move[] | null {
  const live = pieces.map((p, i) => ({ p, i })).filter((x) => x.p !== null) as { p: string; i: number }[];
  const solver = new Solver(cells, live.map((x) => SHAPE_INDEX[x.p]), goal, budget);
  solver.ordered = ordered;
  try {
    const path = solver.solve(stateOf(cells, gems, pins), (1 << live.length) - 1);
    return path ? path.map((m) => ({ ...m, piece: live[m.piece].i })) : null;
  } catch {
    return null;
  }
}

/**
 * How tricky a level is: of all first moves, how many still lead to a win.
 * `bits` = log2(all / good): 0 means any move works, 3 means only 1 in 8 first moves is right.
 */
function measure(cells: readonly number[], gems: readonly boolean[], shapes: number[], goal: Goal, pins: readonly boolean[] = [], ordered = false, perMove = 0) {
  const solver = new Solver(cells, shapes, goal, 150000);
  solver.ordered = ordered;
  const start = stateOf(cells, gems, pins);
  const all = (1 << shapes.length) - 1;
  let total = 0;
  let good = 0;
  for (const [, next, rem] of solver.moves(start, all)) {
    total++;
    if (!perMove) {
      if (solver.solve(next, rem)) good++;
      continue;
    }
    // twist levels: each first move gets its own small search; one that runs out counts as "might work"
    solver.nodes = 0;
    solver.budget = perMove;
    try {
      if (solver.solve(next, rem)) good++;
    } catch {
      good++;
    }
  }
  return { total, good, bits: good > 0 ? Math.log2(total / good) : 99, nodes: solver.nodes };
}

// ---------- levels ----------
export type Twist = 'buttons' | 'clear' | 'holes' | 'spare' | 'timed' | 'scissors' | 'pins' | 'ordered' | 'boss' | 'big';

export type Level = {
  id: string;
  num: number;
  cells: number[];
  gems: boolean[];
  goal: Goal;
  pieces: string[];
  fabrics: number[];
  /** One known answer (tray indexes), used by tests. Hints solve from the live board. */
  answer: Move[];
  /** Pieces the answer uses; fewer than pieces.length when there is a spare. */
  par: number;
  hard: boolean;
  /** Seconds, or 0 when the level has no clock. */
  seconds: number;
  /** How tricky the start is (see measure). */
  bits: number;
  /** A new idea introduced on this level, shown once. */
  news: Twist | null;
  /** Pinned patches: they survive their first clear. */
  pins: boolean[];
  /** Pieces must be used left to right. */
  ordered: boolean;
  /** Every 10th level: a grand quilt with everything at once. */
  boss: boolean;
};

export type Spec = {
  k: number;
  lines: number;
  spare: number;
  goal: Goal;
  noise: number;
  holes: number;
  hard: boolean;
  tries: number;
  minBits: number;
  /** Add a pair of scissors (and extra patches only they can reach). */
  scissors?: boolean;
  /** How many pinned patches to try for. */
  pins?: number;
  /** Pieces come in a fixed order. */
  ordered?: boolean;
  /** Use the big, chunky pieces. */
  big?: boolean;
  boss?: boolean;
};

const SMALL = ['o1', 'i2', 'j2', 'v1', 'v2', 'v3', 'v4', 'i3', 'j3'];
const MID = ['i3', 'j3', 'o4', 'l1', 'l2', 'l3', 'l4', 'l5', 'l6', 'l7', 'l8', 't1', 't2', 't3', 't4', 's1', 's2', 's3', 's4', 'i4', 'j4'];
const BIG = ['i4', 'j4', 'i5', 'j5', 'c1', 'c2', 'c3', 'c4', 'r6', 'k6', 'o9', 'l5', 'l6', 'l7', 'l8'];

/** Hoop shapes with holes (cells that are not part of the board). */
const HOLE_PATTERNS: number[][] = [
  [0, 7, 56, 63], // round-ish corners
  [27, 28, 35, 36], // a hole in the middle
  [0, 1, 8, 6, 7, 15, 48, 56, 57, 55, 62, 63], // octagon
  [3, 4, 59, 60], // pinched top and bottom
  [24, 32, 31, 39], // pinched sides
  [0, 7, 27, 28, 35, 36, 56, 63], // corners and middle
];

export const isHard = (num: number) => num > 5 && num % 5 === 0;
export const isBoss = (num: number) => num % 10 === 0;
export const isTimed = (num: number) => num === 8 || num === 17 || (num >= 21 && num % 7 === 1 && !isHard(num));

/** Mixes the level number into a stable pseudo-random value 0..4095 (same on every phone). */
const mixOf = (n: number) => (Math.imul(n ^ 0x5bd1e995, 0x27d4eb2d) >>> 0) % 4096;

type Extra = Partial<Pick<Spec, 'goal' | 'spare' | 'holes' | 'scissors' | 'pins' | 'ordered' | 'big'>>;
/** Levels 3-19: something new on every level, then the new ideas start mixing. */
const EARLY: Record<number, Extra> = {
  3: { goal: 'clear' },
  4: { spare: 1 },
  5: { scissors: true },
  6: { holes: 0 },
  7: { pins: 1 },
  9: { ordered: true },
  11: { pins: 2 },
  12: { goal: 'clear', holes: 3 },
  13: { ordered: true, spare: 1 },
  14: { scissors: true, pins: 1 },
  16: { big: true },
  17: { pins: 1 },
  18: { holes: 4, ordered: true },
  19: { goal: 'clear', ordered: true, big: true },
};

/** After level 20, every normal level picks one or two of the newer twists. */
function laterExtras(num: number): Extra {
  if (num <= 20 || isBoss(num)) return {}; // bosses get their own recipe below
  const m = mixOf(num);
  // Hard levels: scissors and pins together, on top of the extra piece
  if (isHard(num)) return { scissors: true, pins: 1 + (m % 2) };
  const pool: Extra[] = [{ scissors: true }, { pins: 1 }, { ordered: true }, { big: true }, { pins: 2 }, { scissors: true, pins: 1 }];
  const a = pool[m % pool.length];
  if (num < 60 || m % 3 !== 0) return a;
  return { ...pool[(m >> 4) % pool.length], ...a };
}

/** Every level's recipe. Difficulty rises with the number. */
export function specOf(num: number): Spec {
  const hard = isHard(num);
  if (num === 1) return { k: 1, lines: 1, spare: 0, goal: 'gems', noise: 0, holes: -1, hard, tries: 1, minBits: 0 };
  if (num === 2) return { k: 2, lines: 2, spare: 0, goal: 'gems', noise: 0.1, holes: -1, hard, tries: 2, minBits: 0 };
  let k = num <= 10 ? 2 : num <= 40 ? 3 : num <= 120 ? 4 : 5;
  if (num > 10 && num <= 40 && num % 2 === 0) k = 3;
  if (num > 300) k = num > 450 ? 6 : 5;
  if (hard) k = Math.min(6, k + 1);
  // decoy pieces you don't need: one from level 40, two from 301 (one when a normal level already has 6 pieces)
  const spare = num < 40 ? 0 : num > 300 ? (k < 6 || hard ? 2 : 1) : k < 6 ? 1 : 0;
  const lines = Math.min(4, num <= 10 ? 2 : num <= 60 ? 2 + (num % 2) : 3 + (num % 3 === 0 ? 1 : 0));
  const goal: Goal = num >= 25 && num % 4 === 1 ? 'clear' : 'gems';
  const holes = num >= 80 && Math.floor((num - 1) / 20) % 2 === 1 ? Math.floor((num - 1) / 40) % HOLE_PATTERNS.length : -1;
  const noise = Math.min(0.45, 0.2 + num / 1200);
  const minBits = num <= 5 ? 0 : num <= 20 ? 0.5 : num <= 60 ? 1 : num <= 150 ? 1.5 : num <= 300 ? 2 : 2.5;
  const spec: Spec = { k, lines, spare, goal, noise, holes, hard, tries: hard ? 14 : 7, minBits: hard ? minBits + 1 : minBits };
  Object.assign(spec, EARLY[num] ?? laterExtras(num));
  if (isBoss(num)) {
    // the grand quilt: more pieces, more lines, scissors and pins together
    Object.assign(spec, { k: Math.min(6, k + 1), lines: Math.min(4, lines + 1), scissors: true, pins: num >= 30 ? 2 : 1, boss: true, tries: 3 });
    if (num >= 40 && Math.floor(num / 10) % 2 === 0) spec.holes = Math.floor(num / 20) % HOLE_PATTERNS.length;
  }
  // clear-the-hoop levels with scissors or pins take far too long to check (and to hint), so they get a fixed order instead
  // (Hard levels keep their scissors and pins and collect buttons instead)
  if (spec.goal === 'clear' && (spec.scissors || spec.pins)) {
    if (hard && num > 20) spec.goal = 'gems';
    else Object.assign(spec, { scissors: false, pins: 0, ordered: true });
  }
  // a fixed-order tray can't skip a decoy, so ordered levels get no spare
  if (spec.ordered) spec.spare = 0;
  // scissors count as a piece: keep the tray at 7 or fewer
  if (spec.scissors && spec.k + spec.spare >= 7) spec.spare = Math.max(0, 6 - spec.k);
  return spec;
}

/** One try at building a level from a known answer. Returns null if the try didn't work out. */
function attempt(spec: Spec, rnd: Rng): Omit<Level, 'id' | 'num' | 'hard' | 'seconds' | 'news' | 'boss'> | null {
  const cells: number[] = Array(CELLS).fill(0);
  if (spec.holes >= 0) for (const i of HOLE_PATTERNS[spec.holes]) cells[i] = -1;
  // 1. pick the lines the answer will stitch away
  const lineIds = shuffle(
    LINES.map((_, i) => i),
    rnd,
  ).slice(0, spec.lines);
  const target = new Set<number>();
  for (const li of lineIds) for (const i of LINES[li]) if (cells[i] !== -1) target.add(i);
  // 2. cut piece-shaped gaps out of those lines
  const pool = spec.big ? [...BIG, ...BIG, 'o4', 'i4', 'j4'] : spec.k <= 2 ? [...SMALL, 'i3', 'i4', 'j4'] : spec.k <= 4 ? [...SMALL, ...MID, ...MID] : [...MID, ...BIG];
  const taken = new Set<number>();
  const pieces: string[] = [];
  for (let n = 0; n < spec.k; n++) {
    let best: { id: string; spot: number[] } | null = null;
    for (let t = 0; t < 60 && !best; t++) {
      const id = pickOne(pool, rnd);
      const s = SHAPE[id];
      const r = Math.floor(rnd() * (N - s.h + 1));
      const c = Math.floor(rnd() * (N - s.w + 1));
      const spot = s.cells.map(([dr, dc]) => (r + dr) * N + c + dc);
      if (spot.some((i) => cells[i] === -1 || taken.has(i))) continue;
      const inTarget = spot.filter((i) => target.has(i)).length;
      if (inTarget === 0) continue;
      if (spec.goal === 'clear' && inTarget < spot.length) continue;
      best = { id, spot };
    }
    if (!best) return null;
    pieces.push(best.id);
    for (const i of best.spot) taken.add(i);
  }
  // every chosen line needs at least one gap, or it would already be full
  for (const li of lineIds) if (!LINES[li].some((i) => taken.has(i))) return null;
  // 3. fill the board: the lines (minus gaps), plus loose patches for the button goal
  for (const i of target) if (!taken.has(i)) cells[i] = 1 + Math.floor(rnd() * FABRICS);
  if (spec.goal === 'gems') {
    for (let i = 0; i < CELLS; i++) {
      if (cells[i] === 0 && !taken.has(i) && !target.has(i) && rnd() < spec.noise) cells[i] = 1 + Math.floor(rnd() * FABRICS);
    }
  }
  // no line may start full
  for (const line of LINES) {
    const real = line.filter((i) => cells[i] !== -1);
    if (real.length && real.every((i) => cells[i] > 0)) {
      const free = real.filter((i) => !target.has(i));
      if (!free.length) return null;
      cells[pickOne(free, rnd)] = 0;
    }
  }
  // 4. buttons: one on each chosen line, away from the other chosen lines where possible
  const gems: boolean[] = Array(CELLS).fill(false);
  if (spec.goal === 'gems') {
    for (const li of lineIds) {
      const onLine = LINES[li].filter((i) => cells[i] > 0);
      const alone = onLine.filter((i) => lineIds.filter((o) => LINES[o].includes(i)).length === 1);
      const from = alone.length ? alone : onLine;
      if (!from.length) return null;
      gems[pickOne(from, rnd)] = true;
    }
  }
  // 4b. scissors: a cross of extra patches that only a snip can reach
  if (spec.scissors) {
    const onLine = new Set<number>();
    for (const li of lineIds) for (const i of LINES[li]) onLine.add(i);
    let ok = false;
    for (let t = 0; t < 20 && !ok; t++) {
      const x = Math.floor(rnd() * CELLS);
      const r = Math.floor(x / N);
      const c = x % N;
      if (cells[x] === -1 || lineIds.includes(r) || lineIds.includes(N + c)) continue;
      const cross = [...LINES[r], ...LINES[N + c]].filter((i) => cells[i] === 0 && !taken.has(i) && !onLine.has(i));
      if (cross.length < 3) continue;
      const add = shuffle(cross, rnd).slice(0, 2 + Math.floor(rnd() * Math.min(3, cross.length - 1)));
      for (const i of add) cells[i] = 1 + Math.floor(rnd() * FABRICS);
      if (LINES.some((line) => line.filter((i) => cells[i] !== -1).every((i) => cells[i] > 0))) {
        for (const i of add) cells[i] = 0;
        continue;
      }
      if (spec.goal === 'gems') gems[pickOne(add, rnd)] = true;
      ok = true;
    }
    if (!ok) return null;
    pieces.push(SCISSORS);
  }
  // 5. a spare piece that isn't needed (it may tempt you)
  for (let n = 0; n < spec.spare; n++) pieces.push(pickOne(spec.k <= 3 ? [...SMALL, ...MID] : MID, rnd));
  const order = shuffle(
    pieces.map((_, i) => i),
    rnd,
  );
  const tray = order.map((i) => pieces[i]);
  const ordered = !!spec.ordered;
  // 6. prove it: the solver must find a way, and it must not be over before it starts
  if (spec.goal === 'gems' ? !gems.some(Boolean) : isEmptyBoard(cells)) return null;
  let answer = solveFrom(cells, gems, tray, spec.goal, spec.scissors || spec.pins ? 40000 : 150000, [], ordered);
  if (!answer) return null;
  // 6b. pins: try patches on the stitched lines (buttons and crossings first) and keep the ones that still solve
  const pins: boolean[] = Array(CELLS).fill(false);
  if (spec.pins) {
    const lineCount = (i: number) => lineIds.filter((li) => LINES[li].includes(i)).length;
    const cand = shuffle(
      cells.flatMap((v, i) => (v > 0 && lineCount(i) > 0 ? [i] : [])),
      rnd,
    ).sort((a, b) => Number(gems[b]) * 2 + lineCount(b) - (Number(gems[a]) * 2 + lineCount(a)));
    let placed = 0;
    for (const i of cand.slice(0, spec.hard ? 8 : 5)) {
      if (placed >= spec.pins) break;
      pins[i] = true;
      const a = solveFrom(cells, gems, tray, spec.goal, spec.hard ? 60000 : 20000, pins, ordered);
      if (a) {
        answer = a;
        placed++;
      } else pins[i] = false;
    }
    if (!placed) return null;
  }
  let m: ReturnType<typeof measure>;
  try {
    m = measure(cells, gems, tray.map((p) => SHAPE_INDEX[p]), spec.goal, pins, ordered, spec.scissors || spec.pins ? 2500 : 0);
  } catch {
    return null; // too slow to check fully: build another one
  }
  const fabrics = tray.map(() => 1 + Math.floor(rnd() * FABRICS));
  return { cells, gems, goal: spec.goal, pieces: tray, fabrics, answer, par: answer.length, bits: m.bits, pins, ordered };
}

function newsOf(num: number): Twist | null {
  if (num === 1) return 'buttons';
  if (num === firstOf((n) => !!specOf(n).scissors)) return 'scissors';
  if (num === firstOf((n) => !!specOf(n).pins)) return 'pins';
  if (num === firstOf((n) => !!specOf(n).ordered)) return 'ordered';
  if (num === firstOf(isBoss)) return 'boss';
  if (num === firstOf((n) => !!specOf(n).big)) return 'big';
  if (num === firstOf(isTimed)) return 'timed';
  if (num === firstOf((n) => specOf(n).goal === 'clear')) return 'clear';
  if (num === firstOf((n) => specOf(n).spare > 0)) return 'spare';
  if (num === firstOf((n) => specOf(n).holes >= 0)) return 'holes';
  return null;
}
const firsts = new Map<string, number>();
function firstOf(test: (n: number) => boolean) {
  const key = test.toString();
  if (!firsts.has(key)) {
    let n = 1;
    while (n <= LEVELS && !test(n)) n++;
    firsts.set(key, n);
  }
  return firsts.get(key)!;
}

/** Seconds for a timed level: about 1.4 × moves × 2.6 s, plus 20 s to read, rounded up to 5. */
export function timeFor(par: number) {
  return Math.ceil((1.4 * par * 2.6 + 20) / 5) * 5;
}

const cache = new Map<string, Level>();

type Built = NonNullable<ReturnType<typeof attempt>>;

/** Try a recipe many times and keep the trickiest level found. */
function tryBuild(spec: Spec, rnd: Rng): Built | null {
  let best: Built | null = null;
  let found = 0;
  // twist levels search much harder per try, so they get fewer tries before the recipe is relaxed
  const maxTries = spec.scissors || spec.pins ? 80 : 300;
  for (let t = 0; t < maxTries && found < spec.tries; t++) {
    const a = attempt(spec, rnd);
    if (!a) continue;
    found++;
    if (!best || a.bits > best.bits) best = a;
    if (best.bits >= spec.minBits + 2) break;
  }
  return best;
}

/**
 * Builds level `num` from its recipe. Slow (it searches), so the 600 levels are built once by
 * scripts/make-levels.mjs and stored in levels.ts; the phone only unpacks them.
 * If a recipe is too tight, it is relaxed step by step (no holes, then one line fewer, then buttons).
 */
export function generateLevel(num: number): Level {
  const base = specOf(num);
  const rnd = makeRng(1000003 * num + 17);
  // relax step by step, keeping the level's twist (scissors, pins, order) as long as possible
  const relaxed: Spec[] = [
    base,
    { ...base, pins: base.pins ? 1 : 0, spare: 0 },
    { ...base, holes: -1, pins: base.pins ? 1 : 0, goal: base.pins ? 'gems' : base.goal },
    { ...base, holes: -1, lines: Math.max(1, base.lines - 1), goal: 'gems', pins: base.pins ? 1 : 0 },
    { ...base, holes: -1, goal: 'gems', pins: 0 },
    { ...specOf(4), holes: -1 },
  ];
  for (const spec of relaxed) {
    const best = tryBuild(spec, rnd);
    if (best) return finish(best, num);
  }
  throw new Error('level ' + num + ' could not be built');
}

function finish(b: Built, num: number): Level {
  return { ...b, id: `L${num}`, num, hard: isHard(num), boss: isBoss(num), seconds: isTimed(num) ? timeFor(b.par) : 0, news: newsOf(num) };
}

// ---------- packed levels (one short string per level, made by scripts/make-levels.mjs) ----------
const CELL_CH = '#012345678'; // '#' = hole, '0' = empty, '1'..'8' = fabric

/** cells | buttons | goal | pieces | fabrics | answer | bits | pins | o (ordered) */
export function packLevel(l: Level): string {
  return [
    l.cells.map((v) => CELL_CH[v + 1]).join(''),
    l.gems.flatMap((g, i) => (g ? [i] : [])).join(','),
    l.goal === 'gems' ? 'g' : 'c',
    l.pieces.join(','),
    l.fabrics.join(''),
    l.answer.map((m) => `${m.piece}.${m.r}.${m.c}`).join(','),
    l.bits >= 99 ? '99' : l.bits.toFixed(2),
    l.pins.flatMap((g, i) => (g ? [i] : [])).join(','),
    l.ordered ? 'o' : '',
  ].join('|');
}

export function unpackLevel(s: string, num: number): Level {
  const [c, g, goal, p, f, a, bits, pn = '', o = ''] = s.split('|');
  const gems: boolean[] = Array(CELLS).fill(false);
  for (const i of g ? g.split(',') : []) gems[Number(i)] = true;
  const pins: boolean[] = Array(CELLS).fill(false);
  for (const i of pn ? pn.split(',') : []) pins[Number(i)] = true;
  const answer = a.split(',').map((m) => {
    const [piece, r, col] = m.split('.').map(Number);
    return { piece, r, c: col };
  });
  return finish(
    { cells: [...c].map((ch) => CELL_CH.indexOf(ch) - 1), gems, goal: goal === 'g' ? 'gems' : 'clear', pieces: p.split(','), fabrics: [...f].map(Number), answer, par: answer.length, bits: Number(bits), pins, ordered: o === 'o' },
    num,
  );
}

let table: readonly string[] = [];
/** Give the engine the stored levels (done once by the app; tests may skip it and generate). */
export function setLevelTable(t: readonly string[]) {
  table = t;
  cache.clear();
}

export function levelFor(num: number): Level {
  const n = Math.max(1, Math.min(LEVELS, Math.floor(num) || 1));
  const id = `L${n}`;
  let l = cache.get(id);
  if (!l) {
    l = table[n - 1] ? unpackLevel(table[n - 1], n) : generateLevel(n);
    cache.set(id, l);
  }
  return l;
}

export function clearCache() {
  cache.clear();
}

/** Stars: 3 with no hints and at most 2 undos, 2 with one hint or up to 6 undos, else 1. */
export function starsFor(hints: number, undos: number) {
  if (hints === 0 && undos <= 2) return 3;
  if (hints <= 1 && undos <= 6) return 2;
  return 1;
}

// ---------- endless and daily ----------
export type Tray = (string | null)[];

export type Endless = {
  cells: number[];
  tray: Tray;
  fabrics: number[];
  score: number;
  /** Clears in a row; a placement without a clear lowers it by one. */
  combo: number;
  /** Placements since the last clear (combo ends after 3). */
  dry: number;
  lines: number;
  placed: number;
  rescueUsed: boolean;
  seed: number;
  /** Random state, so a saved game continues with the same pieces. */
  rng: number;
  daily: string | null;
  over: boolean;
};

/** Pieces get bigger and more awkward as the score climbs. */
function endlessPool(score: number): string[] {
  if (score < 150) return [...SMALL, ...SMALL, ...MID, 'o4', 'o4', 'i4', 'j4'];
  if (score < 600) return [...SMALL, ...MID, ...MID, ...BIG];
  if (score < 1500) return [...SMALL, ...MID, ...BIG, ...BIG];
  return [...MID, ...BIG, ...BIG, 'o9', 'o9'];
}

/** Can all of these pieces be placed one after another, in some order? */
function allFit(cells: readonly number[], tray: string[]) {
  const shapes = tray.map((p) => SHAPE_INDEX[p]);
  const solver = new Solver(cells, shapes, 'clear', 3000);
  const go = (s: SolveState, rem: number): boolean => {
    if (rem === 0) return true;
    if (++solver.nodes > 3000) return false;
    for (const [, next, nrem] of solver.moves(s, rem)) if (go(next, nrem)) return true;
    return false;
  };
  return go(stateOf(cells, []), (1 << shapes.length) - 1);
}

function dealTray(cells: readonly number[], score: number, rnd: Rng, fair: boolean): { tray: string[]; fabrics: number[] } {
  const pool = endlessPool(score);
  let tray: string[] = [];
  for (let t = 0; t < (fair ? 14 : 1); t++) {
    tray = [pickOne(pool, rnd), pickOne(pool, rnd), pickOne(pool, rnd)];
    if (!fair || allFit(cells, tray)) break;
  }
  return { tray, fabrics: tray.map(() => 1 + Math.floor(rnd() * FABRICS)) };
}

function rngFrom(state: number) {
  return makeRng(state);
}

/** A daily board starts with a few patches already in the hoop. */
function dailyStart(rnd: Rng) {
  const cells: number[] = Array(CELLS).fill(0);
  for (let i = 0; i < CELLS; i++) if (rnd() < 0.22) cells[i] = 1 + Math.floor(rnd() * FABRICS);
  for (const line of LINES) if (line.every((i) => cells[i] > 0)) cells[line[3]] = 0;
  return cells;
}

export function newEndless(seed: number, daily: string | null = null): Endless {
  const rnd = rngFrom(seed);
  const cells = daily ? dailyStart(rnd) : Array(CELLS).fill(0);
  // Daily games deal the same pieces to everyone (not adjusted to the board), so scores compare fairly.
  const t = dealTray(cells, 0, rnd, !daily);
  return { cells, tray: t.tray, fabrics: t.fabrics, score: 0, combo: 0, dry: 0, lines: 0, placed: 0, rescueUsed: false, seed, rng: rnd.state(), daily, over: !t.tray.some((p) => fitsAnywhere(cells, p)) };
}

/** Points for clearing n lines at once with a given combo. */
export function clearPoints(n: number, combo: number) {
  if (n === 0) return 0;
  const base = [0, 10, 30, 60, 100, 150, 210, 280][Math.min(n, 7)];
  return base * Math.min(8, 1 + combo);
}
export const ALL_CLEAR_BONUS = 300;

export type EndlessStep = { game: Endless; result: PlaceResult; points: number; allClear: boolean };

/** Place tray piece k at (r, c). Returns null if it doesn't fit. */
export function endlessPlace(g: Endless, k: number, r: number, c: number): EndlessStep | null {
  const id = g.tray[k];
  if (g.over || !id || !canPlace(g.cells, id, r, c)) return null;
  const result = placePiece(g.cells, Array(CELLS).fill(false), id, r, c, g.fabrics[k]);
  const n = result.lines.length;
  const combo = n > 0 ? (g.dry <= 3 ? g.combo + 1 : 1) : g.combo;
  const dry = n > 0 ? 0 : g.dry + 1;
  const allClear = n > 0 && isEmptyBoard(result.cells);
  const points = SHAPE[id].size + clearPoints(n, combo - 1) + (allClear ? ALL_CLEAR_BONUS : 0);
  let tray = g.tray.slice();
  tray[k] = null;
  let fabrics = g.fabrics;
  let rng = g.rng;
  const score = g.score + points;
  if (tray.every((p) => p === null)) {
    const rnd = rngFrom(g.rng);
    const t = dealTray(result.cells, score, rnd, !g.daily);
    tray = t.tray;
    fabrics = t.fabrics;
    rng = rnd.state();
  }
  const over = !tray.some((p) => p !== null && fitsAnywhere(result.cells, p));
  return {
    game: { ...g, cells: result.cells, tray, fabrics, rng, score, combo: dry > 3 ? 0 : combo, dry, lines: g.lines + n, placed: g.placed + 1, over },
    result,
    points,
    allClear,
  };
}

/** Once per endless game: swap the tray for three small pieces that fit. */
export function rescue(g: Endless): Endless | null {
  if (g.rescueUsed || g.daily) return null;
  const rnd = rngFrom(g.rng);
  for (let t = 0; t < 40; t++) {
    const tray = [pickOne(SMALL, rnd), pickOne(SMALL, rnd), pickOne(['o1', 'i2', 'j2'], rnd)];
    if (allFit(g.cells, tray)) return { ...g, tray, fabrics: tray.map(() => 1 + Math.floor(rnd() * FABRICS)), rng: rnd.state(), rescueUsed: true, over: false };
  }
  const tray = ['o1', 'o1', 'o1'];
  return { ...g, tray, fabrics: [1, 2, 3], rng: rnd.state(), rescueUsed: true, over: !fitsAnywhere(g.cells, 'o1') };
}

/** Basic sanity check for a saved endless game (old or broken saves are dropped). */
export function validEndless(g: unknown): g is Endless {
  const e = g as Endless;
  return (
    !!e &&
    Array.isArray(e.cells) &&
    e.cells.length === CELLS &&
    e.cells.every((v) => Number.isInteger(v) && v >= 0 && v <= FABRICS) &&
    Array.isArray(e.tray) &&
    e.tray.length === 3 &&
    e.tray.every((p) => p === null || !!SHAPE[p]) &&
    Array.isArray(e.fabrics) &&
    e.fabrics.length === 3 &&
    Number.isFinite(e.score) &&
    Number.isFinite(e.rng)
  );
}
