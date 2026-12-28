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

/**
 * Extra rules a level can have (all optional):
 * - locks: a locked glass can't be poured into or out of until a glass of `flavour` is finished
 * - frozen: a frozen glass can't be used for the first `moves` moves (the ice melts as you play)
 * - mystery: only the top layer of each glass shows; the ones under it are hidden until uncovered (just hidden, the rules are the same)
 * - moveLimit: the level must be finished within this many moves
 */
export type Rules = { locks: { glass: number; flavour: number }[]; frozen: { glass: number; moves: number }[]; mystery: boolean; moveLimit: number | null };
export const NO_RULES: Rules = { locks: [], frozen: [], mystery: false, moveLimit: null };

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

/** A glass that can't be used right now: still locked, or still frozen. */
export function blocked(board: Board, glass: number, rules: Rules = NO_RULES, moves = 0): boolean {
  for (const l of rules.locks) if (l.glass === glass && !board.some((g) => isComplete(g) && g[0] === l.flavour)) return true;
  for (const f of rules.frozen) if (f.glass === glass && moves < f.moves) return true;
  return false;
}

export function canPour(board: Board, from: number, to: number, rules: Rules = NO_RULES, moves = 0): boolean {
  if (from === to) return false;
  if (blocked(board, from, rules, moves) || blocked(board, to, rules, moves)) return false;
  const src = board[from];
  const dst = board[to];
  if (!src || !dst || src.length === 0 || dst.length >= CAPACITY) return false;
  return dst.length === 0 || top(dst) === top(src);
}

/** Pour from one glass into another. Returns a new board (the old one is unchanged) and how many layers moved. */
export function pour(board: Board, from: number, to: number, rules: Rules = NO_RULES, moves = 0): { board: Board; amount: number } {
  if (!canPour(board, from, to, rules, moves)) return { board, amount: 0 };
  const amount = Math.min(topRun(board[from]), CAPACITY - board[to].length);
  const next = board.map((g) => g.slice());
  const moved = next[from].splice(next[from].length - amount, amount);
  next[to].push(...moved);
  return { board: next, amount };
}

export const isSolved = (board: Board) => board.every((g) => g.length === 0 || isComplete(g));

/* ------------------------------- Solver --------------------------------- */

/** Same puzzle regardless of glass order — so the solver never explores a position twice. */
const keyOf = (board: Board, rules: Rules, moves: number) => board.map((g, i) => (blocked(board, i, rules, moves) ? '#' : '') + g.join(',')).sort().join('|');

/**
 * Pours worth trying from this position (skips pointless ones, e.g. a finished glass or a single-flavour glass into an empty one).
 * `rotate` changes which glass is tried first, so the solver can look for different (shorter) solutions.
 */
