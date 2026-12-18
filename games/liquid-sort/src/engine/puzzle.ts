/**
 * Sharbat Sort — the rules, with no screens involved.
 *
 * A "glass" holds up to CAPACITY layers of sharbat, listed bottom → top as flavour numbers.
 * Pouring moves the matching top layers of one glass onto another, as many as fit.
 * A pour is allowed when the target glass is empty, or its top layer is the same flavour.
 * The level is solved when every glass is either empty or full of a single flavour.
 *
 * Levels are generated from a seed, so level 57 is the same puzzle on every phone, every time,
 * and every generated level is checked with the solver below, so it can always be solved.
 */

export const CAPACITY = 4;

export type Glass = number[];
export type Board = Glass[];
export type Move = [from: number, to: number];

/* -------------------------------- Rules --------------------------------- */

const top = (g: Glass) => g[g.length - 1];

/** How many layers of the top flavour sit together at the top of a glass. */
export function topRun(g: Glass): number {
  let n = 0;
  for (let i = g.length - 1; i >= 0 && g[i] === top(g); i--) n++;
  return n;
}

/** A glass that is full of one flavour (done — nothing more to do with it). */
export const isComplete = (g: Glass) => g.length === CAPACITY && topRun(g) === CAPACITY;

export function canPour(board: Board, from: number, to: number): boolean {
  if (from === to) return false;
  const src = board[from];
  const dst = board[to];
  if (!src || !dst || src.length === 0 || dst.length >= CAPACITY) return false;
  return dst.length === 0 || top(dst) === top(src);
}

/** Pour from one glass into another. Returns a new board (the old one is unchanged) and how many layers moved. */
export function pour(board: Board, from: number, to: number): { board: Board; amount: number } {
  if (!canPour(board, from, to)) return { board, amount: 0 };
  const amount = Math.min(topRun(board[from]), CAPACITY - board[to].length);
  const next = board.map((g) => g.slice());
  const moved = next[from].splice(next[from].length - amount, amount);
  next[to].push(...moved);
  return { board: next, amount };
}

export const isSolved = (board: Board) => board.every((g) => g.length === 0 || isComplete(g));

/* ------------------------------- Solver --------------------------------- */

/** Same puzzle regardless of glass order — so the solver never explores a position twice. */
const keyOf = (board: Board) => board.map((g) => g.join(',')).sort().join('|');

/**
 * Pours worth trying from this position (skips pointless ones, e.g. a finished glass or a single-flavour glass into an empty one).
 * `rotate` changes which glass is tried first, so the solver can look for different (shorter) solutions.
 */
function usefulMoves(board: Board, rotate = 0): Move[] {
  const moves: Move[] = [];
  for (let k = 0; k < board.length; k++) {
    const from = (k + rotate) % board.length;
    const src = board[from];
    if (src.length === 0 || isComplete(src)) continue;
    const singleFlavour = topRun(src) === src.length;
    let triedEmpty = false;
    for (let to = 0; to < board.length; to++) {
      if (!canPour(board, from, to)) continue;
      if (board[to].length === 0) {
        if (singleFlavour || triedEmpty) continue; // moving it to an empty glass changes nothing / same as another empty
        triedEmpty = true;
      }
      moves.push([from, to]);
    }
  }
  // Try pours onto matching flavours before pours into empty glasses (finds solutions much faster)
  return moves.sort((a, b) => Number(board[a[1]].length === 0) - Number(board[b[1]].length === 0));
}

/**
 * Search for pours that solve the board. Also reports how many positions it had to look at:
 * a board that needs lots of searching (dead ends, backtracking) is a hard board for people too.
 */
export function solveWithStats(board: Board, maxNodes = 40000, rotate = 0): { path: Move[] | null; nodes: number } {
  const seen = new Set<string>();
  const path: Move[] = [];
  let nodes = 0;
  const search = (b: Board): boolean => {
    if (isSolved(b)) return true;
    if (++nodes > maxNodes) return false;
    const key = keyOf(b);
    if (seen.has(key)) return false;
    seen.add(key);
    for (const m of usefulMoves(b, rotate)) {
      path.push(m);
      if (search(pour(b, m[0], m[1]).board)) return true;
      path.pop();
      if (nodes > maxNodes) return false;
    }
    return false;
  };
  return { path: search(board) ? path.slice() : null, nodes };
}

/**
 * Find a sequence of pours that solves the board, or null if none is found within `maxNodes` positions.
 * Used to guarantee every generated level is solvable, and for the "hint" button.
 */
export const solve = (board: Board, maxNodes = 40000) => solveWithStats(board, maxNodes).path;

// How much searching level generation may do per board (keeps every level fast to build, even on budget phones)
const SEARCH_BUDGET = 12000;

/** The shortest solution found by searching in a few different orders (used as the level's "par"). */
export function shortestSolution(board: Board, tries = 4): Move[] | null {
  let best: Move[] | null = null;
  for (let r = 0; r < tries; r++) {
    const { path } = solveWithStats(board, SEARCH_BUDGET, r * 3);
    if (path && (!best || path.length < best.length)) best = path;
  }
  return best;
}

/* ------------------------------ Generator ------------------------------- */