function usefulMoves(board: Board, rotate: number, rules: Rules, done: number): Move[] {
  const moves: Move[] = [];
  for (let k = 0; k < board.length; k++) {
    const from = (k + rotate) % board.length;
    const src = board[from];
    if (src.length === 0 || isComplete(src)) continue;
    const singleFlavour = topRun(src) === src.length;
    let triedEmpty = false;
    for (let to = 0; to < board.length; to++) {
      if (!canPour(board, from, to, rules, done)) continue;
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
export function solveWithStats(board: Board, maxNodes = 40000, rotate = 0, rules: Rules = NO_RULES, startMoves = 0): { path: Move[] | null; nodes: number } {
  const seen = new Set<string>();
  const path: Move[] = [];
  let nodes = 0;
  const search = (b: Board): boolean => {
    if (isSolved(b)) return true;
    if (++nodes > maxNodes) return false;
    const moves = startMoves + path.length;
    const key = keyOf(b, rules, moves);
    if (seen.has(key)) return false;
    seen.add(key);
    for (const m of usefulMoves(b, rotate, rules, moves)) {
      path.push(m);
      if (search(pour(b, m[0], m[1], rules, moves).board)) return true;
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
export const solve = (board: Board, maxNodes = 40000, rules: Rules = NO_RULES, moves = 0) => solveWithStats(board, maxNodes, 0, rules, moves).path;

// How much searching level generation may do per board (keeps every level fast to build, even on budget phones)
const SEARCH_BUDGET = 12000;

/** The shortest solution found by searching in a few different orders (used as the level's "par"). */
// Plans the hint has made, by position: following one hint after another keeps to the same plan
// (solving again from scratch each time could send a player back and forth for ever)
const plans = new Map<string, Move[]>();

/**
 * The next good pour from this position, or null when it can't be solved. Used by the Hint button and the tutorial glow.
 * Remembers the rest of the plan for every position along it, so the next hint carries on the same plan.
 */
export function hintFor(board: Board, rules: Rules = NO_RULES, moves = 0, maxNodes = 60000): Move | null {
  const at = (b: Board, m: number) => `${JSON.stringify(b)}@${rules.frozen.some((f) => m < f.moves) ? m : 'x'}`;
  let path = plans.get(at(board, moves));
  if (!path) {
    // the shortest of a few searches, so following hints also fits a move limit
    for (let r = 0; r < 4; r++) {
      const p = solveWithStats(board, maxNodes, r * 3, rules, moves).path;
      if (p && (!path || p.length < path.length)) path = p;
    }
    if (!path) return null;
    if (plans.size > 4000) plans.clear();
    let b = board;
    path.forEach((m, k) => {
      plans.set(at(b, moves + k), path!.slice(k));
      b = pour(b, m[0], m[1], rules, moves + k).board;
    });
  }
  return path[0] ?? null;
}

export function shortestSolution(board: Board, tries = 4, rules: Rules = NO_RULES): Move[] | null {
  let best: Move[] | null = null;
  for (let r = 0; r < tries; r++) {
    const { path } = solveWithStats(board, SEARCH_BUDGET, r * 3, rules);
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

/** A new idea a level brings: shown once on a card before the level starts. */
export type News = 'mystery' | 'lock' | 'frozen' | 'timed' | 'limit' | 'boss' | 'locks2' | 'speed' | 'frozen2';

export type LevelSpec = {
  flavours: number;
  empty: number;
  hard: boolean;
  timed: boolean;
  candidates: number;
  boss: boolean; // a Royal Feast: every 10th level, all the rules at once
  speed: boolean; // a speed round: a small board against a short clock
  mystery: boolean;
  locks: number;
  frozen: number;
  limit: boolean; // a move limit
  news: News | null;
};

// The first levels each bring something new (levels 1–2 teach the game)
const EARLY: Record<number, Partial<LevelSpec>> = {
  3: { mystery: true, news: 'mystery' },
  4: { locks: 1, news: 'lock' },
  5: { frozen: 1, news: 'frozen' },
  6: { news: 'timed' },
  7: { limit: true, news: 'limit' },
  8: { mystery: true, locks: 1 },
  9: { frozen: 1 },
  10: { news: 'boss' },
  11: { mystery: true, frozen: 1 },
  12: { locks: 1 },
  13: { locks: 2, news: 'locks2' },
  14: { limit: true, mystery: true },
  15: { frozen: 2, news: 'frozen2' },
  16: { mystery: true, locks: 1, limit: true },
  17: { news: 'speed' },
};

/** A whole number from a level number, to mix the rules of later levels. */
const mixOf = (n: number) => (Math.imul(n ^ 0x5bd1e995, 0x27d4eb2d) >>> 0) % 1000;

/**
 * How a level is built.
 * - Every 10th level from 10 is a ROYAL FEAST (boss): one extra flavour, mystery layers, a lock and a frozen glass.
 * - Every other 5th level from 15 is a HARD level: one extra flavour and the hardest of many candidate boards.
 * - Every 7th level from 17 (not a boss) is a SPEED ROUND: a small board against a short clock.
 * - Every 3rd level from 6 (not hard or a speed round) is TIMED.
 * - Levels 3–17 each bring something new; after that every level mixes 1–3 rules, more as you go.
 */
export function levelSpec(level: number): LevelSpec {
  let flavours = 2;
  for (const [from, f] of RAMP) if (level >= from) flavours = f;
  const boss = level >= 10 && level % 10 === 0;
  const hard = level >= 10 && level % 5 === 0;
  const speed = !boss && level >= 17 && level % 7 === 3;
  const timed = !hard && (speed || (level >= 6 && level % 3 === 0));
  if (hard) flavours = Math.min(12, flavours + 1);
  if (speed) flavours = Math.min(flavours, 6);
  const spec: LevelSpec = { flavours, empty: level <= 1 ? 1 : 2, hard, timed, candidates: level <= 2 ? 1 : hard ? 10 : 5, boss, speed, mystery: false, locks: 0, frozen: 0, limit: false, news: null };
  const early = EARLY[level];
  if (early) Object.assign(spec, early);
  else if (level > 17 && !speed) {
    // later levels: a growing mix of rules, picked from the level number (so it is the same on every phone)
    const m = mixOf(level);
    const count = level < 40 ? 1 + (m % 2) : level < 120 ? 1 + (m % 3) : 2 + (m % 2);
    const menu: (keyof LevelSpec)[] = ['mystery', 'locks', 'frozen', 'limit'];
    for (let k = 0; k < count; k++) {
      const r = menu[(m >> (k * 2)) % menu.length];
      if (r === 'mystery') spec.mystery = true;
      else if (r === 'locks') spec.locks = Math.min(level >= 60 ? 2 : 1, spec.locks + 1);
      else if (r === 'frozen') spec.frozen = Math.min(level >= 60 ? 2 : 1, spec.frozen + 1);
      else if (!timed) spec.limit = true;
    }
  }
  if (boss) {
    spec.mystery = true;
    spec.locks = Math.max(spec.locks, 1);
    spec.frozen = Math.max(spec.frozen, 1);
  }
  if (spec.timed) spec.limit = false; // one pressure at a time: a clock or a move limit
  return spec;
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

/** A speed round's clock: about two thirds of a normal timed level (still fair: tested in puzzle.test). */
export const speedLimit = (par: number, level: number) => Math.ceil(timeLimit(par, level) * 0.68);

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

export type LevelInfo = { board: Board; par: number; limit: number | null; hard: boolean; timed: boolean; rules: Rules; spec: LevelSpec | null };

// Levels already built this session (so "Next level" opens instantly when it was prepared in advance)
const built = new Map<number, LevelInfo>();

/** Moves allowed on a move-limit level: par plus a quarter (at least 3 spare), so a careful player can make it. */
export const moveLimitFor = (par: number) => par + Math.max(3, Math.ceil(par * 0.25));

/**
 * Add a level's locks and frozen glasses to a board. Tries a few placements and keeps the first one the
 * solver can still finish (a lock on the wrong glass can make a board impossible). Returns the rules and the solution.
 */
function addRules(board: Board, spec: Pick<LevelSpec, 'locks' | 'frozen' | 'mystery'>, rand: () => number, level: number): { rules: Rules; path: Move[] } | null {
  for (let attempt = 0; attempt < 24; attempt++) {
    const glasses = board.map((_, i) => i);
    for (let i = glasses.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [glasses[i], glasses[j]] = [glasses[j], glasses[i]];
    }
    const flavours = [...new Set(board.flat())];
    const locks: Rules['locks'] = [];
    const frozen: Rules['frozen'] = [];
    let k = 0;
    for (let l = 0; l < spec.locks; l++) {
      const glass = glasses[k++];
      // the key flavour must not be one this glass holds (or it could never be finished)
      const keys = flavours.filter((f) => !board[glass].includes(f) && !locks.some((x) => x.flavour === f));
      if (!keys.length) break;
      locks.push({ glass, flavour: keys[Math.floor(rand() * keys.length)] });
    }
    for (let f = 0; f < spec.frozen; f++) frozen.push({ glass: glasses[k++], moves: 6 + Math.floor(rand() * 4) + (level >= 60 ? 3 : 0) });
    const rules: Rules = { locks, frozen, mystery: spec.mystery, moveLimit: null };
    if (locks.length < spec.locks) continue;
    const { path } = solveWithStats(board, SEARCH_BUDGET, 0, rules);
    if (path) return { rules, path };
  }
  return null;
}

/** Everything about a numbered level: its board, rules, par (target moves), time or move limit, and type. */
export function levelInfo(level: number): LevelInfo {
  let info = built.get(level);
  if (!info) {
    const spec = levelSpec(level);
    let seed = level * 7919 + 17;
    let board = generate(seed, spec.flavours, spec.empty, spec.candidates);
    let added = addRules(board, spec, randomFrom(seed + 1), level);
    // a board where the rules could not be placed: try a few other boards of the same size
    for (let t = 1; !added && t < 6; t++) {
      seed += 104729;
      board = generate(seed, spec.flavours, spec.empty, Math.max(1, spec.candidates >> 1));
      added = addRules(board, spec, randomFrom(seed + 1), level);
    }
    const rules = added?.rules ?? { ...NO_RULES, mystery: spec.mystery };
    const best = shortestSolution(board, 4, rules);
    const par = Math.min(best?.length ?? Infinity, added?.path.length ?? Infinity);
    if (spec.limit) rules.moveLimit = moveLimitFor(par);
    info = { board, par, limit: spec.timed ? (spec.speed ? speedLimit(par, level) : timeLimit(par, level)) : null, hard: spec.hard, timed: spec.timed, rules, spec };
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
  // the daily always has a twist: hidden layers and a lock (and a frozen glass on some days)
  const added = addRules(board, { mystery: true, locks: 1, frozen: seed % 2 }, randomFrom(seed + 1), 60);
  const rules = added?.rules ?? NO_RULES;
  const par = Math.min((shortestSolution(board, 4, rules) ?? []).length || Infinity, added?.path.length ?? Infinity);
  return { board, par, limit: null, hard: false, timed: false, rules, spec: null };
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