/** Small, fast, repeatable random numbers from a seed (same seed → same numbers on every phone). */
export function randomFrom(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------------------------- Difficulty curve --------------------------- */

// Flavours (= glasses to fill) by level. Gets busy quickly: 6 by level 8, 9 by level 23, all 12 from level 50.
const RAMP: [fromLevel: number, flavours: number][] = [
  [1, 2], [2, 3], [3, 4], [5, 5], [8, 6], [12, 7], [17, 8], [23, 9], [30, 10], [39, 11], [50, 12],
];

export type LevelSpec = { flavours: number; empty: number; hard: boolean; timed: boolean; candidates: number };

/**
 * How a level is built.
 * - Every 5th level from 10 is a HARD level: one extra flavour and the hardest of many candidate boards.
 * - Every 3rd level from 6 (that isn't hard) is TIMED: beat the clock.
 * - Levels 1–2 are the tutorial (easy on purpose); every other level picks the hardest of several boards.
 */
export function levelSpec(level: number): LevelSpec {
  let flavours = 2;
  for (const [from, f] of RAMP) if (level >= from) flavours = f;
  const hard = level >= 10 && level % 5 === 0;
  const timed = !hard && level >= 6 && level % 3 === 0;
  if (hard) flavours = Math.min(12, flavours + 1);
  return { flavours, empty: level <= 1 ? 1 : 2, hard, timed, candidates: level <= 2 ? 1 : hard ? 10 : 5 };
}

/**
 * Seconds allowed on a timed level, sized for an ordinary player (not an expert):
 * - moves: 1.4 × par, because few people find the shortest route
 * - time per move: 2.6 s early on, easing to 2.0 s at high levels (a pour takes ~1.2 s at full speed; the rest is thinking)
 * - plus 20 s to read the board before starting
 * Tight enough to feel the clock, never so tight that a careful player can't make it.
 */
export function timeLimit(par: number, level: number) {
  const perMove = Math.min(2.6, Math.max(2.0, 2.6 - level * 0.004));
  return Math.ceil(par * 1.4 * perMove + 20); // round up: never a fraction of a second too tight
}

/** After each "time's up" on the same level, the next try gets +25% time (up to double), so nobody gets stuck. */
export function extendedLimit(limit: number, timesUp: number) {
  return Math.round(limit * Math.min(2, 1 + 0.25 * timesUp));
}

/** Build a shuffled board; same seed and size → same board. Picks the hardest of `candidates` solvable boards. */
export function generate(seed: number, flavours: number, empty: number, candidates = 1): Board {
  const rand = randomFrom(seed);
  let best: Board | null = null;
  let bestScore = -1;
  let found = 0;
  for (let attempt = 0; attempt < 300 && found < candidates; attempt++) {
    const layers: number[] = [];
    for (let f = 0; f < flavours; f++) for (let i = 0; i < CAPACITY; i++) layers.push(f);
    for (let i = layers.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [layers[i], layers[j]] = [layers[j], layers[i]];
    }
    const board: Board = [];
    for (let f = 0; f < flavours; f++) board.push(layers.slice(f * CAPACITY, (f + 1) * CAPACITY));
    for (let e = 0; e < empty; e++) board.push([]);
    // Too easy: a glass already finished, or a flavour already sitting 3-high
    if (board.some((g) => isComplete(g) || topRun(g) >= 3)) continue;
    const { path, nodes } = solveWithStats(board, SEARCH_BUDGET);
    if (!path) continue; // unsolved within budget: skip it (keeps generation fast on slow phones)
    found++;
    const score = nodes + path.length * 3; // more searching and longer solutions = harder
    if (score > bestScore) {
      best = board;
      bestScore = score;
    }
  }
  if (!best) throw new Error(`Could not generate a solvable board (seed ${seed})`);
  return best;
}

export type LevelInfo = { board: Board; par: number; limit: number | null; hard: boolean; timed: boolean };

// Levels already built this session (so "Next level" opens instantly when it was prepared in advance)
const built = new Map<number, LevelInfo>();

/** Everything about a numbered level: its board, par (target moves), time limit and type. */
export function levelInfo(level: number): LevelInfo {
  let info = built.get(level);
  if (!info) {
    const spec = levelSpec(level);
    const board = generate(level * 7919 + 17, spec.flavours, spec.empty, spec.candidates);
    const par = (shortestSolution(board) ?? []).length;
    info = { board, par, limit: spec.timed ? timeLimit(par, level) : null, hard: spec.hard, timed: spec.timed };
    built.set(level, info);
  }
  return { ...info, board: info.board.map((g) => g.slice()) }; // a copy, so a game can never change the remembered level
}

/** The puzzle board for a numbered level. */
export const levelBoard = (level: number) => levelInfo(level).board;

/** Build a level ahead of time, during a quiet moment (e.g. while the "level complete" card shows). */
export function prepareLevel(level: number) {
  if (!built.has(level)) levelInfo(level);
}

/** Today's daily puzzle: the same for everyone on the same date, no server needed. A tough 9-flavour board. */
export function dailyInfo(dateKey: string): LevelInfo {
  const seed = Number(dateKey.replace(/-/g, '')); // "2026-12-18" → 20261218
  const board = generate(seed, 9, 2, 6);
  return { board, par: (shortestSolution(board) ?? []).length, limit: null, hard: false, timed: false };
}
export const dailyBoard = (dateKey: string) => dailyInfo(dateKey).board;

/* ------------------------------- Stars ---------------------------------- */

/**
 * Stars:
 * ★★★ solved within par moves, with no hint and no extra glass
 * ★★  solved within 1.5 × par (or used a hint)
 * ★   solved (or needed the extra glass)
 */
export function starsFor({ moves, par, usedHint, usedExtra }: { moves: number; par: number; usedHint: boolean; usedExtra: boolean }) {
  if (usedExtra) return 1;
  if (moves <= par && !usedHint) return 3;
  if (moves <= Math.ceil(par * 1.5)) return 2;
  return 1;
}
